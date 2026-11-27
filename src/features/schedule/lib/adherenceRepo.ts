import { type AdherenceRecord, AdherenceRecordSchema, type DoseStatus } from "@/domain/schemas";
import { idbClear, idbDelete, idbGetAll, idbSet } from "@/lib/storage/idb";
import { doseId } from "./schedule";

/** IndexedDB-backed adherence history. Invalid rows are ignored, not thrown. */
export async function loadAdherence(): Promise<AdherenceRecord[]> {
  const rows = await idbGetAll<unknown>("adherence");
  return rows.flatMap((row) => {
    const parsed = AdherenceRecordSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export function buildRecord(
  date: string,
  medId: string,
  time: string,
  status: DoseStatus,
  recordedAt = new Date().toISOString(),
): AdherenceRecord {
  return { id: doseId(date, medId, time), date, medId, time, status, recordedAt };
}

export async function putRecord(record: AdherenceRecord): Promise<void> {
  await idbSet("adherence", record.id, record);
}

export async function recordDose(
  date: string,
  medId: string,
  time: string,
  status: DoseStatus,
): Promise<AdherenceRecord> {
  const record = buildRecord(date, medId, time, status);
  await putRecord(record);
  return record;
}

export function clearDose(id: string): Promise<void> {
  return idbDelete("adherence", id);
}

export function clearAdherence(): Promise<void> {
  return idbClear("adherence");
}
