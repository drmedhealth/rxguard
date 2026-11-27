"use client";

import { cn } from "@/lib/utils";
import { type KeyboardEvent, useRef } from "react";
import { Icon, type IconName } from "./Icon";

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** Show icons only (labels remain available to assistive tech). */
  iconOnly?: boolean;
  size?: "sm" | "md";
}

/** Radio group styled as a segmented control, with arrow-key navigation. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  iconOnly = false,
  size = "md",
}: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="border-line bg-surface-2 inline-flex rounded-xl border p-0.5"
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={iconOnly ? option.label : undefined}
            title={iconOnly ? option.label : undefined}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-[0.6rem] font-medium transition-colors",
              size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-3 text-sm",
              checked ? "bg-surface-solid text-fg shadow-card" : "text-muted hover:text-fg",
            )}
          >
            {option.icon ? <Icon name={option.icon} size={15} /> : null}
            {iconOnly ? null : option.label}
          </button>
        );
      })}
    </div>
  );
}
