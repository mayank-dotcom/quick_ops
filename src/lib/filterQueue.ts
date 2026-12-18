import type { QueueItem, SkillTag } from "./types";

export type AssignFilter = "all" | "assigned" | "unassigned" | "no_matching_skill" | "no_capacity";
export type PrioFilter = "all" | "1" | "2" | "3";
export type SkillFilter = "all" | SkillTag;
export type ColKey =
  | "assignee"
  | "request"
  | "created"
  | "priority"
  | "skill"
  | "effort"
  | "status";
export type SortDir = "asc" | "desc";

const PRIO_WORDS: Record<number, string> = {
  1: "p1 high",
  2: "p2 med medium",
  3: "p3 low",
};

function statusKey(item: QueueItem): string {
  if (item.assigneeId) return "assigned";
  if (item.skipReason) return item.skipReason;
  return "unassigned";
}

export function sortQueueItems(
  items: QueueItem[],
  field: ColKey | null,
  dir: SortDir
): QueueItem[] {
  if (!field) return items;
  const mul = dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    let cmp = 0;
    if (field === "assignee") {
      const nA = a.assigneeName ?? "\uffff";
      const nB = b.assigneeName ?? "\uffff";
      cmp = nA.localeCompare(nB);
    } else if (field === "request") {
      cmp = a.title.localeCompare(b.title);
    } else if (field === "created") {
      cmp = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    } else if (field === "priority") {
      cmp = a.priority - b.priority;
    } else if (field === "skill") {
      cmp = a.skill.localeCompare(b.skill);
    } else if (field === "effort") {
      cmp = a.effortPoints - b.effortPoints;
    } else if (field === "status") {
      cmp = statusKey(a).localeCompare(statusKey(b));
    }
    if (cmp !== 0) return cmp * mul;
    return a.id.localeCompare(b.id) * mul;
  });
}

export function filterQueueItems(
  items: QueueItem[],
  opts: {
    query: string;
    priority: PrioFilter;
    assignment: AssignFilter;
    skill: SkillFilter;
  }
): QueueItem[] {
  const rawQ = opts.query.trim().toLowerCase();
  const q = rawQ.startsWith("#") ? rawQ.slice(1) : rawQ;

  return items.filter((item) => {
    if (opts.priority !== "all" && String(item.priority) !== opts.priority) return false;
    if (opts.assignment === "assigned" && item.assigneeId === null) return false;
    if (opts.assignment === "unassigned" && item.assigneeId !== null) return false;
    if (opts.assignment === "no_matching_skill" && item.skipReason !== "no_matching_skill") {
      return false;
    }
    if (opts.assignment === "no_capacity" && item.skipReason !== "no_capacity") return false;
    if (opts.skill !== "all" && item.skill !== opts.skill) return false;

    if (q) {
      const statusText = item.assigneeId ? "assigned" : "unassigned";
      const prioText = PRIO_WORDS[item.priority] ?? "";
      const hit =
        item.id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.skill.toLowerCase().includes(q) ||
        prioText.includes(q) ||
        statusText.includes(q) ||
        (item.assigneeId?.toLowerCase().includes(q) ?? false) ||
        (item.assigneeName?.toLowerCase().includes(q) ?? false) ||
        (item.skipReason?.toLowerCase().includes(q) ?? false);
      if (!hit) return false;
    }

    return true;
  });
}
