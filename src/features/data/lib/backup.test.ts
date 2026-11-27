import { EMPTY_PROFILE, EMPTY_WALLET_INFO } from "@/domain/schemas";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import {
  BACKUP_VERSION,
  type BackupData,
  buildBackup,
  mergeBackupData,
  parseBackup,
  summarizeBackup,
} from "./backup";

const data = (overrides: Partial<BackupData> = {}): BackupData => ({
  meds: [makeMed({ id: "a", name: "A" })],
  medsUpdatedAt: "2026-11-01T00:00:00.000Z",
  profile: EMPTY_PROFILE,
  wallet: EMPTY_WALLET_INFO,
  adherence: [],
  prnLog: [],
  settings: { provider: "openai" },
  ...overrides,
});

describe("backup format", () => {
  it("round-trips and never contains API keys", () => {
    const text = JSON.stringify(buildBackup(data(), "2026-11-27T00:00:00.000Z"));
    expect(text).not.toMatch(/apiKey|rxguard\.keys/i);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.version).toBe(BACKUP_VERSION);
      expect(parsed.backup.data.meds[0]?.name).toBe("A");
    }
  });

  it("fills sections missing from older or minimal files with defaults", () => {
    const minimal = {
      app: "rxguard",
      version: 1,
      exportedAt: "2026-11-27",
      data: { meds: [{ ...makeMed(), prn: undefined, supply: undefined }] },
    };
    const parsed = parseBackup(JSON.stringify(minimal));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.profile).toEqual(EMPTY_PROFILE);
      expect(parsed.backup.data.meds[0]?.prn).toEqual({ minIntervalHours: null, maxPerDay: null });
    }
  });

  it("rejects invalid, foreign, damaged and newer files with a clear message", () => {
    expect(parseBackup("{nope")).toEqual({ ok: false, error: "This file is not valid JSON." });
    expect(parseBackup(JSON.stringify({ app: "other" }))).toMatchObject({ ok: false });
    const damaged = parseBackup(
      JSON.stringify({ app: "rxguard", version: 1, exportedAt: "x", data: { meds: [{}] } }),
    );
    expect(damaged).toMatchObject({ ok: false });
    if (!damaged.ok) expect(damaged.error).toMatch(/damaged/);
    const newer = parseBackup(JSON.stringify({ app: "rxguard", version: 99 }));
    if (!newer.ok) expect(newer.error).toMatch(/newer version/);
  });

  it("keeps weight in metric with the units preference", () => {
    const weightKg = 176 * 0.45359237;
    const text = JSON.stringify(
      buildBackup(
        data({
          profile: { ...EMPTY_PROFILE, weightKg },
          settings: { provider: "openai", units: "imperial" },
        }),
      ),
    );
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.profile.weightKg).toBe(weightKg);
      expect(parsed.backup.data.settings.units).toBe("imperial");
    }
  });

  it("imports older backups that have no units preference or weight", () => {
    const old = {
      app: "rxguard",
      version: 1,
      exportedAt: "2026-11-01",
      data: {
        meds: [makeMed()],
        profile: {
          age: 60,
          pregnancy: "not-applicable",
          kidney: "unknown",
          liver: "unknown",
          allergies: [],
          conditions: [],
        },
        settings: { provider: "anthropic", effort: "high" },
      },
    };
    const parsed = parseBackup(JSON.stringify(old));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.settings.units).toBeUndefined();
      expect(parsed.backup.data.profile).toMatchObject({ age: 60, weightKg: null });
    }
    const bad = { ...old, data: { ...old.data, settings: { units: "stone" } } };
    expect(parseBackup(JSON.stringify(bad))).toMatchObject({ ok: false });
  });

  it("summarizes a backup for the preview", () => {
    const summary = summarizeBackup(buildBackup(data({ profile: { ...EMPTY_PROFILE, age: 50 } })));
    expect(summary).toMatchObject({ meds: 1, hasProfile: true, hasWallet: false });
  });
});

describe("mergeBackupData", () => {
  it("replace takes the backup as-is", () => {
    const incoming = data({ meds: [makeMed({ id: "b" })] });
    expect(mergeBackupData(data(), incoming, "replace")).toBe(incoming);
  });

  it("merge keeps current data and adds new items by id", () => {
    const current = data({ profile: { ...EMPTY_PROFILE, age: 40 } });
    const incoming = data({
      meds: [makeMed({ id: "a", name: "A changed" }), makeMed({ id: "b", name: "B" })],
      profile: { ...EMPTY_PROFILE, age: 70 },
      wallet: { ...EMPTY_WALLET_INFO, name: "Sam" },
    });
    const merged = mergeBackupData(current, incoming, "merge");
    expect(merged.meds.map((m) => m.name)).toEqual(["A", "B"]);
    expect(merged.profile.age).toBe(40);
    expect(merged.wallet.name).toBe("Sam");
    expect(merged.settings).toEqual(current.settings);
  });
});
