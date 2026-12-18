"use client";

import { useEffect, useRef } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Settings,
  Users,
  X,
  Zap,
} from "lucide-react";
import { formatUtcTimestamp } from "@/lib/format";
import type { AgentLoad, QueueItem } from "@/lib/types";
import { AssignmentStatus, PriorityBadge, SkillBadge } from "./Badges";

interface DetailDrawerProps {
  item: QueueItem | null;
  agents: AgentLoad[];
  onClose: () => void;
}

const AGENT_AVATARS: Record<string, string> = {
  A1: "/avatars/a1.jpg",
  A2: "/avatars/a2.jpg",
  A3: "/avatars/a3.jpg",
};

export function DetailDrawer({ item, agents, onClose }: DetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!item) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-heading"
    >
      <div
        className="fixed inset-0 bg-ink opacity-35"
        aria-hidden="true"
        onClick={onClose}
      />
      <div className="no-scrollbar relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-canvas p-4 shadow-ui-lg">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-card bg-accent px-4 py-3.5 text-ink-on-accent">
            <div className="flex min-w-0 items-center gap-3">
              <span className="tabular inline-flex shrink-0 items-center justify-center rounded-ctrl bg-surface px-2.5 py-2 font-mono text-[0.75rem] font-bold text-ink">
                {item.id}
              </span>
              <span className="h-8 w-px shrink-0 bg-ink-on-accent opacity-80" aria-hidden="true" />
              <div className="min-w-0">
                <h2
                  id="drawer-heading"
                  className="truncate text-[0.9375rem] font-semibold leading-tight text-ink-on-accent"
                >
                  {item.title}
                </h2>
                <div className="mt-0.5 text-[0.75rem] text-ink-on-accent opacity-75">Request Details</div>
              </div>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ctrl text-ink-on-accent opacity-80 transition-colors hover:bg-accent-hover hover:opacity-100"
              aria-label="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <section className="rounded-card border border-line bg-surface p-4">
            <div className="mb-3.5 flex items-center gap-2 text-[0.875rem] font-semibold text-ink">
              <FileText className="h-4 w-4 text-ink" />
              <span>Request Metadata</span>
            </div>

            <dl className="space-y-3 text-[0.8125rem]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2.5 text-ink-2">
                  <CheckCircle2 className="h-4 w-4 text-ink" />
                  <span>Status</span>
                </dt>
                <dd className="rounded-full bg-soft px-3 py-1">
                  <AssignmentStatus
                    assigneeId={item.assigneeId}
                    assigneeName={item.assigneeName}
                    reason={item.skipReason}
                    showLabel
                  />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2.5 text-ink-2">
                  <AlertCircle className="h-4 w-4 text-ink" />
                  <span>Priority</span>
                </dt>
                <dd>
                  <PriorityBadge level={item.priority} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2.5 text-ink-2">
                  <Settings className="h-4 w-4 text-ink" />
                  <span>Skill required</span>
                </dt>
                <dd>
                  <SkillBadge skill={item.skill} />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2.5 text-ink-2">
                  <Zap className="h-4 w-4 text-ink" />
                  <span>Effort points</span>
                </dt>
                <dd className="tabular font-semibold text-ink">{item.effortPoints} pts</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2.5 text-ink-2">
                  <Calendar className="h-4 w-4 text-ink" />
                  <span>Created</span>
                </dt>
                <dd className="tabular text-[0.78125rem] font-medium text-ink-2">
                  {formatUtcTimestamp(item.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-card border border-line bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-[0.875rem] font-semibold text-ink">
              <Users className="h-4 w-4 text-ink" />
              <span>Agent Eligibility Check</span>
            </div>

            <div className="divide-y divide-line-subtle">
              {agents.map((ag) => {
                const hasSkill = ag.skills.includes(item.skill);
                const fits = ag.leftPoints >= item.effortPoints;
                const isOwner = item.assigneeId === ag.id;
                const avatarSrc = AGENT_AVATARS[ag.id];
                const letters = ag.name.slice(0, 2).toUpperCase();

                return (
                  <div
                    key={ag.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={ag.name}
                          className="h-10 w-10 shrink-0 rounded-full border border-line object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-[0.75rem] font-semibold text-ink-on-accent">
                          {letters}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[0.84375rem] font-semibold text-ink">
                            {ag.name}
                          </span>
                          <span className="tabular font-mono text-[0.75rem] text-ink-muted">
                            #{ag.id}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {ag.skills.map((s) => (
                            <SkillBadge key={s} skill={s} />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isOwner ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-subtle px-3 py-1 text-[0.75rem] font-medium text-ok-text">
                          <Check className="h-3.5 w-3.5" />
                          <span>Assigned</span>
                        </span>
                      ) : !hasSkill ? (
                        <span className="inline-flex items-center rounded-full bg-soft px-3 py-1 text-[0.75rem] font-medium text-ink-2">
                          Missing {item.skill}
                        </span>
                      ) : fits ? (
                        <span className="tabular inline-flex items-center rounded-full bg-soft px-3 py-1 text-[0.75rem] font-medium text-ink">
                          {ag.leftPoints} pts free
                        </span>
                      ) : (
                        <span className="tabular inline-flex items-center rounded-full bg-soft px-3 py-1 text-[0.75rem] font-medium text-ink">
                          {ag.leftPoints}/{item.effortPoints} pts
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
