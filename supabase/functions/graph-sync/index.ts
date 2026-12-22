/**
 * graph-sync — one-way projection of Sanairo's social graph
 * (profiles + follows + blocks + mutes + restricts) into a Neo4j Aura
 * database for graph queries.
 *
 * Postgres stays the single source of truth. This function only READS from
 * Supabase (service role) and rebuilds the `:SanairoUser` subgraph in Neo4j
 * as a full snapshot, so repeated runs are idempotent and nothing in Postgres
 * is modified.
 *
 * Invocation (service_role JWT required; verify_jwt = true):
 *   curl -X POST https://<ref>.supabase.co/functions/v1/graph-sync \
 *     -H "Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>"
 *
 * Required function secrets (until all are set the function returns
 * 501 { configured: false, missing: [...] } and does nothing):
 *   NEO4J_URI       e.g. https://<instance-id>.databases.neo4j.io
 *   NEO4J_PASSWORD  password of the Neo4j user
 * Optional:
 *   NEO4J_USERNAME   default: neo4j
 *   NEO4J_DATABASE   default: neo4j
 *   GRAPH_SYNC_SECRET  if set, callers must also send x-graph-sync-secret
 */
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();
const BATCH = 500;

type Row = Record<string, unknown>;

async function fetchAll(table: string, columns: string, orderBy: string): Promise<Row[]> {
  const out: Row[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(orderBy, { ascending: true })
      .range(from, from + page - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data || []) as Row[]));
    if (!data || data.length < page) break;
  }
  return out;
}

function roleFromJwt(token: string): string {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part));
    return typeof claims.role === "string" ? claims.role : "";
  } catch {
    return "";
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  // The gateway already validates the JWT; additionally require service_role
  // so a signed-in end user's token can never trigger a sync.
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (roleFromJwt(token) !== "service_role") {
    return errorResponse("Forbidden", 403);
  }

  const sharedSecret = Deno.env.get("GRAPH_SYNC_SECRET");
  if (sharedSecret && req.headers.get("x-graph-sync-secret") !== sharedSecret) {
    return errorResponse("Forbidden", 403);
  }

  const uri = Deno.env.get("NEO4J_URI");
  const password = Deno.env.get("NEO4J_PASSWORD");
  const missing: string[] = [];
  if (!uri) missing.push("NEO4J_URI");
  if (!password) missing.push("NEO4J_PASSWORD");
  if (missing.length > 0) {
    return jsonResponse({
      ok: false,
      configured: false,
      missing,
      hint: "Set these as Edge Function secrets, then invoke graph-sync again. Nothing was changed in Postgres.",
    }, 501);
  }

  const username = Deno.env.get("NEO4J_USERNAME") || "neo4j";
  const database = Deno.env.get("NEO4J_DATABASE") || "neo4j";
  const authHeader = "Basic " + btoa(`${username}:${password}`);

  async function cypher(statement: string, parameters: Record<string, unknown> = {}): Promise<void> {
    const res = await fetch(
      `${uri!.replace(/\/$/, "")}/db/${encodeURIComponent(database)}/query/v2`,
      {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ statement, parameters }),
      },
    );
    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      throw new Error(`Neo4j ${res.status}: ${text}`);
    }
    await res.arrayBuffer();
  }

  const startedAt = Date.now();
  try {
    const [profiles, follows, blocks, mutes, restricts] = await Promise.all([
      fetchAll("profiles", "id, username, display_name, avatar_url, is_internal", "id"),
      fetchAll("follows", "follower_id, following_id, created_at, is_close_friend, is_favorite", "follower_id"),
      fetchAll("user_blocks", "blocker_id, blocked_id, created_at", "blocker_id"),
      fetchAll("user_mutes", "muter_id, muted_id, created_at", "muter_id"),
      fetchAll("user_restricts", "restricter_id, restricted_id, created_at", "restricter_id"),
    ]);

    // Rebuild the projection as a clean snapshot: only nodes carrying our own
    // label are removed, so an Aura instance shared with anything else is
    // left alone.
    await cypher("MATCH (n:SanairoUser) DETACH DELETE n");

    for (const rows of chunk(profiles, BATCH)) {
      await cypher(
        `UNWIND $rows AS r
         MERGE (u:SanairoUser {id: r.id})
         SET u.username = r.username,
             u.display_name = r.display_name,
             u.avatar_url = r.avatar_url,
             u.is_internal = coalesce(r.is_internal, false)`,
        { rows },
      );
    }

    for (const rows of chunk(follows, BATCH)) {
      await cypher(
        `UNWIND $rows AS r
         MATCH (a:SanairoUser {id: r.follower_id}), (b:SanairoUser {id: r.following_id})
         MERGE (a)-[rel:FOLLOWS]->(b)
         SET rel.created_at = r.created_at,
             rel.is_close_friend = coalesce(r.is_close_friend, false),
             rel.is_favorite = coalesce(r.is_favorite, false)`,
        { rows },
      );
    }

    for (const rows of chunk(blocks, BATCH)) {
      await cypher(
        `UNWIND $rows AS r
         MATCH (a:SanairoUser {id: r.blocker_id}), (b:SanairoUser {id: r.blocked_id})
         MERGE (a)-[rel:BLOCKS]->(b)
         SET rel.created_at = r.created_at`,
        { rows },
      );
    }

    for (const rows of chunk(mutes, BATCH)) {
      await cypher(
        `UNWIND $rows AS r
         MATCH (a:SanairoUser {id: r.muter_id}), (b:SanairoUser {id: r.muted_id})
         MERGE (a)-[rel:MUTES]->(b)
         SET rel.created_at = r.created_at`,
        { rows },
      );
    }

    for (const rows of chunk(restricts, BATCH)) {
      await cypher(
        `UNWIND $rows AS r
         MATCH (a:SanairoUser {id: r.restricter_id}), (b:SanairoUser {id: r.restricted_id})
         MERGE (a)-[rel:RESTRICTS]->(b)
         SET rel.created_at = r.created_at`,
        { rows },
      );
    }

    return jsonResponse({
      ok: true,
      configured: true,
      direction: "postgres -> neo4j (snapshot rebuild, Postgres untouched)",
      synced: {
        profiles: profiles.length,
        follows: follows.length,
        blocks: blocks.length,
        mutes: mutes.length,
        restricts: restricts.length,
      },
      durationMs: Date.now() - startedAt,
    });
  } catch (e) {
    return jsonResponse({
      ok: false,
      configured: true,
      error: e instanceof Error ? e.message : String(e),
    }, 502);
  }
});
