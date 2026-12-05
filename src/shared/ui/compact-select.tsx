"use client";

import { Check, ChevronDown } from "lucide-react";
import { useId } from "react";

import { cn } from "@/shared/lib/cn";

export interface CompactSelectOption {
  value: string;
  label: string;
}

interface CompactSelectProps {
  label: string;
  value: string;
  options: readonly CompactSelectOption[];
  onChange: (value: string) => void;
}

/** Anchored popover menu in the style of the language menu; the popover API handles dismissal. */
export function CompactSelect({ label, value, options, onChange }: CompactSelectProps) {
  const menuId = `select-menu-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const anchor = `--${menuId}`;
  const current = options.find((option) => option.value === value) ?? options[0];

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-label={`${label}: ${current?.label ?? ""}`}
        style={{ anchorName: anchor }}
        className="inline-flex h-9 min-w-0 max-w-full shrink cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-50 pl-3 pr-2.5 text-xs text-[var(--color-text)] shadow-xs transition-colors hover:border-neutral-400 hover:bg-white"
      >
        <span className="shrink-0 font-medium text-neutral-500">{label}:</span>
        <span className="truncate font-semibold">{current?.label}</span>
        <ChevronDown
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
        />
      </button>

      <div
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={label}
        style={{ positionAnchor: anchor }}
        className="select-menu max-h-72 min-w-48 max-w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
      >
        {options.map((option) => {
          const selected = option.value === current?.value;
          return (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              popoverTarget={menuId}
              popoverTargetAction="hide"
              onClick={() => onChange(option.value)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--color-text)] hover:bg-neutral-100 focus-visible:bg-neutral-100"
            >
              <span className="flex-1 truncate">{option.label}</span>
              <Check
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0 stroke-[2.5] text-[var(--color-action)]",
                  !selected && "invisible",
                )}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
