#!/usr/bin/env node
/**
 * Sets up automatic Postgres -> Neo4j graph sync every 5 minutes.
 *
 *   $env:SUPABASE_ACCESS_TOKEN = 'sbp_...'
 *   node scripts/setup-graph-sync-cron.cjs
 *
 * What it does on the hosted project:
 *   1. Installs pg_cron + pg_net.
 *   2. Stores the service_role JWT in Supabase Vault as `graph_sync_service_key`.
 *   3. Schedules cron job `graph-sync-every-5-min` that POSTs to the
 *      `graph-sync` Edge Function.
 *
 * Re-running is safe (extensions IF NOT EXISTS, secret updated in place,
 * cron job recreated). To disable: SELECT cron.unschedule('graph-sync-every-5-min');
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.error('Missing SUPABASE_ACCESS_TOKEN');
  process.exit(1);
}

function projectRef() {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
  const env = fs.readFileSync(path.join(root, '.env.production'), 'utf8');
  const m = env.match(/^VITE_SUPABASE_URL\s*=\s*https:\/\/([a-z0-9]+)\.supabase\.co/m);
  if (!m) throw new Error('Could not determine project ref');
  return m[1];
}

const REF = projectRef();
const API = `https://api.supabase.com/v1/projects/${REF}/database/query`;

async function sql(query, readOnly = false) {
  if (readOnly) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const body = await res.text();
    if (res.status >= 300) throw new Error(body);
    return body;
  }
  const res = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.text();
  if (res.status >= 300) throw new Error(body);
  return body;
}

async function serviceRoleKey() {
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/api-keys`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const keys = await res.json();
  const svc = keys.find((k) => k.name === 'service_role');
  const jwt = svc && (svc.api_key || svc.secret_jwt);
  if (!jwt) throw new Error('service_role key not found');
  return jwt;
}

const esc = (s) => s.replace(/'/g, "''");

(async () => {
  await sql('create extension if not exists pg_cron');
  await sql('create extension if not exists pg_net');
  console.log('extensions ok');

  const svc = await serviceRoleKey();
  await sql(`
    do $$
    begin
      if exists (select 1 from vault.secrets where name = 'graph_sync_service_key') then
        perform vault.update_secret(
          (select id from vault.secrets where name = 'graph_sync_service_key'),
          '${esc(svc)}'
        );
      else
        perform vault.create_secret(
          '${esc(svc)}',
          'graph_sync_service_key',
          'service_role JWT used by cron job graph-sync-every-5-min'
        );
      end if;
    end $$;
  `);
  console.log('vault secret stored');

  const fnUrl = `https://${REF}.supabase.co/functions/v1/graph-sync`;
  await sql(`select cron.unschedule('graph-sync-every-5-min') where exists (select 1 from cron.job where jobname = 'graph-sync-every-5-min')`);
  await sql(`
    select cron.schedule(
      'graph-sync-every-5-min',
      '*/5 * * * *',
      $job$
        select net.http_post(
          url := '${fnUrl}',
          body := '{}'::jsonb,
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'graph_sync_service_key')
          ),
          timeout_milliseconds := 30000
        );
      $job$
    );
  `);
  console.log('cron job scheduled');
  console.log(await sql("select jobname, schedule, active from cron.job where jobname = 'graph-sync-every-5-min'", true));
})();
