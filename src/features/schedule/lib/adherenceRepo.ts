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

export async function recordDose(
  date: string,
  medId: string,
  time: string,
  status: DoseStatus,
): Promise<AdherenceRecord> {
  const record: AdherenceRecord = {
    id: doseId(date, medId, time),
    date,
    medId,
    time,
    status,
    recordedAt: new Date().toISOString(),
  };
  await idbSet("adherence", record.id, record);
  return record;
}

export function clearDose(id: string): Promise<void> {
  return idbDelete("adherence", id);
}

export function clearAdherence(): Promise<void> {
  return idbClear("adherence");
}
