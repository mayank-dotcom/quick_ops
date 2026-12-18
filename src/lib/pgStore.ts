import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import { matchQueue, sortQueue } from "./matcher";
import type {
  AgentLoad,
  AgentRow,
  DispatchOutcome,
  NewItemInput,
  PriorityLevel,
  QueueItem,
  SkillTag,
  SkipReason,
} from "./types";

interface DbAgent {
  id: string;
  name: string;
  skills_json: string;
  capacity: number;
}

interface DbReq {
  id: string;
  title: string;
  priority: number;
  created_at: string;
  skill: string;
  effort_points: number;
  assignee_id: string | null;
  skip_reason: string | null;
}

interface SeedPayload {
  agents: AgentRow[];
  requests: Array<{
    id: string;
    title: string;
    priority: PriorityLevel;
    createdAt: string;
    skill: SkillTag;
    effortPoints: number;
  }>;
}

export interface AsyncBoardSnapshot {
  agents: AgentLoad[];
  requests: QueueItem[];
}

export interface AsyncQueueStore {
  readBoard: () => Promise<AsyncBoardSnapshot>;
  addRequest: (input: NewItemInput) => Promise<QueueItem>;
  runAssignment: () => Promise<DispatchOutcome & AsyncBoardSnapshot>;
  close: () => Promise<void>;
}

function readSeed(seedPath?: string): SeedPayload {
  const target = seedPath ?? path.join(process.cwd(), "seed.json");
  return JSON.parse(fs.readFileSync(target, "utf-8")) as SeedPayload;
}

async function runTx<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export function openPgStore(connUrl?: string, seedPath?: string): AsyncQueueStore {
  const pool = new Pool({
    connectionString: connUrl ?? process.env.DATABASE_URL,
  });

  let bootPromise: Promise<void> | null = null;

  const ensureReady = (): Promise<void> => {
    if (!bootPromise) {
      bootPromise = (async () => {
        await runTx(pool, async (client) => {
          await client.query("SELECT pg_advisory_xact_lock(90421)");
          await client.query(`
            CREATE TABLE IF NOT EXISTS boot_meta (
              key TEXT PRIMARY KEY,
              val TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS agents (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              skills_json TEXT NOT NULL,
              capacity INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS requests (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              priority INTEGER NOT NULL,
              created_at TEXT NOT NULL,
              skill TEXT NOT NULL,
              effort_points INTEGER NOT NULL,
              assignee_id TEXT REFERENCES agents(id),
              skip_reason TEXT
            );
          `);

          const meta = await client.query<{ val: string }>(
            "SELECT val FROM boot_meta WHERE key = 'seeded'"
          );
          if (meta.rows[0]?.val === "1") return;

          const countRes = await client.query<{ cnt: string }>(
            "SELECT COUNT(*)::text AS cnt FROM agents"
          );
          if (Number(countRes.rows[0]?.cnt ?? 0) === 0) {
            const seed = readSeed(seedPath);
            for (const ag of seed.agents) {
              await client.query(
                "INSERT INTO agents (id, name, skills_json, capacity) VALUES ($1, $2, $3, $4)",
                [ag.id, ag.name, JSON.stringify(ag.skills), ag.capacity]
              );
            }
            for (const rq of seed.requests) {
              await client.query(
                "INSERT INTO requests (id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason) VALUES ($1, $2, $3, $4, $5, $6, NULL, NULL)",
                [rq.id, rq.title, rq.priority, rq.createdAt, rq.skill, rq.effortPoints]
              );
            }
          }

          await client.query(
            "INSERT INTO boot_meta (key, val) VALUES ('seeded', '1') ON CONFLICT (key) DO UPDATE SET val = '1'"
          );
        });
      })().catch((err) => {
        bootPromise = null;
        throw err;
      });
    }
    return bootPromise;
  };

  const loadRaw = async (client: Pool | PoolClient) => {
    const agRes = await client.query<DbAgent>(
      "SELECT id, name, skills_json, capacity FROM agents ORDER BY id ASC"
    );
    const rqRes = await client.query<DbReq>(
      "SELECT id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason FROM requests"
    );

    const agents: AgentRow[] = agRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      skills: JSON.parse(r.skills_json) as SkillTag[],
      capacity: r.capacity,
    }));

    const nameLookup = new Map(agents.map((a) => [a.id, a.name]));

    const items: QueueItem[] = rqRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      priority: r.priority as PriorityLevel,
      createdAt: r.created_at,
      skill: r.skill as SkillTag,
      effortPoints: r.effort_points,
      assigneeId: r.assignee_id,
      assigneeName: r.assignee_id ? (nameLookup.get(r.assignee_id) ?? null) : null,
      skipReason: (r.skip_reason as SkipReason | null) ?? null,
    }));

    return { agents, requests: sortQueue(items) };
  };

  const buildSnapshot = (agents: AgentRow[], requests: QueueItem[]): AsyncBoardSnapshot => {
    const usage = new Map<string, number>();
    for (const r of requests) {
      if (r.assigneeId) {
        usage.set(r.assigneeId, (usage.get(r.assigneeId) ?? 0) + r.effortPoints);
      }
    }
    const loadList: AgentLoad[] = agents.map((ag) => {
      const usedPoints = usage.get(ag.id) ?? 0;
      return {
        ...ag,
        usedPoints,
        leftPoints: Math.max(0, ag.capacity - usedPoints),
      };
    });
    return { agents: loadList, requests };
  };

  return {
    readBoard: async () => {
      await ensureReady();
      const { agents, requests } = await loadRaw(pool);
      return buildSnapshot(agents, requests);
    },

    addRequest: async (input) => {
      await ensureReady();
      return runTx(pool, async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(90422)");
        const idsRes = await client.query<{ id: string }>("SELECT id FROM requests");
        let topNum = 100;
        for (const row of idsRes.rows) {
          const m = /^R(\d+)$/.exec(row.id);
          if (m) {
            const n = Number(m[1]);
            if (n > topNum) topNum = n;
          }
        }
        const nextId = `R${topNum + 1}`;
        const createdAt = new Date().toISOString();

        await client.query(
          "INSERT INTO requests (id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason) VALUES ($1, $2, $3, $4, $5, $6, NULL, NULL)",
          [nextId, input.title, input.priority, createdAt, input.skill, input.effortPoints]
        );

        return {
          id: nextId,
          title: input.title,
          priority: input.priority,
          createdAt,
          skill: input.skill,
          effortPoints: input.effortPoints,
          assigneeId: null,
          assigneeName: null,
          skipReason: null,
        };
      });
    },

    runAssignment: async () => {
      await ensureReady();
      return runTx(pool, async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(90422)");
        const { agents, requests } = await loadRaw(client);
        const outcome = matchQueue(agents, requests);

        for (const patch of outcome.patches) {
          await client.query(
            "UPDATE requests SET assignee_id = $1, skip_reason = $2 WHERE id = $3",
            [patch.assigneeId, patch.skipReason, patch.id]
          );
        }

        const fresh = await loadRaw(client);
        const snap = buildSnapshot(fresh.agents, fresh.requests);
        return {
          assignedCount: outcome.assignedCount,
          assignedIds: outcome.assignedIds,
          unassignedIds: outcome.unassignedIds,
          ...snap,
        };
      });
    },

    close: async () => {
      await pool.end();
    },
  };
}
