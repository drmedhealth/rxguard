"use client";

import { DISCLAIMER_TEXT } from "@/components/layout/Disclaimer";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, SkeletonList } from "@/components/ui/Feedback";
import { SEVERITY_LABEL } from "@/features/interactions/lib/severity";
import { FREQUENCY_LABEL } from "@/features/schedule/lib/schedule";
import { formatClock } from "@/lib/utils";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";

/**
 * Printable medication list for doctor visits. Printing hides everything
 * except #wallet-card (see globals.css), and "Save as PDF" in the print
 * dialog produces a PDF without any extra library.
 */
export function WalletCard() {
  const hydrated = useUIStore((s) => s.hydrated);
  const meds = useMedsStore((s) => s.meds);
  const profile = useProfileStore((s) => s.profile);
  const report = useAnalysisStore((s) => s.report);
  const medName = (id: string) => meds.find((m) => m.id === id)?.name ?? "";
  const majors = (report?.findings ?? []).filter(
    (f) => f.severity !== "minor" && medName(f.medAId) && medName(f.medBId),
  );

  if (!hydrated) return <SkeletonList rows={3} label="Loading wallet card" />;

  return (
    <Card className="p-5 print:border-0 print:shadow-none">
      <CardHeader
        as="h3"
        title="Wallet card"
        description="A one-page list to bring to appointments or keep in your wallet."
        actions={
          meds.length ? (
            <Button variant="primary" size="sm" icon="printer" onClick={() => window.print()}>
              Print / Save as PDF
            </Button>
          ) : null
        }
      />
      {meds.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon="card"
            title="Nothing to print yet"
            action={
              <Button icon="plus" onClick={() => navigateToTab("meds")}>
                Add medications
              </Button>
            }
          />
        </div>
      ) : (
        <div
          id="wallet-card"
          className="border-line-strong mt-5 rounded-2xl border bg-white p-5 text-black print:rounded-none print:border-black"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/20 pb-3">
            <p className="text-lg font-bold">My medications</p>
            <p className="text-xs text-black/70">
              Updated {new Date().toLocaleDateString()} · RxGuard
            </p>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
            <div>
              <dt className="font-semibold">Age</dt>
              <dd>{profile.age ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Allergies</dt>
              <dd>{profile.allergies.join(", ") || "None listed"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Conditions</dt>
              <dd>{profile.conditions.join(", ") || "None listed"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Kidney / liver</dt>
              <dd>
                {profile.kidney} / {profile.liver}
              </dd>
            </div>
          </dl>
          <table className="mt-4 w-full border-collapse text-left text-sm">
            <caption className="sr-only">Medication list</caption>
            <thead>
              <tr className="border-b border-black/30 text-xs">
                <th scope="col" className="py-1.5 pr-2 font-semibold">
                  Medication
                </th>
                <th scope="col" className="py-1.5 pr-2 font-semibold">
                  Strength
                </th>
                <th scope="col" className="py-1.5 pr-2 font-semibold">
                  Dose
                </th>
                <th scope="col" className="py-1.5 font-semibold">
                  When
                </th>
              </tr>
            </thead>
            <tbody>
              {meds.map((m) => (
                <tr key={m.id} className="border-b border-black/10 align-top">
                  <td className="py-1.5 pr-2 font-medium">
                    {m.name}
                    {m.instructions ? (
                      <span className="block text-xs text-black/70">{m.instructions}</span>
                    ) : null}
                  </td>
                  <td className="py-1.5 pr-2">{m.strength || "—"}</td>
                  <td className="py-1.5 pr-2">{m.dose || "—"}</td>
                  <td className="py-1.5">
                    {FREQUENCY_LABEL[m.frequency]}
                    {m.frequency !== "as-needed" && m.times.length ? (
                      <span className="block text-xs text-black/70">
                        {m.times.map((t) => formatClock(t)).join(", ")}
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {majors.length ? (
            <div className="mt-4">
              <p className="text-xs font-semibold">Interactions to discuss</p>
              <ul className="mt-1 list-disc pl-5 text-xs">
                {majors.map((f) => (
                  <li key={f.pairKey}>
                    {SEVERITY_LABEL[f.severity]}: {medName(f.medAId)} + {medName(f.medBId)}:{" "}
                    {f.title}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-4 border-t border-black/20 pt-2 text-[0.7rem] text-black/70">
            {DISCLAIMER_TEXT}
          </p>
        </div>
      )}
    </Card>
  );
}
