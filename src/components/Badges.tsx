"use client";

import { CheckCircle2, Slash } from "lucide-react";
import type { PriorityLevel, SkillTag, SkipReason } from "@/lib/types";

const AGENT_AVATARS: Record<string, string> = {
  A1: "/avatars/a1.jpg",
  A2: "/avatars/a2.jpg",
  A3: "/avatars/a3.jpg",
};

export function PriorityBadge({ level }: { level: PriorityLevel }) {
  if (level === 1) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-err-subtle px-2.5 py-0.5 text-[0.75rem] font-medium text-err-text">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-[0.8125rem] w-[0.8125rem] shrink-0" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M0 0h16v16H0z" fill="none" />
          <g fill="currentColor">
            <path d="M9.5 12.5a1.5 1.5 0 1 1-2-1.415V2.5a.5.5 0 0 1 1 0v8.585a1.5 1.5 0 0 1 1 1.415" />
            <path d="M5.5 2.5a2.5 2.5 0 0 1 5 0v7.55a3.5 3.5 0 1 1-5 0zM8 1a1.5 1.5 0 0 0-1.5 1.5v7.987l-.167.15a2.5 2.5 0 1 0 3.333 0l-.166-.15V2.5A1.5 1.5 0 0 0 8 1" />
          </g>
        </svg>
        <span>P1 High</span>
      </span>
    );
  }
  if (level === 2) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-subtle px-2.5 py-0.5 text-[0.75rem] font-medium text-warn-text">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-[0.8125rem] w-[0.8125rem] shrink-0" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M0 0h16v16H0z" fill="none" />
          <g fill="currentColor">
            <path d="M9.5 12.5a1.5 1.5 0 1 1-2-1.415V6.5a.5.5 0 0 1 1 0v4.585a1.5 1.5 0 0 1 1 1.415" />
            <path d="M5.5 2.5a2.5 2.5 0 0 1 5 0v7.55a3.5 3.5 0 1 1-5 0zM8 1a1.5 1.5 0 0 0-1.5 1.5v7.987l-.167.15a2.5 2.5 0 1 0 3.333 0l-.166-.15V2.5A1.5 1.5 0 0 0 8 1" />
          </g>
        </svg>
        <span>P2 Med</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-info-subtle px-2.5 py-0.5 text-[0.75rem] font-medium text-info-text">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-[0.875rem] w-[0.875rem] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M0 0h24v24H0z" fill="none" />
        <g fill="none">
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M14.48 14.7a4.03 4.03 0 1 0 4.34 0m-.07-.1V3.77a2 2 0 0 0-1.91-1.91h-.38a2 2 0 0 0-1.91 1.91V14.6"
          />
          <path
            fill="currentColor"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M17.15 18a.5.5 0 1 1-1 0a.5.5 0 0 1 1 0"
          />
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="m11.43 4.17l-.28.66c-.38.86-.57 1.3-.95 1.44c-.39.16-.82-.03-1.69-.41l-.65-.29M9.26 20l-.1-.93c-.1-.93-.16-1.4-.48-1.66c-.33-.26-.8-.2-1.73-.1l-.93.1M10 12l-6.7-1.1m6.08-6.86l2 5.17M7.1 19.48l3.9-4.89M4.63 8.88l.65.88c.56.76.84 1.14.78 1.55s-.44.7-1.2 1.25l-.89.66m10.58-2.91a2.63 2.63 0 1 0-.36 4.09"
          />
          <path
            fill="currentColor"
            d="M12.73 9.47c1.42 0 2.15 1.15 2.15 2.56s-.73 2.56-2.15 2.56a2.56 2.56 0 1 1 0-5.12"
            opacity=".2"
          />
        </g>
      </svg>
      <span>P3 Low</span>
    </span>
  );
}

export function SkillBadge({ skill }: { skill: SkillTag }) {
  return (
    <span className="inline-flex items-center rounded-badge bg-soft px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-2">
      {skill}
    </span>
  );
}

export function AgentInline({ id, name }: { id: string; name: string }) {
  const src = AGENT_AVATARS[id];
  const letters = name.slice(0, 2).toUpperCase();
  return (
    <span className="inline-flex items-center gap-2 text-[0.8125rem] font-medium text-ink">
      {src ? (
        <img
          src={src}
          alt={name}
          className="h-6 w-6 shrink-0 rounded-full border border-line object-cover"
        />
      ) : (
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[0.625rem] font-semibold text-ink-on-accent">
          {letters}
        </span>
      )}
      <span className="truncate">{name}</span>
      <span className="tabular font-mono text-[0.71875rem] text-ink-muted">#{id}</span>
    </span>
  );
}

function WarningTriangleIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-[1.25rem] w-[1.25rem] shrink-0"
      viewBox="0 0 1024 1024"
      aria-hidden="true"
    >
      <path d="M0 0h1024v1024H0z" fill="none" />
      <path
        fill="currentColor"
        d="M464 720a48 48 0 1 0 96 0a48 48 0 1 0-96 0m16-304v184c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V416c0-4.4-3.6-8-8-8h-48c-4.4 0-8 3.6-8 8m475.7 440l-416-720c-6.2-10.7-16.9-16-27.7-16s-21.6 5.3-27.7 16l-416 720C56 877.4 71.4 904 96 904h832c24.6 0 40-26.6 27.7-48m-783.5-27.9L512 239.9l339.8 588.2z"
      />
    </svg>
  );
}

export function AssignmentStatus({
  assigneeId,
  assigneeName,
  reason,
  showLabel = false,
}: {
  assigneeId: string | null;
  assigneeName: string | null;
  reason: SkipReason | null;
  showLabel?: boolean;
}) {
  if (assigneeId && assigneeName) {
    return (
      <span
        title="Assigned"
        aria-label="Assigned"
        className="inline-flex items-center justify-center gap-1.5 text-ok"
      >
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        {showLabel && <span className="text-[0.78125rem] font-medium">Assigned</span>}
      </span>
    );
  }

  if (reason === "no_matching_skill") {
    return (
      <span
        title="no_matching_skill"
        aria-label="no_matching_skill"
        className="inline-flex items-center justify-center gap-1.5 text-err"
      >
        <Slash className="h-[1.125rem] w-[1.125rem] shrink-0" />
        {showLabel && (
          <span className="font-mono text-[0.75rem] font-medium">no_matching_skill</span>
        )}
      </span>
    );
  }

  if (reason === "no_capacity") {
    return (
      <span
        title="no_capacity"
        aria-label="no_capacity"
        className="inline-flex items-center justify-center gap-1.5 text-warn"
      >
        <WarningTriangleIcon />
        {showLabel && <span className="font-mono text-[0.75rem] font-medium">no_capacity</span>}
      </span>
    );
  }

  return (
    <span
      title="Unassigned"
      aria-label="Unassigned"
      className="inline-flex items-center justify-center gap-1.5 text-info"
    >
      <WarningTriangleIcon />
      {showLabel && <span className="text-[0.78125rem] font-medium">Unassigned</span>}
    </span>
  );
}
