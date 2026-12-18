import type { AgentRow, DispatchOutcome, QueueItem, SkipReason } from "./types";

export interface ItemPatch {
  id: string;
  assigneeId: string | null;
  skipReason: SkipReason | null;
}

export interface MatchResult extends DispatchOutcome {
  patches: ItemPatch[];
}

function cmpAsc(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function sortQueue(items: QueueItem[]): QueueItem[] {
  return [...items].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const tA = Date.parse(a.createdAt);
    const tB = Date.parse(b.createdAt);
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tA - tB;
    const cCmp = cmpAsc(a.createdAt, b.createdAt);
    if (cCmp !== 0) return cCmp;
    return cmpAsc(a.id, b.id);
  });
}

export function matchQueue(agents: AgentRow[], items: QueueItem[]): MatchResult {
  const usedMap = new Map<string, number>();
  for (const ag of agents) {
    usedMap.set(ag.id, 0);
  }

  for (const item of items) {
    if (item.assigneeId) {
      usedMap.set(item.assigneeId, (usedMap.get(item.assigneeId) ?? 0) + item.effortPoints);
    }
  }

  const pending = sortQueue(items.filter((item) => item.assigneeId === null));
  const patches: ItemPatch[] = [];
  const assignedIds: string[] = [];
  const unassignedIds: string[] = [];

  for (const item of pending) {
    const skilled = agents.filter((ag) => ag.skills.includes(item.skill));
    if (skilled.length === 0) {
      patches.push({ id: item.id, assigneeId: null, skipReason: "no_matching_skill" });
      unassignedIds.push(item.id);
      continue;
    }

    const candidates = skilled.filter((ag) => {
      const rem = ag.capacity - (usedMap.get(ag.id) ?? 0);
      return rem >= item.effortPoints;
    });

    if (candidates.length === 0) {
      patches.push({ id: item.id, assigneeId: null, skipReason: "no_capacity" });
      unassignedIds.push(item.id);
      continue;
    }

    candidates.sort((a, b) => {
      const leftA = a.capacity - (usedMap.get(a.id) ?? 0) - item.effortPoints;
      const leftB = b.capacity - (usedMap.get(b.id) ?? 0) - item.effortPoints;
      if (leftA !== leftB) return leftB - leftA;
      return cmpAsc(a.id, b.id);
    });

    const picked = candidates[0];
    usedMap.set(picked.id, (usedMap.get(picked.id) ?? 0) + item.effortPoints);
    patches.push({ id: item.id, assigneeId: picked.id, skipReason: null });
    assignedIds.push(item.id);
  }

  return {
    assignedCount: assignedIds.length,
    assignedIds,
    unassignedIds,
    patches,
  };
}
