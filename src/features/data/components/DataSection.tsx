"use client";

import { Button } from "@/components/ui/Button";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Alert } from "@/components/ui/Feedback";
import { Segmented } from "@/components/ui/Segmented";
import { downloadText } from "@/lib/download";
import { plural } from "@/lib/utils";
import { useDemoStore } from "@/stores/demoStore";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  type Backup,
  backupFileName,
  buildBackup,
  type ImportMode,
  parseBackup,
  summarizeBackup,
} from "../lib/backup";
import { applyBackupData, collectBackupData, deleteAllData } from "../lib/dataActions";

/** Backup, restore and "Delete all my data", shown in the Settings drawer. */
export function DataSection() {
  const demo = useDemoStore((s) => s.active);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    const backup = buildBackup(await collectBackupData());
    downloadText(backupFileName(), JSON.stringify(backup, null, 2), "application/json");
    toast.success("Backup downloaded", {
      description: "It contains your health data but no API keys. Store it somewhere safe.",
    });
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    setPending(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("This file is too large to be an RxGuard backup.");
      return;
    }
    const result = parseBackup(await file.text());
    if (result.ok) setPending(result.backup);
    else setError(result.error);
    if (fileRef.current) fileRef.current.value = "";
  };

  const onImport = async () => {
    if (!pending) return;
    if (mode === "replace") {
      const ok = await confirmDialog({
        title: "Replace all your data with this backup?",
        description:
          "Your current medications, profile, wallet details, dose history and preferences will be overwritten. Export a backup first if you might need them.",
        confirmLabel: "Replace my data",
        tone: "danger",
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await applyBackupData(pending.data, mode);
      toast.success(mode === "replace" ? "Backup restored" : "Backup merged");
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const onDeleteAll = async () => {
    const ok = await confirmDialog({
      title: "Delete all your RxGuard data?",
      description:
        "This permanently erases your medications, profile, results, dose history, wallet details, saved API keys, cached data and the offline app from this browser. It cannot be undone.",
      confirmLabel: "Delete everything",
      tone: "danger",
      requireText: "DELETE",
    });
    if (!ok) return;
    setBusy(true);
    await deleteAllData();
    window.location.replace("/");
  };

  const summary = pending ? summarizeBackup(pending) : null;

  return (
    <section aria-labelledby="data-title" className="border-line flex flex-col gap-3 border-t pt-6">
      <h3 id="data-title" className="text-fg text-sm font-medium">
        Your data
      </h3>
      <p className="text-muted text-xs">
        Everything lives in this browser. Back it up to move it to another device; API keys are
        never included.
      </p>
      {demo ? (
        <Alert tone="info" title="Exit demo mode to back up or restore your own data" />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button icon="download" onClick={() => void onExport()}>
            Export backup
          </Button>
          <Button icon="upload" onClick={() => fileRef.current?.click()}>
            Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a backup file"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </div>
      )}
      {error ? <Alert tone="error" title={error} /> : null}
      {summary ? (
        <div className="border-line bg-surface-2 flex flex-col gap-3 rounded-xl border p-4 text-sm">
          <p className="text-fg font-semibold">Backup preview</p>
          <ul className="text-muted list-disc pl-5 text-xs">
            <li>Exported {new Date(summary.exportedAt).toLocaleString()}</li>
            <li>{plural(summary.meds, "medication")}</li>
            <li>
              {plural(summary.doseRecords, "dose record")},{" "}
              {plural(summary.prnDoses, "as-needed dose")}
            </li>
            <li>
              Health profile: {summary.hasProfile ? "included" : "empty"} · Wallet details:{" "}
              {summary.hasWallet ? "included" : "empty"}
            </li>
          </ul>
          <Segmented<ImportMode>
            label="Import mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "merge", label: "Merge" },
              { value: "replace", label: "Replace" },
            ]}
          />
          <p className="text-muted text-xs">
            {mode === "merge"
              ? "Keeps everything here and adds medications and history that are new. Your profile and wallet details are only filled in if they are empty."
              : "Replaces everything here with the backup, including preferences."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon="check" loading={busy} onClick={() => void onImport()}>
              {mode === "merge" ? "Merge backup" : "Replace with backup"}
            </Button>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      <div className="mt-2">
        <Button
          variant="danger"
          icon="trash"
          loading={busy && !pending}
          onClick={() => void onDeleteAll()}
        >
          Delete all my data
        </Button>
      </div>
    </section>
  );
}
