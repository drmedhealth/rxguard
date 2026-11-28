"use client";

import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { cn, isAbortError } from "@/lib/utils";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { type DrugSuggestion, searchDrugs, spellingSuggestions } from "../lib/rxnav";

interface MedSearchProps {
  onPick: (suggestion: DrugSuggestion) => void;
  onManual: (name: string) => void;
}

type Status = "idle" | "loading" | "done" | "error";

/** RxNorm autocomplete following the WAI-ARIA combobox pattern. */
export function MedSearch({ onPick, onManual }: MedSearchProps) {
  const [query, setQuery] = useState("");
  // Results are tied to the query they answer, so a fast typist never picks a stale match.
  const [found, setFound] = useState<{ query: string; items: DrugSuggestion[] }>({
    query: "",
    items: [],
  });
  const [spelling, setSpelling] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [retryToken, setRetryToken] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Pending close from the last blur. Cancelled on refocus so a quick return to the
  // field (e.g. tapping away and back) doesn't close the list while the user types.
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelBlurClose = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    blurTimer.current = null;
  };
  useEffect(() => cancelBlurClose, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setStatus("loading");
      searchDrugs(term, controller.signal)
        .then(async (items) => {
          const spell = items.length ? [] : await spellingSuggestions(term, controller.signal);
          setFound({ query: term, items });
          setActive(items.length ? 0 : -1);
          setSpelling(spell);
          setStatus("done");
        })
        .catch((error: unknown) => {
          if (!isAbortError(error)) setStatus("error");
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, retryToken]);

  const choose = (suggestion: DrugSuggestion) => {
    onPick(suggestion);
    setQuery("");
    setFound({ query: "", items: [] });
    setOpen(false);
  };

  const manual = () => {
    if (!query.trim()) return;
    onManual(query.trim());
    setQuery("");
    setOpen(false);
  };

  const fresh = found.query === query.trim();
  const results = fresh ? found.items : [];
  // Options: results, then the manual entry row.
  const optionCount = results.length + (query.trim() ? 1 : 0);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (optionCount ? (i + 1) % optionCount : -1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (optionCount ? (i - 1 + optionCount) % optionCount : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const picked = results[active];
      if (picked) choose(picked);
      // Wait for results for what was typed rather than guessing a manual entry.
      else if (active === results.length || (fresh && status !== "loading")) manual();
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  const showList = open && query.trim().length >= 2;
  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div className="relative">
      <label htmlFor="med-search" className="text-fg text-sm font-medium">
        Search RxNorm
      </label>
      <div className="relative mt-1.5">
        <Icon
          name="search"
          className="text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        />
        <input
          ref={inputRef}
          id="med-search"
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          aria-describedby="med-search-hint"
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. metformin, lisinopril 10 mg"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (e.target.value.trim().length < 2) setStatus("idle");
          }}
          onFocus={() => {
            cancelBlurClose();
            setOpen(true);
          }}
          onBlur={() => {
            cancelBlurClose();
            blurTimer.current = setTimeout(() => setOpen(false), 150);
          }}
          onKeyDown={onKeyDown}
          className="border-line-strong bg-surface-solid text-fg placeholder:text-muted/80 hover:border-accent/60 focus-visible:border-accent h-12 w-full rounded-xl border pr-10 pl-10 text-base transition-colors"
        />
        {status === "loading" ? (
          <Spinner className="text-muted absolute top-1/2 right-3 -translate-y-1/2" />
        ) : null}
      </div>
      <p id="med-search-hint" className="text-muted mt-1.5 text-xs">
        Type at least 2 letters. Press <span className="font-mono">/</span> anywhere to jump here.
      </p>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Medication suggestions"
          className="border-line bg-surface-solid absolute z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-xl border p-1 shadow-xl"
        >
          {status === "error" ? (
            <li
              className="text-major flex items-center justify-between gap-2 px-3 py-2 text-sm"
              role="presentation"
            >
              Could not reach RxNav.
              <button
                type="button"
                className="text-accent font-medium underline"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setRetryToken((t) => t + 1)}
              >
                Retry
              </button>
            </li>
          ) : null}
          {results.map((r, i) => (
            <li
              key={r.rxcui}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(r)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm",
                i === active ? "bg-accent-soft text-fg" : "text-fg",
              )}
            >
              <span>{r.name}</span>
              <span className="text-muted font-mono text-xs">RxCUI {r.rxcui}</span>
            </li>
          ))}
          {status === "done" && fresh && results.length === 0 ? (
            <li role="presentation" className="text-muted px-3 py-2 text-sm">
              No RxNorm match.
              {spelling.length ? (
                <>
                  {" "}
                  Did you mean{" "}
                  {spelling.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      className="text-accent font-medium underline"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setQuery(s);
                        inputRef.current?.focus();
                      }}
                    >
                      {s}
                      {i < spelling.length - 1 ? ", " : ""}
                    </button>
                  ))}
                  ?
                </>
              ) : null}
            </li>
          ) : null}
          {query.trim() ? (
            <li
              id={optionId(results.length)}
              role="option"
              aria-selected={active === results.length}
              onMouseDown={(e) => e.preventDefault()}
              onClick={manual}
              onMouseEnter={() => setActive(results.length)}
              className={cn(
                "text-muted flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm",
                active === results.length && "bg-accent-soft text-fg",
              )}
            >
              <Icon name="plus" size={15} /> Add “{query.trim()}” manually
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
