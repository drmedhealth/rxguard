import { SeverityBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { Medication } from "@/domain/schemas";
import type { DuplicateFinding } from "../lib/duplicates";

const KIND_LABEL: Record<DuplicateFinding["kind"], string> = {
  "same-product": "Listed twice",
  "shared-ingredient": "Same ingredient",
  "same-class": "Same drug class",
  acetaminophen: "Daily maximum",
};

/**
 * Duplicate-therapy warnings computed on this device from the list itself.
 * They need no AI key and are never stale.
 */
export function DuplicateFindings({
  duplicates,
  medsById,
}: {
  duplicates: DuplicateFinding[];
  medsById: Map<string, Medication>;
}) {
  if (duplicates.length === 0) return null;
  return (
    <Card className="border-major/40 p-5" aria-labelledby="duplicates-title">
      <CardHeader
        as="h3"
        id="duplicates-title"
        title={
          <span className="flex items-center gap-2">
            <Icon name="alert" className="text-major" /> Possible duplicate therapy
          </span>
        }
        description="Checked on this device from your list (no AI involved). Always up to date."
      />
      <ul className="mt-4 flex flex-col gap-3">
        {duplicates.map((d) => (
          <li key={d.key} className="border-line bg-surface-solid rounded-xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={d.severity} />
              <span className="text-muted text-xs font-semibold">{KIND_LABEL[d.kind]}</span>
            </div>
            <p className="text-fg mt-2 font-semibold">{d.title}</p>
            <p className="text-muted mt-1 text-sm">{d.detail}</p>
            <p className="text-muted mt-2 text-xs">
              Involves: {d.medIds.map((id) => medsById.get(id)?.name ?? id).join(", ")}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-muted mt-3 text-xs">
        Do not stop or change any medicine on your own. Ask your pharmacist or doctor.
      </p>
    </Card>
  );
}
