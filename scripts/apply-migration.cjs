#!/usr/bin/env node
/**
 * Applies a SQL migration file to the hosted Supabase project via the
 * Management API.
 *
 *   $env:SUPABASE_ACCESS_TOKEN = 'sbp_...'
 *   node scripts/apply-migration.cjs supabase/migrations/009_db_hygiene.sql
 *
 * Blocks are separated by blank lines; comment-only lines are stripped. Each
 * block is sent as one query. Project ref comes from SUPABASE_PROJECT_REF or
 * VITE_SUPABASE_URL in .env.production.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const file = process.argv[2];
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!file || !token) {
  console.error('Usage: SUPABASE_ACCESS_TOKEN=... node scripts/apply-migration.cjs <migration.sql>');
  process.exit(1);
}

function projectRef() {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
  const env = fs.readFileSync(path.join(root, '.env.production'), 'utf8');
  const m = env.match(/^VITE_SUPABASE_URL\s*=\s*https:\/\/([a-z0-9]+)\.supabase\.co/m);
  if (!m) throw new Error('Could not determine project ref');
  return m[1];
}

const sql = fs.readFileSync(path.resolve(root, file), 'utf8').replace(/^\uFEFF/, '');
const blocks = sql
  .split(/\r?\n\s*\r?\n/)
  .map((b) => b.split(/\r?\n/).filter((l) => !/^\s*--/.test(l)).join('\n').trim())
  .filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  for (const block of blocks) {
    let res;
    for (let attempt = 1; attempt <= 6; attempt++) {
      res = await fetch(`https://api.supabase.com/v1/projects/${projectRef()}/database/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: block }),
      });
      if (res.status === 429) {
        await sleep(attempt * 4000);
        continue;
      }
      break;
    }
    const body = await res.text();
    if (res.status >= 300) {
      console.error('FAILED:', block.slice(0, 120), '\n', body);
      process.exit(1);
    }
    // Management API throttles bursts of writes; pace requests slightly.
    await sleep(250);
  }
  console.log(`Applied ${blocks.length} blocks from ${file}.`);
})();
