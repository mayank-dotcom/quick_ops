import type { NewItemInput, PriorityLevel, SkillTag } from "./types";

export const ALLOWED_SKILLS: readonly SkillTag[] = ["api", "ui", "data", "security"];
const ALLOWED_PRIORITIES = new Set<number>([1, 2, 3]);

export type InputCheck =
  | { ok: true; data: NewItemInput }
  | { ok: false; message: string; fields: Record<string, string> };

export function checkNewItem(raw: unknown): InputCheck {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      message: "Request body must be a JSON object.",
      fields: {},
    };
  }

  const body = raw as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
  if (rawTitle.length < 3 || rawTitle.length > 120) {
    fields.title = "Title must be between 3 and 120 characters.";
  }

  const prioNum =
    typeof body.priority === "number"
      ? body.priority
      : typeof body.priority === "string" && body.priority.trim() !== ""
        ? Number(body.priority)
        : NaN;

  if (!Number.isInteger(prioNum) || !ALLOWED_PRIORITIES.has(prioNum)) {
    fields.priority = "Priority must be 1, 2, or 3.";
  }

  const skillVal = typeof body.skill === "string" ? body.skill.trim() : "";
  if (!ALLOWED_SKILLS.includes(skillVal as SkillTag)) {
    fields.skill = "Skill must be one of api, ui, data, or security.";
  }

  const effortNum =
    typeof body.effortPoints === "number"
      ? body.effortPoints
      : typeof body.effortPoints === "string" && body.effortPoints.trim() !== ""
        ? Number(body.effortPoints)
        : NaN;

  if (!Number.isInteger(effortNum) || effortNum < 1 || effortNum > 5) {
    fields.effortPoints = "Effort points must be an integer from 1 to 5.";
  }

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      message: Object.values(fields)[0],
      fields,
    };
  }

  return {
    ok: true,
    data: {
      title: rawTitle,
      priority: prioNum as PriorityLevel,
      skill: skillVal as SkillTag,
      effortPoints: effortNum,
    },
  };
}
