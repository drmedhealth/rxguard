/**
 * Versioned backup format. A backup contains everything the user entered
 * (medications, profile, wallet details, dose history, as-needed log and
 * preferences) but never API keys. Imports are validated with zod and run
 * through `migrateBackup`, so files from older versions keep working.
 */
import {
  AdherenceRecordSchema,
  EffortSchema,
  EMPTY_PROFILE,
  EMPTY_WALLET_INFO,
  type Medication,
  MedicationSchema,
  PrnDoseSchema,
  ProfileSchema,
  ProviderIdSchema,
  QualitySchema,
  UnitSystemSchema,
  WalletInfoSchema,
} from "@/domain/schemas";
import { z } from "zod";

export const BACKUP_APP = "rxguard";
/** Bump when the format changes, and add a step to `migrateBackup`. */
export const BACKUP_VERSION = 1;

export const BackupSettingsSchema = z.object({
  provider: ProviderIdSchema.optional(),
  models: z.record(z.string(), z.string()).optional(),
  ollamaBaseUrl: z.string().optional(),
  effort: EffortSchema.optional(),
  quality: QualitySchema.optional(),
  remindersEnabled: z.boolean().optional(),
  /**
   * Display units. Measurements in the backup are always metric (e.g.
   * profile.weightKg); files made before this field existed simply omit it.
   */
  units: UnitSystemSchema.optional(),
});
export type BackupSettings = z.infer<typeof BackupSettingsSchema>;

export const BackupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  data: z.object({
    meds: z.array(MedicationSchema),
    medsUpdatedAt: z.string().nullable().default(null),
    profile: ProfileSchema.default(EMPTY_PROFILE),
    wallet: WalletInfoSchema.default(EMPTY_WALLET_INFO),
    adherence: z.array(AdherenceRecordSchema).default([]),
    prnLog: z.array(PrnDoseSchema).default([]),
    settings: BackupSettingsSchema.default({}),
  }),
});
export type Backup = z.infer<typeof BackupSchema>;
export type BackupData = Backup["data"];

export type ImportMode = "merge" | "replace";

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

/**
 * Pure: upgrades an older backup object to the current version. Each future
 * format change adds one step here (v1 -> v2 -> ...).
 */
export function migrateBackup(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const record = raw as { version?: unknown };
  const version = typeof record.version === "number" ? record.version : NaN;
  if (version > BACKUP_VERSION) return raw; // newer app: rejected by validation below
  // No older versions exist yet; v1 is the first format.
  return raw;
}

/** Pure: builds the backup object. Keys are deliberately not included. */
export function buildBackup(data: BackupData, exportedAt = new Date().toISOString()): Backup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
}

/** Pure: parses, migrates and validates a backup file's text. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (typeof json !== "object" || json === null || (json as { app?: unknown }).app !== BACKUP_APP) {
    return { ok: false, error: "This is not an RxGuard backup file." };
  }
  const version = (json as { version?: unknown }).version;
  if (typeof version === "number" && version > BACKUP_VERSION) {
    return {
      ok: false,
      error: `This backup was made by a newer version of RxGuard (format ${version}). Update the app and try again.`,
    };
  }
  const parsed = BackupSchema.safeParse(migrateBackup(json));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".") || "file";
    return {
      ok: false,
      error: `The backup is damaged or incomplete (${where}: ${issue?.message}).`,
    };
  }
  return { ok: true, backup: parsed.data };
}

export interface BackupSummary {
  exportedAt: string;
  meds: number;
  doseRecords: number;
  prnDoses: number;
  hasProfile: boolean;
  hasWallet: boolean;
}

export function summarizeBackup(backup: Backup): BackupSummary {
  const { data } = backup;
  return {
    exportedAt: backup.exportedAt,
    meds: data.meds.length,
    doseRecords: data.adherence.length,
    prnDoses: data.prnLog.length,
    hasProfile: JSON.stringify(data.profile) !== JSON.stringify(EMPTY_PROFILE),
    hasWallet: Object.values(data.wallet).some((v) => v.trim() !== ""),
  };
}

function unionById<T extends { id: string }>(current: readonly T[], incoming: readonly T[]): T[] {
  const ids = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !ids.has(item.id))];
}

/**
 * Pure: the data that results from importing `incoming` into `current`.
 * "replace" takes the backup as-is. "merge" keeps everything already here and
 * adds what is new (by id); the profile and wallet details are only filled in
 * when they are empty here.
 */
export function mergeBackupData(
  current: BackupData,
  incoming: BackupData,
  mode: ImportMode,
): BackupData {
  if (mode === "replace") return incoming;
  const profileEmpty = JSON.stringify(current.profile) === JSON.stringify(EMPTY_PROFILE);
  const walletEmpty = Object.values(current.wallet).every((v) => v.trim() === "");
  const meds: Medication[] = unionById(current.meds, incoming.meds);
  return {
    meds,
    medsUpdatedAt:
      meds.length !== current.meds.length ? new Date().toISOString() : current.medsUpdatedAt,
    profile: profileEmpty ? incoming.profile : current.profile,
    wallet: walletEmpty ? incoming.wallet : current.wallet,
    adherence: unionById(current.adherence, incoming.adherence),
    prnLog: unionById(current.prnLog, incoming.prnLog),
    settings: current.settings,
  };
}

/** File name such as rxguard-backup-2026-11-27.json */
export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `rxguard-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
