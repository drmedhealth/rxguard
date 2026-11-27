"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, SkeletonList } from "@/components/ui/Feedback";
import type { Medication } from "@/domain/schemas";
import { loadDemo } from "@/features/demo/lib/loadDemo";
import { useMedsStore } from "@/stores/medsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { useState } from "react";
import { toast } from "sonner";
import { emptyDraft, type MedDraft, splitRxNormName } from "../lib/naming";
import { type DrugSuggestion, getIngredients } from "../lib/rxnav";
import { LabelScanner } from "./LabelScanner";
import { MedEditor } from "./MedEditor";
import { MedList } from "./MedList";
import { MedSearch } from "./MedSearch";

interface EditorState {
  draft: MedDraft;
  notice?: string;
  /** Changes whenever a new draft opens, so the form resets. */
  key: number;
}

export function MedsPanel() {
  const hydrated = useUIStore((s) => s.hydrated);
  const meds = useMedsStore((s) => s.meds);
  const { add, update, remove, restore } = useMedsStore.getState();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [resolving, setResolving] = useState(false);

  const open = (draft: MedDraft, notice?: string) => setEditor({ draft, notice, key: Date.now() });

  const onPick = async (suggestion: DrugSuggestion) => {
    const { name, strength } = splitRxNormName(suggestion.name);
    setResolving(true);
    const ingredients = await getIngredients(suggestion.rxcui).catch(() => []);
    setResolving(false);
    open({
      ...emptyDraft(),
      name,
      strength,
      rxcui: suggestion.rxcui,
      ingredients,
      source: "search",
    });
  };

  const onSave = (draft: MedDraft) => {
    if (draft.id) {
      update(draft.id, draft);
      toast.success(`${draft.name} updated`);
    } else {
      add({
        ...draft,
        ingredients: draft.ingredients.length ? draft.ingredients : [draft.name.toLowerCase()],
      });
      toast.success(`${draft.name} added`, {
        action: { label: "Check interactions", onClick: () => navigateToTab("interactions") },
      });
    }
    setEditor(null);
  };

  const onRemove = (med: Medication) => {
    remove(med.id);
    toast(`${med.name} removed`, { action: { label: "Undo", onClick: () => restore(med) } });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-6">
        <Card className="p-5">
          <CardHeader
            title="Add a medication"
            description="Search the NIH RxNorm database or scan a label."
          />
          <div className="mt-5 flex flex-col gap-5">
            <MedSearch
              onPick={(s) => void onPick(s)}
              onManual={(name) =>
                open(
                  { ...emptyDraft(), name },
                  "Not linked to RxNorm: label lookups use the name you type.",
                )
              }
            />
            <div className="text-muted flex items-center gap-3 text-xs">
              <span className="bg-line h-px flex-1" /> or <span className="bg-line h-px flex-1" />
            </div>
            <LabelScanner onResult={(draft, notice) => open(draft, notice)} />
          </div>
        </Card>
        {resolving ? <SkeletonList rows={1} label="Looking up ingredients" /> : null}
        {editor ? (
          <MedEditor
            key={editor.key}
            initial={editor.draft}
            notice={editor.notice}
            onSave={onSave}
            onCancel={() => setEditor(null)}
          />
        ) : null}
      </div>

      <Card className="p-5">
        <CardHeader
          title="My medications"
          description={
            hydrated ? `${meds.length} on your list · stored only in this browser` : "Loading…"
          }
          actions={
            meds.length > 1 ? (
              <Button
                variant="primary"
                size="sm"
                icon="shield"
                onClick={() => navigateToTab("interactions")}
              >
                Check interactions
              </Button>
            ) : null
          }
        />
        <div className="mt-5">
          {!hydrated ? (
            <SkeletonList rows={3} label="Loading medications" />
          ) : meds.length === 0 ? (
            <EmptyState
              icon="pill"
              title="No medications yet"
              description="Add what you take, including over-the-counter medicines and supplements, or explore with a sample list."
              action={
                <Button icon="play" onClick={loadDemo}>
                  Load demo list
                </Button>
              }
            />
          ) : (
            <MedList meds={meds} onEdit={(med) => open(med)} onRemove={onRemove} />
          )}
        </div>
      </Card>
    </div>
  );
}
