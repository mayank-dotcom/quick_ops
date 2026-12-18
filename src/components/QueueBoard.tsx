"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  CheckCircle2,
  Columns3,
  Gauge,
  GripVertical,
  Inbox,
  Loader2,
  Menu,
  MoreVertical,
  Play,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  filterQueueItems,
  sortQueueItems,
  type AssignFilter,
  type ColKey,
  type PrioFilter,
  type SkillFilter,
  type SortDir,
} from "@/lib/filterQueue";
import { formatCount } from "@/lib/format";
import type { AgentLoad, NewItemInput, QueueItem } from "@/lib/types";
import { AgentInline, AssignmentStatus, PriorityBadge, SkillBadge } from "./Badges";
import { CreateDialog } from "./CreateDialog";
import { DetailDrawer } from "./DetailDrawer";

interface QueueBoardProps {
  initialAgents: AgentLoad[];
  initialRequests: QueueItem[];
  initialError?: string;
}

interface NoticeState {
  tone: "ok" | "warn" | "err";
  headline: string;
  detail?: string;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

const DEFAULT_COLS: ColKey[] = [
  "assignee",
  "request",
  "created",
  "priority",
  "skill",
  "effort",
  "status",
];

const COL_LABELS: Record<ColKey, string> = {
  assignee: "Assignee",
  request: "Request",
  created: "Created",
  priority: "Priority",
  skill: "Skill",
  effort: "Effort",
  status: "Status",
};

function splitUtc(iso: string): { date: string; time: string } {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return { date: iso, time: "" };
  return { date: dateFmt.format(dt), time: `${timeFmt.format(dt)} UTC` };
}

export function QueueBoard({ initialAgents, initialRequests, initialError }: QueueBoardProps) {
  const [agents, setAgents] = useState<AgentLoad[]>(initialAgents);
  const [items, setItems] = useState<QueueItem[]>(initialRequests);
  const [prioFilter, setPrioFilter] = useState<PrioFilter>("all");
  const [assignFilter, setAssignFilter] = useState<AssignFilter>("all");
  const [skillFilter, setSkillFilter] = useState<SkillFilter>("all");
  const [query, setQuery] = useState("");
  const [sortField, setSortField] = useState<ColKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [colOrder, setColOrder] = useState<ColKey[]>(DEFAULT_COLS);
  const [hiddenCols, setHiddenCols] = useState<Set<ColKey>>(() => new Set());
  const [colsOpen, setColsOpen] = useState(false);
  const [dragCol, setDragCol] = useState<ColKey | null>(null);
  const [overCol, setOverCol] = useState<ColKey | null>(null);
  const colsMenuRef = useRef<HTMLDivElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerItem, setDrawerItem] = useState<QueueItem | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(
    initialError
      ? {
        tone: "err",
        headline: "Database connection failed",
        detail: `${initialError} Check DATABASE_URL in .env and ensure PostgreSQL is running.`,
      }
      : null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!colsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (colsMenuRef.current && !colsMenuRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setColsOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [colsOpen]);

  const visibleCols = useMemo(
    () => colOrder.filter((c) => !hiddenCols.has(c)),
    [colOrder, hiddenCols]
  );

  const visibleItems = useMemo(() => {
    const filtered = filterQueueItems(items, {
      query,
      priority: prioFilter,
      assignment: assignFilter,
      skill: skillFilter,
    });
    return sortQueueItems(filtered, sortField, sortDir);
  }, [items, prioFilter, assignFilter, skillFilter, query, sortField, sortDir]);

  function toggleSort(col: ColKey) {
    if (sortField !== col) {
      setSortField(col);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortField(null);
      setSortDir("asc");
    }
  }

  function toggleColVisibility(col: ColKey) {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (next.has(col)) {
        next.delete(col);
      } else if (colOrder.length - next.size > 1) {
        next.add(col);
      }
      return next;
    });
  }

  function moveCol(from: ColKey, to: ColKey) {
    if (from === to) return;
    setColOrder((prev) => {
      const copy = [...prev];
      const fromIdx = copy.indexOf(from);
      const toIdx = copy.indexOf(to);
      if (fromIdx === -1 || toIdx === -1) return prev;
      copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, from);
      return copy;
    });
  }

  const metrics = useMemo(() => {
    let assigned = 0;
    for (const r of items) {
      if (r.assigneeId !== null) assigned += 1;
    }
    const capTotal = agents.reduce((acc, a) => acc + a.capacity, 0);
    const capUsed = agents.reduce((acc, a) => acc + a.usedPoints, 0);
    const capLeft = agents.reduce((acc, a) => acc + a.leftPoints, 0);
    return {
      total: items.length,
      assigned,
      unassigned: items.length - assigned,
      capTotal,
      capUsed,
      capLeft,
    };
  }, [items, agents]);

  const hasFilters =
    prioFilter !== "all" ||
    assignFilter !== "all" ||
    skillFilter !== "all" ||
    query.trim() !== "" ||
    sortField !== null ||
    hiddenCols.size > 0;

  function clearFilters() {
    setPrioFilter("all");
    setAssignFilter("all");
    setSkillFilter("all");
    setQuery("");
    setSortField(null);
    setSortDir("asc");
    setHiddenCols(new Set());
  }

  async function handleCreate(payload: NewItemInput) {
    setCreating(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        setFormError(body.error ?? "Could not create request.");
        setFieldErrors(body.fields ?? {});
        return;
      }
      setAgents(body.agents);
      setItems(body.requests);
      setModalOpen(false);
      setNotice({
        tone: "ok",
        headline: `Added #${body.request.id}: ${body.request.title}`,
        detail: "Queued as unassigned for the next assignment run.",
      });
    } catch {
      setFormError("Unable to reach server while creating request.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDispatch() {
    setRunning(true);
    try {
      const res = await fetch("/api/assign", { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        setNotice({
          tone: "err",
          headline: "Assignment run failed",
          detail: body.error ?? "Please verify database connectivity and try again.",
        });
        return;
      }
      setAgents(body.agents);
      setItems(body.requests);

      if (drawerItem) {
        const updated = (body.requests as QueueItem[]).find((r) => r.id === drawerItem.id) ?? null;
        setDrawerItem(updated);
      }

      const leftMap = new Map<string, string>(
        (body.requests as QueueItem[])
          .filter((r) => r.assigneeId === null)
          .map((r) => [r.id, r.skipReason ?? "unassigned"])
      );
      const unassignedNotes = (body.unassignedIds as string[]).map(
        (id) => `${id} (${leftMap.get(id) ?? "unassigned"})`
      );

      if (body.assignedCount === 0) {
        setNotice({
          tone: unassignedNotes.length > 0 ? "warn" : "ok",
          headline: "No new assignments made",
          detail:
            unassignedNotes.length > 0
              ? `Unassigned (${unassignedNotes.length}): ${unassignedNotes.join(", ")}`
              : "All requests in the queue are already assigned.",
        });
      } else {
        setNotice({
          tone: "ok",
          headline: `Assigned ${body.assignedCount} request${body.assignedCount === 1 ? "" : "s"} (${(body.assignedIds as string[]).join(", ")})`,
          detail:
            unassignedNotes.length > 0
              ? `Left unassigned (${unassignedNotes.length}): ${unassignedNotes.join(", ")}`
              : "All requests in the queue are now assigned.",
        });
      }
    } catch {
      setNotice({
        tone: "err",
        headline: "Network error during assignment run",
        detail: "Could not reach /api/assign. Check the server logs and retry.",
      });
    } finally {
      setRunning(false);
    }
  }

  const sidebarContent = (
    <div className="no-scrollbar flex h-full flex-col gap-3 overflow-y-auto px-4 pb-4 pt-0">
      <div className="-mt-6 space-y-0">
        <div className="flex items-center justify-between">
          <img
            src="/quickops-logo.jpg"
            alt="Quickops"
            className="h-auto w-full max-w-[13.5rem] object-contain"
          />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="flex h-7 w-7 items-center justify-center rounded-ctrl text-ink-muted hover:bg-soft lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Queue navigation" className="space-y-1">
          <button
            type="button"
            aria-current={assignFilter === "all" ? "page" : undefined}
            onClick={() => {
              setAssignFilter("all");
              setMobileNavOpen(false);
            }}
            className={`flex h-9 w-full items-center justify-between rounded-ctrl px-3 text-[0.84375rem] transition-colors ${assignFilter === "all"
                ? "bg-soft font-semibold text-ink"
                : "font-medium text-ink-muted hover:bg-soft hover:text-ink"
              }`}
          >
            <span className="flex items-center gap-2.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 2048 2048" aria-hidden="true">
                <path d="M0 0h2048v2048H0z" fill="none" />
                <path fill="currentColor" d="M1792 384h-128V256H475l768 768l-768 768h1189v-128h128v256H256v-91l805-805l-805-805v-91h1536z" />
              </svg>
              <span>Requests</span>
            </span>
            <span className="tabular text-[0.75rem] text-ink-muted">{formatCount(metrics.total)}</span>
          </button>

          <button
            type="button"
            aria-current={assignFilter === "unassigned" ? "page" : undefined}
            onClick={() => {
              setAssignFilter("unassigned");
              setMobileNavOpen(false);
            }}
            className={`flex h-9 w-full items-center justify-between rounded-ctrl px-3 text-[0.84375rem] transition-colors ${assignFilter === "unassigned"
                ? "bg-soft font-semibold text-ink"
                : "font-medium text-ink-muted hover:bg-soft hover:text-ink"
              }`}
          >
            <span className="flex items-center gap-2.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 1024 1024" aria-hidden="true">
                <path d="M0 0h1024v1024H0z" fill="none" />
                <path fill="currentColor" d="M464 720a48 48 0 1 0 96 0a48 48 0 1 0-96 0m16-304v184c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V416c0-4.4-3.6-8-8-8h-48c-4.4 0-8 3.6-8 8m475.7 440l-416-720c-6.2-10.7-16.9-16-27.7-16s-21.6 5.3-27.7 16l-416 720C56 877.4 71.4 904 96 904h832c24.6 0 40-26.6 27.7-48m-783.5-27.9L512 239.9l339.8 588.2z" />
              </svg>
              <span>Unassigned</span>
            </span>
            <span className="tabular text-[0.75rem] text-ink-muted">
              {formatCount(metrics.unassigned)}
            </span>
          </button>

          <button
            type="button"
            aria-current={assignFilter === "assigned" ? "page" : undefined}
            onClick={() => {
              setAssignFilter("assigned");
              setMobileNavOpen(false);
            }}
            className={`flex h-9 w-full items-center justify-between rounded-ctrl px-3 text-[0.84375rem] transition-colors ${assignFilter === "assigned"
                ? "bg-soft font-semibold text-ink"
                : "font-medium text-ink-muted hover:bg-soft hover:text-ink"
              }`}
          >
            <span className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4" />
              <span>Assigned</span>
            </span>
            <span className="tabular text-[0.75rem] text-ink-muted">
              {formatCount(metrics.assigned)}
            </span>
          </button>
        </nav>

        <section aria-label="Queue summary metrics" className="space-y-2">
          <div className="px-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted">
            Overview
          </div>

          <div className="flex items-stretch overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex w-11 shrink-0 items-center justify-center bg-accent text-ink-on-accent">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 2048 2048" aria-hidden="true">
                <path d="M0 0h2048v2048H0z" fill="none" />
                <path fill="currentColor" d="M1792 384h-128V256H475l768 768l-768 768h1189v-128h128v256H256v-91l805-805l-805-805v-91h1536z" />
              </svg>
            </div>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="text-[0.71875rem] font-medium text-ink-2">Total Requests</div>
              <div className="tabular">
                <span className="text-[1rem] font-bold text-ink">{formatCount(metrics.total)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-stretch overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex w-11 shrink-0 items-center justify-center bg-accent text-ink-on-accent">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="text-[0.71875rem] font-medium text-ink-2">Assigned</div>
              <div className="tabular">
                <span className="text-[1rem] font-bold text-ink">
                  {formatCount(metrics.assigned)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-stretch overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex w-11 shrink-0 items-center justify-center bg-accent text-ink-on-accent">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 1024 1024" aria-hidden="true">
                <path d="M0 0h1024v1024H0z" fill="none" />
                <path fill="currentColor" d="M464 720a48 48 0 1 0 96 0a48 48 0 1 0-96 0m16-304v184c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V416c0-4.4-3.6-8-8-8h-48c-4.4 0-8 3.6-8 8m475.7 440l-416-720c-6.2-10.7-16.9-16-27.7-16s-21.6 5.3-27.7 16l-416 720C56 877.4 71.4 904 96 904h832c24.6 0 40-26.6 27.7-48m-783.5-27.9L512 239.9l339.8 588.2z" />
              </svg>
            </div>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="text-[0.71875rem] font-medium text-ink-2">Unassigned</div>
              <div className="tabular">
                <span className="text-[1rem] font-bold text-ink">
                  {formatCount(metrics.unassigned)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-stretch overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex w-11 shrink-0 items-center justify-center bg-accent text-ink-on-accent">
              <Users className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="text-[0.71875rem] font-medium text-ink-2">Capacity Used</div>
              <div className="tabular">
                <span className="text-[1rem] font-bold text-ink">
                  {formatCount(metrics.capUsed)}/{formatCount(metrics.capTotal)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-stretch overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex w-11 shrink-0 items-center justify-center bg-accent text-ink-on-accent">
              <Gauge className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 px-3 py-2">
              <div className="text-[0.71875rem] font-medium text-ink-2">Capacity Left</div>
              <div className="tabular">
                <span className="text-[1rem] font-bold text-ink">
                  {formatCount(metrics.capLeft)}
                </span>
              </div>
            </div>
          </div>
        </section>

        <div className="pt-4">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              handleDispatch();
            }}
            disabled={running}
            aria-busy={running || undefined}
            title="Run deterministic assignment"
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-ctrl bg-accent px-3.5 text-[0.8125rem] font-medium text-ink-on-accent transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current text-ink-on-accent" />
            )}
            <span>{running ? "Running..." : "Run assignment"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink lg:h-screen lg:overflow-hidden">
      <aside className="hidden w-[16rem] shrink-0 border-r border-line bg-surface lg:block lg:h-full">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-ink opacity-35"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[15.5rem] border-r border-line bg-surface shadow-ui-lg">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:overflow-hidden">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-ctrl bg-soft text-ink lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-[1.0625rem] font-semibold tracking-tight text-ink">Ops Queue</h1>
          </div>

          <div className="max-w-[23.75rem] flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && query) setQuery("");
                }}
                placeholder="Search ID, title, skill, agent, reason..."
                aria-label="Global search"
                className="h-10 w-full rounded-full border border-transparent bg-soft pl-10 pr-9 text-[0.8125rem] text-ink placeholder:text-ink-muted transition-colors hover:bg-active focus:border-line-strong focus:bg-surface"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-active hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAssignFilter("unassigned")}
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-soft text-ink-2 transition-colors hover:bg-active hover:text-ink"
              aria-label={`${metrics.unassigned} unassigned requests`}
              title={`${metrics.unassigned} unassigned requests`}
            >
              <Bell className="h-4 w-4" />
              {metrics.unassigned > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand" />
              )}
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-[0.75rem] font-semibold text-ink-on-accent">
              QO
            </div>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-3 p-4 sm:px-6 sm:pb-5 sm:pt-3.5 lg:min-h-0 lg:overflow-hidden">
          <section
            aria-label="Agent capacity"
            className="grid shrink-0 grid-cols-1 gap-4 border-b border-line pb-3 sm:grid-cols-3"
          >
            {agents.map((ag) => {
              const totalSegs = 12;
              const filledSegs =
                ag.capacity > 0
                  ? Math.min(totalSegs, Math.round((ag.usedPoints / ag.capacity) * totalSegs))
                  : 0;
              const initials = ag.name.slice(0, 2).toUpperCase();
              return (
                <div key={ag.id} className="flex items-center gap-3.5 py-0.5">
                  <div className="relative h-[4.625rem] w-[7.75rem] shrink-0">
                    <svg viewBox="0 0 140 82" className="h-full w-full" aria-hidden="true">
                      {Array.from({ length: totalSegs }).map((_, idx) => {
                        const deg = -90 + (idx * 180) / (totalSegs - 1);
                        const rad = (deg * Math.PI) / 180;
                        const x = 70 + 52 * Math.sin(rad);
                        const y = 68 - 52 * Math.cos(rad);
                        const active = idx < filledSegs;
                        const tone = active
                          ? ag.leftPoints === 0
                            ? "fill-err"
                            : "fill-accent"
                          : "fill-active";
                        return (
                          <rect
                            key={idx}
                            x={-4.5}
                            y={-8}
                            width={9}
                            height={15}
                            rx={2.5}
                            transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${deg.toFixed(2)})`}
                            className={tone}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-x-0 bottom-0.5 flex flex-col items-center text-center">
                      <span className="text-[1.0625rem] font-bold leading-none tracking-tight text-ink">
                        {initials}
                      </span>
                      <span className="tabular mt-0.5 text-[0.65625rem] font-medium text-ink-muted">
                        {ag.usedPoints} of {ag.capacity} pts
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[0.8125rem] font-semibold text-ink">
                        {ag.name}
                      </span>
                      <span className="tabular font-mono text-[0.6875rem] text-ink-muted">#{ag.id}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {ag.skills.map((s) => (
                        <SkillBadge key={s} skill={s} />
                      ))}
                    </div>
                    <div className="tabular mt-1.5 text-[0.71875rem] font-medium text-ink-muted">
                      {ag.leftPoints} pts left
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          <div aria-live="polite" className={notice ? "shrink-0" : "hidden"}>
            {notice && (
              <div
                role="status"
                className={`flex items-start justify-between gap-3 rounded-card border px-4 py-3 text-[0.78125rem] ${notice.tone === "ok"
                    ? "border-ok bg-ok-subtle text-ok-text"
                    : notice.tone === "warn"
                      ? "border-warn bg-warn-subtle text-warn-text"
                      : "border-err bg-err-subtle text-err-text"
                  }`}
              >
                <div className="flex items-start gap-2.5">
                  {notice.tone === "ok" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold">{notice.headline}</div>
                    {notice.detail && <div className="mt-0.5 opacity-90">{notice.detail}</div>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="rounded-ctrl p-1 opacity-75 hover:opacity-100"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <section
            aria-label="Filters and actions"
            className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between"
          >
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[8.75rem] flex-1 sm:flex-initial">
                <label
                  htmlFor="status-filter"
                  className="mb-1.5 block text-[0.71875rem] font-medium text-ink-muted"
                >
                  Status
                </label>
                <select
                  id="status-filter"
                  value={assignFilter}
                  onChange={(e) => setAssignFilter(e.target.value as AssignFilter)}
                  className="h-10 w-full rounded-ctrl bg-soft px-3 text-[0.8125rem] font-medium text-ink hover:bg-active focus:bg-surface focus:ring-1 focus:ring-line-strong"
                >
                  <option value="all">All Status</option>
                  <option value="unassigned">Unassigned</option>
                  <option value="assigned">Assigned</option>
                  <option value="no_matching_skill">No matching skill</option>
                  <option value="no_capacity">No capacity</option>
                </select>
              </div>

              <div className="min-w-[8.75rem] flex-1 sm:flex-initial">
                <label
                  htmlFor="priority-filter"
                  className="mb-1.5 block text-[0.71875rem] font-medium text-ink-muted"
                >
                  Priority
                </label>
                <select
                  id="priority-filter"
                  value={prioFilter}
                  onChange={(e) => setPrioFilter(e.target.value as PrioFilter)}
                  className="h-10 w-full rounded-ctrl bg-soft px-3 text-[0.8125rem] font-medium text-ink hover:bg-active focus:bg-surface focus:ring-1 focus:ring-line-strong"
                >
                  <option value="all">All Priorities</option>
                  <option value="1">P1 · High</option>
                  <option value="2">P2 · Medium</option>
                  <option value="3">P3 · Low</option>
                </select>
              </div>

              <div className="min-w-[8.125rem] flex-1 sm:flex-initial">
                <label
                  htmlFor="skill-filter"
                  className="mb-1.5 block text-[0.71875rem] font-medium text-ink-muted"
                >
                  Skill
                </label>
                <select
                  id="skill-filter"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value as SkillFilter)}
                  className="h-10 w-full rounded-ctrl bg-soft px-3 text-[0.8125rem] font-medium text-ink hover:bg-active focus:bg-surface focus:ring-1 focus:ring-line-strong"
                >
                  <option value="all">All Skills</option>
                  <option value="api">API</option>
                  <option value="ui">UI</option>
                  <option value="data">DATA</option>
                  <option value="security">SECURITY</option>
                </select>
              </div>

              <div ref={colsMenuRef} className="relative min-w-[8.125rem] flex-1 sm:flex-initial">
                <span className="mb-1.5 block text-[0.71875rem] font-medium text-ink-muted">
                  Columns
                </span>
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  aria-expanded={colsOpen}
                  className="inline-flex h-10 w-full items-center justify-between gap-2 rounded-ctrl bg-soft px-3 text-[0.8125rem] font-medium text-ink hover:bg-active focus:bg-surface focus:ring-1 focus:ring-line-strong"
                >
                  <span className="flex items-center gap-1.5">
                    <Columns3 className="h-3.5 w-3.5 text-ink-muted" />
                    <span className="tabular">
                      {visibleCols.length}/{colOrder.length}
                    </span>
                  </span>
                  <span className="text-[0.6875rem] text-ink-muted">Visible</span>
                </button>

                {colsOpen && (
                  <div
                    role="menu"
                    aria-label="Column visibility"
                    className="absolute left-0 top-[calc(100%+6px)] z-30 w-48 rounded-card border border-line bg-elevated p-2 shadow-ui-md"
                  >
                    <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                      <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-muted">
                        Toggle columns
                      </span>
                      {hiddenCols.size > 0 && (
                        <button
                          type="button"
                          onClick={() => setHiddenCols(new Set())}
                          className="text-[0.6875rem] font-medium text-ink hover:underline"
                        >
                          Show all
                        </button>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      {colOrder.map((col) => {
                        const checked = !hiddenCols.has(col);
                        const onlyOneLeft = checked && visibleCols.length === 1;
                        return (
                          <label
                            key={col}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-ctrl px-2 py-1.5 text-[0.78125rem] transition-colors hover:bg-soft ${
                              onlyOneLeft ? "opacity-60" : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={onlyOneLeft}
                              onChange={() => toggleColVisibility(col)}
                              className="h-3.5 w-3.5 accent-accent"
                            />
                            <span className="font-medium text-ink">{COL_LABELS[col]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-10 rounded-ctrl px-3 text-[0.78125rem] font-medium text-ink-2 hover:bg-soft hover:text-ink"
                >
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setFieldErrors({});
                  setModalOpen(true);
                }}
                className="inline-flex h-11 items-center gap-1.5 rounded-ctrl bg-accent px-4 text-[0.8125rem] font-medium text-ink-on-accent transition-colors hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" />
                <span>Add request</span>
              </button>

              <button
                type="button"
                onClick={handleDispatch}
                disabled={running}
                aria-busy={running || undefined}
                title="Run deterministic assignment"
                className="inline-flex h-10 items-center gap-1.5 rounded-ctrl border border-line bg-surface px-3.5 text-[0.8125rem] font-medium text-ink transition-colors hover:bg-soft disabled:opacity-60 lg:hidden"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current text-brand" />
                )}
                <span>{running ? "Running..." : "Run assignment"}</span>
              </button>
            </div>
          </section>

          {items.length === 0 ? (
            <div className="rounded-card border border-dashed border-line-strong py-14 text-center">
              <Inbox className="mx-auto mb-2.5 h-6 w-6 text-ink-muted" />
              <p className="text-[0.875rem] font-medium text-ink">No operational requests yet</p>
              <p className="mt-1 text-[0.78125rem] text-ink-2">
                Add a request to start triaging and assigning work across agents.
              </p>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-card border border-dashed border-line-strong py-14 text-center">
              <Search className="mx-auto mb-2.5 h-6 w-6 text-ink-muted" />
              <p className="text-[0.875rem] font-medium text-ink">No requests match these filters</p>
              <p className="mt-1 text-[0.78125rem] text-ink-2">
                Reset the active filters to view all requests in the queue.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 h-9 rounded-ctrl bg-accent px-4 text-[0.78125rem] font-medium text-ink-on-accent hover:bg-accent-hover"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="no-scrollbar hidden min-h-0 flex-1 overflow-auto rounded-ctrl border border-line md:block">
                <table className="w-full border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-soft">
                    <tr className="text-[0.75rem] font-medium text-ink-muted">
                      {visibleCols.map((col) => {
                        const active = sortField === col;
                        const isOver = overCol === col && dragCol !== col;
                        return (
                          <th
                            key={col}
                            scope="col"
                            draggable
                            aria-sort={
                              active ? (sortDir === "asc" ? "ascending" : "descending") : "none"
                            }
                            onDragStart={(e) => {
                              setDragCol(col);
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (overCol !== col) setOverCol(col);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (dragCol) moveCol(dragCol, col);
                              setDragCol(null);
                              setOverCol(null);
                            }}
                            onDragEnd={() => {
                              setDragCol(null);
                              setOverCol(null);
                            }}
                            className={`select-none px-4 py-3 transition-colors ${
                              col === "effort" ? "text-right" : ""
                            } ${isOver ? "bg-active" : ""} ${
                              dragCol === col ? "opacity-50" : ""
                            }`}
                          >
                            <div
                              className={`inline-flex items-center gap-1.5 ${
                                col === "effort" ? "justify-end" : ""
                              }`}
                            >
                              <GripVertical
                                className="h-3.5 w-3.5 shrink-0 cursor-grab text-ink-disabled active:cursor-grabbing"
                                aria-hidden="true"
                              />
                              <button
                                type="button"
                                onClick={() => toggleSort(col)}
                                className={`inline-flex items-center gap-1 font-medium transition-colors hover:text-ink ${
                                  active ? "text-ink" : "text-ink-muted"
                                }`}
                              >
                                <span>{COL_LABELS[col]}</span>
                                {active ? (
                                  sortDir === "asc" ? (
                                    <ArrowUp className="h-3 w-3" />
                                  ) : (
                                    <ArrowDown className="h-3 w-3" />
                                  )
                                ) : (
                                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                                )}
                              </button>
                            </div>
                          </th>
                        );
                      })}
                      <th scope="col" className="rounded-r-ctrl px-4 py-3 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {visibleItems.map((req) => {
                      const stamp = splitUtc(req.createdAt);
                      return (
                        <tr
                          key={req.id}
                          tabIndex={0}
                          onClick={() => setDrawerItem(req)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setDrawerItem(req);
                            }
                          }}
                          className="cursor-pointer transition-colors hover:bg-hover"
                        >
                          {visibleCols.map((col) => {
                            if (col === "assignee") {
                              return (
                                <td key={col} className="whitespace-nowrap px-4 py-3.5 align-middle">
                                  {req.assigneeId && req.assigneeName ? (
                                    <AgentInline id={req.assigneeId} name={req.assigneeName} />
                                  ) : (
                                    <span className="text-[0.78125rem] text-ink-muted">—</span>
                                  )}
                                </td>
                              );
                            }
                            if (col === "request") {
                              return (
                                <td key={col} className="max-w-[17.5rem] px-4 py-3.5 align-middle">
                                  <div
                                    className="truncate text-[0.84375rem] font-semibold text-ink"
                                    title={req.title}
                                  >
                                    {req.title}
                                  </div>
                                  <div className="tabular mt-0.5 font-mono text-[0.75rem] text-ink-muted">
                                    #{req.id}
                                  </div>
                                </td>
                              );
                            }
                            if (col === "created") {
                              return (
                                <td key={col} className="whitespace-nowrap px-4 py-3.5 align-middle">
                                  <div className="tabular text-[0.8125rem] font-medium text-ink">
                                    {stamp.date}
                                  </div>
                                  <div className="tabular mt-0.5 text-[0.75rem] text-ink-muted">
                                    {stamp.time}
                                  </div>
                                </td>
                              );
                            }
                            if (col === "priority") {
                              return (
                                <td key={col} className="whitespace-nowrap px-4 py-3.5 align-middle">
                                  <PriorityBadge level={req.priority} />
                                </td>
                              );
                            }
                            if (col === "skill") {
                              return (
                                <td key={col} className="whitespace-nowrap px-4 py-3.5 align-middle">
                                  <SkillBadge skill={req.skill} />
                                </td>
                              );
                            }
                            if (col === "effort") {
                              return (
                                <td
                                  key={col}
                                  className="tabular whitespace-nowrap px-4 py-3.5 text-right align-middle text-[0.84375rem] font-semibold text-ink"
                                >
                                  {req.effortPoints} pts
                                </td>
                              );
                            }
                            return (
                              <td key={col} className="whitespace-nowrap py-3.5 pl-11 pr-4 align-middle">
                                <AssignmentStatus
                                  assigneeId={req.assigneeId}
                                  assigneeName={req.assigneeName}
                                  reason={req.skipReason}
                                />
                              </td>
                            );
                          })}
                          <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDrawerItem(req);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-ctrl text-ink-muted hover:bg-soft hover:text-ink"
                              aria-label={`Inspect ${req.id}`}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2.5 md:hidden">
                {visibleItems.map((req) => {
                  const stamp = splitUtc(req.createdAt);
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => setDrawerItem(req)}
                      className="block w-full rounded-card border border-line bg-surface p-4 text-left transition-colors hover:bg-hover"
                    >
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[0.84375rem] font-semibold text-ink">{req.title}</div>
                          <div className="tabular mt-0.5 font-mono text-[0.75rem] text-ink-muted">
                            #{req.id}
                          </div>
                        </div>
                        <PriorityBadge level={req.priority} />
                      </div>
                      <div className="tabular mb-3 text-[0.71875rem] text-ink-muted">
                        {stamp.date} · {stamp.time}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                        <div className="flex items-center gap-2">
                          <SkillBadge skill={req.skill} />
                          <span className="tabular text-[0.78125rem] font-semibold text-ink">
                            {req.effortPoints} pts
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <AssignmentStatus
                            assigneeId={req.assigneeId}
                            assigneeName={req.assigneeName}
                            reason={req.skipReason}
                          />
                          {req.assigneeId && req.assigneeName && (
                            <span className="text-[0.75rem] font-medium text-ink-2">
                              {req.assigneeName}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex items-center justify-between border-t border-line-subtle pt-4 text-[0.78125rem] text-ink-muted">
            <span className="tabular">
              Showing {visibleItems.length > 0 ? 1 : 0} to {formatCount(visibleItems.length)} of{" "}
              {formatCount(items.length)} requests
            </span>
            <div className="flex items-center gap-1.5">
              <span className="tabular inline-flex h-7 w-7 items-center justify-center rounded-ctrl bg-accent text-[0.75rem] font-semibold text-ink-on-accent">
                1
              </span>
            </div>
          </div>
        </main>
      </div>

      <CreateDialog
        open={modalOpen}
        busy={creating}
        serverIssue={formError}
        fieldIssues={fieldErrors}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
      />

      <DetailDrawer item={drawerItem} agents={agents} onClose={() => setDrawerItem(null)} />
    </div>
  );
}
