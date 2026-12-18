import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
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

export interface BoardSnapshot {
  agents: AgentLoad[];
  requests: QueueItem[];
}

export interface QueueStore {
  readBoard: () => BoardSnapshot;
  addRequest: (input: NewItemInput) => QueueItem;
  runAssignment: () => DispatchOutcome & BoardSnapshot;
  close: () => void;
}

function readSeedFile(seedPath?: string): SeedPayload {
  const target = seedPath ?? path.join(process.cwd(), "seed.json");
  const text = fs.readFileSync(target, "utf-8");
  return JSON.parse(text) as SeedPayload;
}

export function openQueueStore(dbPath?: string, seedPath?: string): QueueStore {
  const resolved = dbPath ?? process.env.OPS_DB_PATH ?? path.join(process.cwd(), "data", "ops.db");
  if (resolved !== ":memory:") {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  const conn = new Database(resolved);
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");

  conn.exec(`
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

  const seedTx = conn.transaction(() => {
    const marker = conn.prepare("SELECT val FROM boot_meta WHERE key = 'seeded'").get() as
      | { val: string }
      | undefined;
    if (marker?.val === "1") return;

    const existingAgents = conn.prepare("SELECT COUNT(*) as cnt FROM agents").get() as { cnt: number };
    if (existingAgents.cnt === 0) {
      const seed = readSeedFile(seedPath);
      const putAgent = conn.prepare(
        "INSERT INTO agents (id, name, skills_json, capacity) VALUES (?, ?, ?, ?)"
      );
      const putReq = conn.prepare(
        "INSERT INTO requests (id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)"
      );

      for (const ag of seed.agents) {
        putAgent.run(ag.id, ag.name, JSON.stringify(ag.skills), ag.capacity);
      }
      for (const rq of seed.requests) {
        putReq.run(rq.id, rq.title, rq.priority, rq.createdAt, rq.skill, rq.effortPoints);
      }
    }

    conn.prepare("INSERT OR REPLACE INTO boot_meta (key, val) VALUES ('seeded', '1')").run();
  });

  seedTx();

  const loadRaw = () => {
    const agentRows = conn
      .prepare("SELECT id, name, skills_json, capacity FROM agents ORDER BY id ASC")
      .all() as DbAgent[];
    const reqRows = conn
      .prepare(
        "SELECT id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason FROM requests"
      )
      .all() as DbReq[];

    const agents: AgentRow[] = agentRows.map((r) => ({
      id: r.id,
      name: r.name,
      skills: JSON.parse(r.skills_json) as SkillTag[],
      capacity: r.capacity,
    }));

    const nameLookup = new Map(agents.map((a) => [a.id, a.name]));

    const items: QueueItem[] = reqRows.map((r) => ({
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

  const buildSnapshot = (): BoardSnapshot => {
    const { agents, requests } = loadRaw();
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

  const addTx = conn.transaction((input: NewItemInput): QueueItem => {
    const ids = conn.prepare("SELECT id FROM requests").all() as Array<{ id: string }>;
    let topNum = 100;
    for (const row of ids) {
      const m = /^R(\d+)$/.exec(row.id);
      if (m) {
        const n = Number(m[1]);
        if (n > topNum) topNum = n;
      }
    }
    const nextId = `R${topNum + 1}`;
    const createdAt = new Date().toISOString();

    conn
      .prepare(
        "INSERT INTO requests (id, title, priority, created_at, skill, effort_points, assignee_id, skip_reason) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)"
      )
      .run(nextId, input.title, input.priority, createdAt, input.skill, input.effortPoints);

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

  const assignTx = conn.transaction((): DispatchOutcome => {
    const { agents, requests } = loadRaw();
    const outcome = matchQueue(agents, requests);

    const upd = conn.prepare("UPDATE requests SET assignee_id = ?, skip_reason = ? WHERE id = ?");
    for (const patch of outcome.patches) {
      upd.run(patch.assigneeId, patch.skipReason, patch.id);
    }

    return {
      assignedCount: outcome.assignedCount,
      assignedIds: outcome.assignedIds,
      unassignedIds: outcome.unassignedIds,
    };
  });

  return {
    readBoard: () => buildSnapshot(),
    addRequest: (input) => addTx(input),
    runAssignment: () => {
      const summary = assignTx();
      const board = buildSnapshot();
      return { ...summary, ...board };
    },
    close: () => conn.close(),
  };
}

const g = globalThis as unknown as { __opsStores?: Map<string, QueueStore> };

export function getStore(): QueueStore {
  const key = process.env.OPS_DB_PATH ?? "__default__";
  if (!g.__opsStores) {
    g.__opsStores = new Map();
  }
  let store = g.__opsStores.get(key);
  if (!store) {
    store = openQueueStore(process.env.OPS_DB_PATH);
    g.__opsStores.set(key, store);
  }
  return store;
}

export function closeAllStores(): void {
  if (!g.__opsStores) return;
  for (const store of g.__opsStores.values()) {
    store.close();
  }
  g.__opsStores.clear();
}
