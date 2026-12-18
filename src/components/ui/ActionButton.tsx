"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "outline" | "ghost";
type Size = "sm" | "md";

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const VARIANT_MAP: Record<Variant, string> = {
  primary:
    "border border-accent bg-accent text-ink-on-accent hover:bg-accent-hover active:bg-accent-active",
  outline: "border border-line bg-surface text-ink hover:bg-hover active:bg-active",
  ghost: "border border-transparent bg-transparent text-ink-2 hover:bg-hover hover:text-ink",
};

const SIZE_MAP: Record<Size, string> = {
  sm: "h-7 px-2.5 text-[0.75rem]",
  md: "h-8 px-3 text-[0.8125rem]",
};

export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(
  function ActionButton(
    { variant = "outline", size = "md", loading = false, disabled, className = "", children, ...rest },
    ref
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center gap-1.5 rounded-ctrl font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 ${VARIANT_MAP[variant]} ${SIZE_MAP[size]} ${className}`}
        {...rest}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);
