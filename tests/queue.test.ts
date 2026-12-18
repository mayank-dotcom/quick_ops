import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as listRequests, POST as createRequest } from "@/app/api/requests/route";
import { POST as triggerAssign } from "@/app/api/assign/route";
import { checkNewItem } from "@/lib/checkInput";
import { filterQueueItems, sortQueueItems } from "@/lib/filterQueue";
import { matchQueue } from "@/lib/matcher";
import { openQueueStore } from "@/lib/sqliteStore";
import { closeAllAsyncStores } from "@/lib/store";
import type { AgentRow, QueueItem } from "@/lib/types";

const tempDirs: string[] = [];

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ops-q-"));
  tempDirs.push(dir);
  return path.join(dir, "test.db");
}

afterEach(async () => {
  await closeAllAsyncStores();
  delete process.env.OPS_DB_PATH;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("assignment rules", () => {
  const agents: AgentRow[] = [
    { id: "A1", name: "Anika", skills: ["api", "ui"], capacity: 4 },
    { id: "A2", name: "Dev", skills: ["api", "data"], capacity: 5 },
    { id: "A3", name: "Mira", skills: ["ui", "data"], capacity: 3 },
  ];

  it("flags skill mismatch with no_matching_skill", () => {
    const items: QueueItem[] = [
      {
        id: "R105",
        title: "Security review request",
        priority: 1,
        createdAt: "2026-11-10T09:40:00.000Z",
        skill: "security",
        effortPoints: 1,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
    ];

    const out = matchQueue(agents, items);
    expect(out.assignedCount).toBe(0);
    expect(out.unassignedIds).toEqual(["R105"]);
    expect(out.patches[0]).toEqual({
      id: "R105",
      assigneeId: null,
      skipReason: "no_matching_skill",
    });
  });

  it("flags insufficient capacity with no_capacity", () => {
    const items: QueueItem[] = [
      {
        id: "R201",
        title: "Heavy data migration",
        priority: 1,
        createdAt: "2026-11-10T08:00:00.000Z",
        skill: "data",
        effortPoints: 5,
        assigneeId: "A2",
        assigneeName: "Dev",
        skipReason: null,
      },
      {
        id: "R202",
        title: "Second data job",
        priority: 1,
        createdAt: "2026-11-10T08:05:00.000Z",
        skill: "data",
        effortPoints: 4,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
    ];

    const out = matchQueue(agents, items);
    expect(out.assignedCount).toBe(0);
    expect(out.unassignedIds).toEqual(["R202"]);
    expect(out.patches[0].skipReason).toBe("no_capacity");
  });

  it("picks most remaining capacity and breaks ties by lowest agent ID", () => {
    const pool: AgentRow[] = [
      { id: "A3", name: "Mira", skills: ["data"], capacity: 4 },
      { id: "A1", name: "Anika", skills: ["data"], capacity: 4 },
      { id: "A2", name: "Dev", skills: ["data"], capacity: 5 },
    ];
    const items: QueueItem[] = [
      {
        id: "R1",
        title: "First batch",
        priority: 1,
        createdAt: "2026-11-10T09:00:00.000Z",
        skill: "data",
        effortPoints: 2,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
      {
        id: "R2",
        title: "Tie break batch",
        priority: 2,
        createdAt: "2026-11-10T09:05:00.000Z",
        skill: "data",
        effortPoints: 2,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
    ];

    const out = matchQueue(pool, items);
    expect(out.patches[0]).toEqual({ id: "R1", assigneeId: "A2", skipReason: null });
    expect(out.patches[1]).toEqual({ id: "R2", assigneeId: "A1", skipReason: null });
  });

  it("orders by priority, createdAt, then request ID", () => {
    const items: QueueItem[] = [
      {
        id: "R02",
        title: "Same time higher id",
        priority: 1,
        createdAt: "2026-11-10T09:00:00.000Z",
        skill: "ui",
        effortPoints: 4,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
      {
        id: "R01",
        title: "Same time lower id",
        priority: 1,
        createdAt: "2026-11-10T09:00:00.000Z",
        skill: "ui",
        effortPoints: 4,
        assigneeId: null,
        assigneeName: null,
        skipReason: null,
      },
    ];

    const out = matchQueue(agents, items);
    expect(out.assignedIds).toEqual(["R01"]);
    expect(out.unassignedIds).toEqual(["R02"]);
  });
});

describe("input validation", () => {
  it("rejects out-of-range title, priority, skill, and effort", () => {
    const bad = checkNewItem({
      title: "Hi",
      priority: 5,
      skill: "devops",
      effortPoints: 9,
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fields.title).toBeDefined();
      expect(bad.fields.priority).toBeDefined();
      expect(bad.fields.skill).toBeDefined();
      expect(bad.fields.effortPoints).toBeDefined();
    }
  });

  it("accepts valid request payload and trims title", () => {
    const good = checkNewItem({
      title: "  Fix queue timeout  ",
      priority: 1,
      skill: "api",
      effortPoints: 2,
    });
    expect(good).toEqual({
      ok: true,
      data: {
        title: "Fix queue timeout",
        priority: 1,
        skill: "api",
        effortPoints: 2,
      },
    });
  });
});

describe("sqlite persistence and idempotency", () => {
  it("seeds once, runs deterministically, and stays unchanged on second run and reopen", () => {
    const dbFile = makeTempDbPath();
    const store1 = openQueueStore(dbFile, path.join(process.cwd(), "seed.json"));

    const first = store1.runAssignment();
    expect(first.assignedCount).toBe(6);
    expect(first.unassignedIds).toEqual(["R105", "R106", "R108"]);

    const byId = new Map(first.requests.map((r) => [r.id, r]));
    expect(byId.get("R101")?.assigneeId).toBe("A2");
    expect(byId.get("R103")?.assigneeId).toBe("A3");
    expect(byId.get("R105")?.skipReason).toBe("no_matching_skill");
    expect(byId.get("R102")?.assigneeId).toBe("A1");
    expect(byId.get("R106")?.skipReason).toBe("no_capacity");
    expect(byId.get("R107")?.assigneeId).toBe("A1");
    expect(byId.get("R108")?.skipReason).toBe("no_capacity");
    expect(byId.get("R104")?.assigneeId).toBe("A2");
    expect(byId.get("R109")?.assigneeId).toBe("A2");

    const second = store1.runAssignment();
    expect(second.assignedCount).toBe(0);
    expect(second.assignedIds).toEqual([]);
    expect(second.unassignedIds).toEqual(["R105", "R106", "R108"]);
    expect(second.requests).toEqual(first.requests);

    const added = store1.addRequest({
      title: "Fix sidebar badge",
      priority: 2,
      skill: "ui",
      effortPoints: 1,
    });
    store1.close();

    const store2 = openQueueStore(dbFile, path.join(process.cwd(), "seed.json"));
    const afterRestart = store2.readBoard();
    expect(afterRestart.requests.some((r) => r.id === added.id)).toBe(true);
    expect(afterRestart.requests.find((r) => r.id === "R101")?.assigneeId).toBe("A2");

    const third = store2.runAssignment();
    expect(third.assignedCount).toBe(1);
    expect(third.assignedIds).toEqual([added.id]);
    expect(third.requests.find((r) => r.id === added.id)?.assigneeId).toBe("A3");
    store2.close();
  });

  it("returns 400 on malformed JSON or invalid filter via route handlers", async () => {
    process.env.OPS_DB_PATH = makeTempDbPath();

    const badJsonReq = new NextRequest("http://localhost/api/requests", {
      method: "POST",
      body: "{bad json",
      headers: { "Content-Type": "application/json" },
    });
    const badJsonRes = await createRequest(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const badBodyReq = new NextRequest("http://localhost/api/requests", {
      method: "POST",
      body: JSON.stringify({ title: "ab", priority: 9, skill: "x", effortPoints: 0 }),
      headers: { "Content-Type": "application/json" },
    });
    const badBodyRes = await createRequest(badBodyReq);
    expect(badBodyRes.status).toBe(400);

    const badFilterReq = new NextRequest("http://localhost/api/requests?priority=9");
    const badFilterRes = await listRequests(badFilterReq);
    expect(badFilterRes.status).toBe(400);

    const goodReq = new NextRequest("http://localhost/api/requests", {
      method: "POST",
      body: JSON.stringify({
        title: "Patch CSS overflow",
        priority: 3,
        skill: "ui",
        effortPoints: 1,
      }),
      headers: { "Content-Type": "application/json" },
    });
    const goodRes = await createRequest(goodReq);
    expect(goodRes.status).toBe(201);

    const assignRes = await triggerAssign();
    expect(assignRes.status).toBe(200);
    const assignJson = await assignRes.json();
    expect(assignJson.assignedCount).toBe(7);
  });
});

describe("queue search and filters", () => {
  const sample: QueueItem[] = [
    {
      id: "R101",
      title: "Production API timeout",
      priority: 1,
      createdAt: "2026-11-10T09:00:00.000Z",
      skill: "api",
      effortPoints: 3,
      assigneeId: "A2",
      assigneeName: "Dev",
      skipReason: null,
    },
    {
      id: "R105",
      title: "Security review request",
      priority: 1,
      createdAt: "2026-11-10T09:40:00.000Z",
      skill: "security",
      effortPoints: 1,
      assigneeId: null,
      assigneeName: null,
      skipReason: "no_matching_skill",
    },
  ];

  it("matches #ID, title, assignee, priority word, and skipReason", () => {
    expect(
      filterQueueItems(sample, {
        query: "#R101",
        priority: "all",
        assignment: "all",
        skill: "all",
      }).map((r) => r.id)
    ).toEqual(["R101"]);

    expect(
      filterQueueItems(sample, {
        query: "dev",
        priority: "all",
        assignment: "all",
        skill: "all",
      }).map((r) => r.id)
    ).toEqual(["R101"]);

    expect(
      filterQueueItems(sample, {
        query: "no_matching_skill",
        priority: "all",
        assignment: "all",
        skill: "all",
      }).map((r) => r.id)
    ).toEqual(["R105"]);

    expect(
      filterQueueItems(sample, {
        query: "high",
        priority: "all",
        assignment: "no_matching_skill",
        skill: "security",
      }).map((r) => r.id)
    ).toEqual(["R105"]);

    expect(sortQueueItems(sample, "request", "desc").map((r) => r.id)).toEqual(["R105", "R101"]);
    expect(sortQueueItems(sample, "effort", "asc").map((r) => r.id)).toEqual(["R105", "R101"]);
  });
});
