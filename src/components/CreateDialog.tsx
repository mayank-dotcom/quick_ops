"use client";

import { useEffect, useRef, useState } from "react";
import { FilePlus2, Flag, Plus, X, Zap } from "lucide-react";
import type { NewItemInput, PriorityLevel, SkillTag } from "@/lib/types";
import { ActionButton } from "./ui/ActionButton";

interface CreateDialogProps {
  open: boolean;
  busy: boolean;
  serverIssue: string | null;
  fieldIssues: Record<string, string>;
  onClose: () => void;
  onSubmit: (payload: NewItemInput) => Promise<void>;
}

const SKILLS: SkillTag[] = ["api", "ui", "data", "security"];

export function CreateDialog({
  open,
  busy,
  serverIssue,
  fieldIssues,
  onClose,
  onSubmit,
}: CreateDialogProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>(2);
  const [skill, setSkill] = useState<SkillTag>("api");
  const [effortPoints, setEffortPoints] = useState<number>(2);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    if (!open) {
      setTitle("");
      setPriority(2);
      setSkill("api");
      setEffortPoints(2);
      setLocalError(null);
      return;
    }
    const prev = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !busyRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const trimmedLen = title.trim().length;
  const titleErr = localError ?? fieldIssues.title;

  async function handleForm(e: React.FormEvent) {
    e.preventDefault();
    if (trimmedLen < 3 || trimmedLen > 120) {
      setLocalError("Title must be between 3 and 120 characters.");
      inputRef.current?.focus();
      return;
    }
    setLocalError(null);
    await onSubmit({
      title: title.trim(),
      priority,
      skill,
      effortPoints,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-dialog-heading"
    >
      <div
        className="fixed inset-0 bg-ink opacity-35"
        aria-hidden="true"
        onClick={() => {
          if (!busy) onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-overlay border border-line bg-elevated shadow-ui-lg sm:rounded-overlay">
        <div className="flex items-center justify-between gap-3 bg-accent px-5 py-2.5 text-ink-on-accent">
          <div className="flex min-w-0 items-center gap-3">
            <FilePlus2 className="h-7 w-7 shrink-0 text-ink-on-accent" />
            <span className="h-7 w-px shrink-0 bg-ink-on-accent opacity-80" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="create-dialog-heading"
                className="truncate text-[0.9375rem] font-semibold leading-tight text-ink-on-accent"
              >
                Add operational request
              </h2>
              <p className="text-[0.75rem] leading-tight text-ink-on-accent opacity-75">
                Added to the queue as unassigned until the next run.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ctrl text-ink-on-accent opacity-80 transition-colors hover:bg-accent-hover hover:opacity-100 disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleForm} className="space-y-4 bg-surface px-5 pb-7 pt-5">
          {serverIssue && !titleErr && (
            <div
              role="alert"
              className="rounded-ctrl border border-err bg-err-subtle px-3 py-2 text-[0.78125rem] font-medium text-err-text"
            >
              {serverIssue}
            </div>
          )}

          <div>
            <label htmlFor="req-title" className="mb-1.5 block text-[0.8125rem] font-semibold text-ink">
              Request title <span className="text-err-text">*</span>
            </label>
            <input
              ref={inputRef}
              id="req-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="e.g. Fix webhook retry backoff"
              maxLength={125}
              aria-invalid={Boolean(titleErr)}
              aria-describedby="req-title-help"
              className={`h-10 w-full rounded-ctrl border bg-surface px-3.5 text-[0.8125rem] text-ink placeholder:text-ink-muted transition-colors ${
                titleErr ? "border-err" : "border-line hover:border-line-strong focus:border-accent"
              }`}
            />
            <div id="req-title-help" className="mt-1 flex items-center justify-between text-[0.71875rem]">
              <span className={titleErr ? "font-medium text-err-text" : "text-transparent select-none"}>
                {titleErr ?? "ok"}
              </span>
              <span className="tabular text-ink-muted">{trimmedLen}/120</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="req-prio"
                className="mb-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink"
              >
                <Flag className="h-[1.125rem] w-[1.125rem] fill-current text-ink" />
                <span>Priority</span>
              </label>
              <select
                id="req-prio"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) as PriorityLevel)}
                className="h-10 w-full rounded-ctrl border border-line bg-surface px-3 text-[0.8125rem] text-ink hover:border-line-strong focus:border-accent"
              >
                <option value={1}>1 - High (Urgent)</option>
                <option value={2}>2 - Medium</option>
                <option value={3}>3 - Low</option>
              </select>
              {fieldIssues.priority && (
                <p className="mt-1 text-[0.71875rem] text-err-text">{fieldIssues.priority}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="req-skill"
                className="mb-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  className="h-[1.125rem] w-[1.125rem] shrink-0 text-ink"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M10.4 2.2a1.5 1.5 0 0 1 3.2 0l.26 1.38a7.9 7.9 0 0 1 1.72.71l1.16-.79a1.5 1.5 0 0 1 2.26 2.26l-.79 1.16c.29.55.53 1.12.71 1.72l1.38.26a1.5 1.5 0 0 1 0 3.2l-1.38.26a7.9 7.9 0 0 1-.71 1.72l.79 1.16a1.5 1.5 0 0 1-2.26 2.26l-1.16-.79c-.55.29-1.12.53-1.72.71l-.26 1.38a1.5 1.5 0 0 1-3.2 0l-.26-1.38a7.9 7.9 0 0 1-1.72-.71l-1.16.79a1.5 1.5 0 0 1-2.26-2.26l.79-1.16a7.9 7.9 0 0 1-.71-1.72l-1.38-.26a1.5 1.5 0 0 1 0-3.2l1.38-.26c.18-.6.42-1.17.71-1.72L5 5.76A1.5 1.5 0 0 1 7.26 3.5l1.16.79c.55-.29 1.12-.53 1.72-.71zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6"
                  />
                </svg>
                <span>Required skill</span>
              </label>
              <select
                id="req-skill"
                value={skill}
                onChange={(e) => setSkill(e.target.value as SkillTag)}
                className="h-10 w-full rounded-ctrl border border-line bg-surface px-3 text-[0.8125rem] uppercase text-ink hover:border-line-strong focus:border-accent"
              >
                {SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
              {fieldIssues.skill && (
                <p className="mt-1 text-[0.71875rem] text-err-text">{fieldIssues.skill}</p>
              )}
            </div>
          </div>

          <div>
            <span className="mb-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink">
              <Zap className="h-[1.125rem] w-[1.125rem] fill-current text-ink" />
              <span>Effort points (1–5)</span>
            </span>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => setEffortPoints(pts)}
                  className={`tabular h-9 rounded-ctrl border text-[0.8125rem] font-medium transition-colors ${
                    effortPoints === pts
                      ? "border-accent bg-soft font-semibold text-ink"
                      : "border-line bg-surface text-ink-2 hover:bg-hover"
                  }`}
                >
                  {pts} pt{pts > 1 ? "s" : ""}
                </button>
              ))}
            </div>
            {fieldIssues.effortPoints && (
              <p className="mt-1 text-[0.71875rem] text-err-text">{fieldIssues.effortPoints}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-line-subtle pt-5">
            <ActionButton type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              loading={busy}
              className="h-10 px-4 text-[0.8125rem]"
            >
              {!busy && <Plus className="h-4 w-4" />}
              <span>{busy ? "Adding..." : "Add request"}</span>
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
