export type SkillTag = "api" | "ui" | "data" | "security";

export type PriorityLevel = 1 | 2 | 3;

export type SkipReason = "no_matching_skill" | "no_capacity";

export interface AgentRow {
  id: string;
  name: string;
  skills: SkillTag[];
  capacity: number;
}

export interface AgentLoad extends AgentRow {
  usedPoints: number;
  leftPoints: number;
}

export interface QueueItem {
  id: string;
  title: string;
  priority: PriorityLevel;
  createdAt: string;
  skill: SkillTag;
  effortPoints: number;
  assigneeId: string | null;
  assigneeName: string | null;
  skipReason: SkipReason | null;
}

export interface NewItemInput {
  title: string;
  priority: PriorityLevel;
  skill: SkillTag;
  effortPoints: number;
}

export interface DispatchOutcome {
  assignedCount: number;
  assignedIds: string[];
  unassignedIds: string[];
}
