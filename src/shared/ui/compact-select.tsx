"use client";

import { Check, ChevronDown } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { useId, useRef } from "react";

import { cn } from "@/shared/lib/cn";

export interface CompactSelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface SelectFieldProps<T extends string | number> {
  id?: string;
  label: string;
  value: T;
  options: readonly CompactSelectOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  children?: ReactNode;
}

function navigateMenu(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key === "Escape") {
    event.stopPropagation();
    return;
  }
  if (event.key === "Tab") {
    event.currentTarget.hidePopover();
    return;
  }
  const items = [...event.currentTarget.querySelectorAll("button")];
  const index = items.indexOf(event.target as HTMLButtonElement);
  const destinations: Record<string, number> = {
    ArrowDown: (index + 1) % items.length,
    ArrowUp: (index + items.length - 1) % items.length,
    Home: 0,
    End: items.length - 1,
  };
  const next = items[destinations[event.key]];
  if (next) {
    event.preventDefault();
    next.focus();
  }
}

/** Anchored popover menu in the style of the language menu; the popover API handles dismissal. */
export function SelectField<T extends string | number>({
  id,
  label,
  value,
  options,
  onChange,
  children,
  className,
}: SelectFieldProps<T>) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = `select-menu-${useId().replaceAll(/[^a-zA-Z0-9]/gu, "")}`;
  const anchor = `--${menuId}`;
  const current = options.find((option) => option.value === value) ?? options[0];

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={!current}
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={`${label}: ${current?.label ?? ""}`}
        style={{ anchorName: anchor }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
        className={cn(
          "inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 text-left disabled:cursor-default disabled:opacity-50",
          className,
        )}
      >
        {children}
        <span className="flex-1 truncate">{current?.label}</span>
        <ChevronDown
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
        />
      </button>

      <div
        id={menuId}
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-label={label}
        onToggle={(event) => {
          if (event.newState === "open") {
            event.currentTarget.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
          }
        }}
        onKeyDown={navigateMenu}
        style={{ positionAnchor: anchor }}
        className="select-menu min-w-48 max-w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
      >
        {options.map((option) => {
          const selected = option.value === current?.value;
          return (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              tabIndex={-1}
              aria-checked={selected}
              popoverTarget={menuId}
              popoverTargetAction="hide"
              onClick={() => {
                trigger.current?.focus();
                onChange(option.value);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--color-text)] hover:bg-neutral-100 focus-visible:bg-neutral-100"
            >
              <span className="flex-1 truncate">{option.label}</span>
              {selected && (
                <Check
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 stroke-[2.5] text-[var(--color-action)]"
                />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function CompactSelect({
  label,
  value,
  options,
  onChange,
}: Pick<SelectFieldProps<string>, "label" | "value" | "options" | "onChange">) {
  return (
    <SelectField
      label={label}
      value={value}
      options={options}
      onChange={onChange}
      className="h-9 rounded-xl border border-neutral-300 bg-neutral-50 pl-3 pr-2.5 text-xs font-semibold text-[var(--color-text)] shadow-xs transition-colors hover:border-neutral-400 hover:bg-white"
    >
      <span className="shrink-0 font-medium text-neutral-500">{label}:</span>
    </SelectField>
  );
}
