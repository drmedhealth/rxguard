import { Badge, SeverityBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { ConditionAlert, LifestyleNote, Medication } from "@/domain/schemas";
import { SECTION_LABEL } from "../lib/sections";

const KIND_ICON: Record<LifestyleNote["kind"], IconName> = {
  food: "food",
  alcohol: "alert",
  supplement: "pill",
};
const KIND_LABEL: Record<LifestyleNote["kind"], string> = {
  food: "Food",
  alcohol: "Alcohol",
  supplement: "Supplement",
};
const FACTOR_LABEL: Record<ConditionAlert["factor"], string> = {
  age: "Age",
  pregnancy: "Pregnancy",
  kidney: "Kidney",
  liver: "Liver",
  allergy: "Allergy",
  sex: "Sex",
  weight: "Weight",
  condition: "Condition",
};

interface Props {
  lifestyle: LifestyleNote[];
  alerts: ConditionAlert[];
  medsById: Map<string, Medication>;
  hasProfile: boolean;
}

export function ContextNotes({ lifestyle, alerts, medsById, hasProfile }: Props) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <CardHeader
          as="h3"
          title="Food, alcohol & supplements"
          description="Everyday things that change how these medicines work."
        />
        <ul className="mt-4 flex flex-col gap-3">
          {lifestyle.length === 0 ? (
            <li className="text-muted text-sm">
              No notable food, alcohol or supplement interactions were reported.
            </li>
          ) : (
            lifestyle.map((note, i) => (
              <li key={i} className="border-line bg-surface-solid flex gap-3 rounded-xl border p-3">
                <Icon name={KIND_ICON[note.kind]} className="text-muted mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-fg font-semibold">{note.agent}</span>
                    <span className="text-muted">with {medsById.get(note.medId)?.name}</span>
                    <SeverityBadge severity={note.severity} />
                  </div>
                  <p className="text-muted mt-1">{note.note}</p>
                  <p className="text-muted mt-1 text-xs">
                    {KIND_LABEL[note.kind]} · {SECTION_LABEL[note.section]}
                  </p>
                </div>
              </li>
            ))
          )}
        </ul>
      </Card>
      <Card className="p-5">
        <CardHeader
          as="h3"
          title="Condition-aware alerts"
          description="Based on the age, sex, weight, pregnancy, kidney, liver and allergy details in your profile."
        />
        <div className="mt-4">
          {!hasProfile ? (
            <EmptyState
              icon="user"
              title="Add your profile for personal alerts"
              description="Fill in the Profile tab, then re-run the check."
            />
          ) : alerts.length === 0 ? (
            <p className="text-muted text-sm">
              No profile-specific cautions were found for this list.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {alerts.map((alert, i) => (
                <li key={i} className="border-line bg-surface-solid rounded-xl border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{FACTOR_LABEL[alert.factor]}</Badge>
                    <span className="text-fg font-semibold">{medsById.get(alert.medId)?.name}</span>
                    <SeverityBadge severity={alert.severity} />
                  </div>
                  <p className="text-muted mt-1">{alert.note}</p>
                  <p className="text-muted mt-1 text-xs">{SECTION_LABEL[alert.section]}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
