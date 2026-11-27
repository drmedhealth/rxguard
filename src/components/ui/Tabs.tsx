"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "./Icon";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  badge?: ReactNode;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  idPrefix: string;
}

/** WAI-ARIA tabs with roving focus (arrow keys, Home, End). */
export function Tabs<T extends string>({ items, value, onChange, label, idPrefix }: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const stripRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const max = strip.scrollWidth - strip.clientWidth;
    setOverflow({ left: strip.scrollLeft > 2, right: strip.scrollLeft < max - 2 });
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    measure();
    strip.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(strip);
    return () => {
      strip.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  // Keep the active tab visible on narrow screens.
  useEffect(() => {
    const index = items.findIndex((item) => item.id === value);
    refs.current[index]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [value, items]);

  const scrollBy = (direction: 1 | -1) => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollBy({ left: direction * strip.clientWidth * 0.6, behavior: "smooth" });
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = items.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    const item = items[next];
    if (!item) return;
    onChange(item.id);
    refs.current[next]?.focus();
  };

  const arrow =
    "border-line bg-surface-solid text-fg absolute top-1/2 z-10 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border shadow-card";
  return (
    <div className="relative">
      {/* Scroll arrows are pointer conveniences; keyboard users move with arrow keys. */}
      {overflow.left ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollBy(-1)}
          className={cn(arrow, "left-1")}
        >
          <Icon name="chevronLeft" size={16} />
        </button>
      ) : null}
      {overflow.right ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollBy(1)}
          className={cn(arrow, "right-1")}
        >
          <Icon name="chevronRight" size={16} />
        </button>
      ) : null}
      <div
        ref={stripRef}
        role="tablist"
        aria-label={label}
        className={cn(
          "border-line bg-surface flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-2xl border p-1 backdrop-blur-xl",
          overflow.left && "pl-10",
          overflow.right && "pr-10",
        )}
      >
        {items.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[index] = el;
              }}
              id={`${idPrefix}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                selected ? "text-accent-fg" : "text-muted hover:text-fg",
              )}
            >
              {selected ? (
                <motion.span
                  layoutId={`${idPrefix}-indicator`}
                  className="bg-accent absolute inset-0 rounded-xl"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                />
              ) : null}
              <span className="relative">{item.label}</span>
              {item.badge ? <span className="relative">{item.badge}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
