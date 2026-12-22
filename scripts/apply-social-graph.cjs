#!/usr/bin/env node
/**
 * Applies supabase/migrations/007_social_graph.sql to the hosted project via
 * the Supabase Management API.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_ACCESS_TOKEN = 'sbp_...'
 *   node scripts/apply-social-graph.cjs
 *
 * Project ref is read from SUPABASE_PROJECT_REF or from VITE_SUPABASE_URL in
 * .env.production. The script is idempotent: every statement is
 * CREATE OR REPLACE / IF NOT EXISTS.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const sql = fs.readFileSync(path.join(root, 'supabase', 'migrations', '007_social_graph.sql'), 'utf8');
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

(async () => {
  // Statements are separated by blank lines after stripping comments; the
  // Management API accepts one statement per call.
  const statements = sql
    .split(/\n\s*\n/)
    .map((block) => block.split('\n').filter((line) => !/^\s*--/.test(line)).join('\n').trim())
    .filter(Boolean);

  for (const statement of statements) {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef()}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: statement }),
    });
    const body = await res.text();
    if (res.status >= 300) {
      console.error('FAILED:', statement.slice(0, 80), '\n', body);
      process.exit(1);
    }
    console.log('ok:', statement.split('\n')[0].slice(0, 70));
  }
  console.log(`Applied ${statements.length} statements.`);
})();
