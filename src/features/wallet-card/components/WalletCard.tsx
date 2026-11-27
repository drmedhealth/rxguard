"use client";

import { DISCLAIMER_TEXT } from "@/components/layout/Disclaimer";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, EmptyState, SkeletonList } from "@/components/ui/Feedback";
import { Field, Input } from "@/components/ui/Field";
import type { WalletInfo } from "@/domain/schemas";
import { useCurrentReport } from "@/features/interactions/lib/useCurrentReport";
import { SEVERITY_LABEL } from "@/features/interactions/lib/severity";
import { ORGAN_SHORT_LABEL, PREGNANCY_LABEL, SEX_LABEL } from "@/features/profile/lib/labels";
import { FREQUENCY_LABEL } from "@/features/schedule/lib/schedule";
import { formatWeight, weightUnit } from "@/lib/units";
import { formatClock } from "@/lib/utils";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { useWalletStore } from "@/stores/walletStore";
import { useState } from "react";

const DETAIL_FIELDS: Array<{ key: keyof WalletInfo; label: string; placeholder: string }> = [
  { key: "name", label: "Name", placeholder: "Your name" },
  {
    key: "emergencyContact",
    label: "Emergency contact",
    placeholder: "Name and phone number",
  },
  { key: "prescriber", label: "Prescriber", placeholder: "Doctor and phone number" },
  { key: "pharmacy", label: "Pharmacy", placeholder: "Pharmacy and phone number" },
];

/**
 * Printable medication list for doctor visits. Printing hides everything
 * except #wallet-card (see globals.css), and "Save as PDF" in the print
 * dialog produces a PDF without any extra library.
 */
export function WalletCard() {
  const hydrated = useUIStore((s) => s.hydrated);
  const meds = useMedsStore((s) => s.meds);
  const updatedAt = useMedsStore((s) => s.updatedAt);
  const profile = useProfileStore((s) => s.profile);
  const units = useSettingsStore((s) => s.units);
  const info = useWalletStore((s) => s.info);
  const setInfo = useWalletStore((s) => s.setInfo);
  const [editing, setEditing] = useState(false);
  // Only findings from a current (not stale) check are printed.
  const { report, stale, findings, duplicates } = useCurrentReport();
  const medName = (id: string) => meds.find((m) => m.id === id)?.name ?? "";
  const toDiscuss = findings.filter((f) => f.severity !== "minor");
  const details = DETAIL_FIELDS.filter((f) => info[f.key].trim());

  if (!hydrated) return <SkeletonList rows={3} label="Loading wallet card" />;

  return (
    <Card className="p-5 print:border-0 print:shadow-none">
      <CardHeader
        as="h3"
        title="Wallet card"
        description="A one-page list to bring to appointments or keep in your wallet."
        actions={
          meds.length ? (
            <>
              <Button
                size="sm"
                icon="edit"
                aria-expanded={editing}
                onClick={() => setEditing((v) => !v)}
              >
                {editing ? "Done" : "Card details"}
              </Button>
              <Button variant="primary" size="sm" icon="printer" onClick={() => window.print()}>
                Print / Save as PDF
              </Button>
            </>
          ) : null
        }
      />
      {editing ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 print:hidden">
          {DETAIL_FIELDS.map((field) => (
            <Field key={field.key} label={field.label} hint="Optional · printed only">
              {(p) => (
                <Input
                  {...p}
                  value={info[field.key]}
                  maxLength={field.key === "name" ? 120 : 200}
                  placeholder={field.placeholder}
                  onChange={(e) => setInfo({ [field.key]: e.target.value })}
                />
              )}
            </Field>
          ))}
          <p className="text-muted text-xs sm:col-span-2">
            These details stay in this browser and are only printed on the card. They are never sent
            to an AI model.
          </p>
        </div>
      ) : null}
      {report && stale && meds.length > 0 ? (
        <div className="mt-4 print:hidden">
          <Alert tone="warning" title="Interaction check is out of date">
            Your list changed since the last check, so its findings are left off the card. Re-run
            the check before printing to include them.
          </Alert>
        </div>
      ) : null}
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
            <p className="text-lg font-bold">
              {info.name.trim() ? `${info.name.trim()}: medications` : "My medications"}
            </p>
            <p className="text-xs text-black/70">
              {updatedAt
                ? `List updated ${new Date(updatedAt).toLocaleDateString()}`
                : "List date unknown"}{" "}
              · RxGuard
            </p>
          </div>
          {details.length ? (
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
              {details.map((field) => (
                <div key={field.key}>
                  <dt className="font-semibold">{field.label}</dt>
                  <dd>{info[field.key]}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
            <div>
              <dt className="font-semibold">Age</dt>
              <dd>{profile.age ?? "Not given"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Sex / weight</dt>
              <dd>
                {profile.sex === "not-specified" ? "Not given" : SEX_LABEL[profile.sex]} /{" "}
                {profile.weightKg === null
                  ? "Not given"
                  : formatWeight(profile.weightKg, weightUnit(units))}
              </dd>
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
              <dt className="font-semibold">Kidney function</dt>
              <dd>{ORGAN_SHORT_LABEL[profile.kidney]}</dd>
            </div>
            <div>
              <dt className="font-semibold">Liver function</dt>
              <dd>{ORGAN_SHORT_LABEL[profile.liver]}</dd>
            </div>
            {profile.pregnancy !== "not-applicable" ? (
              <div>
                <dt className="font-semibold">Pregnancy</dt>
                <dd>{PREGNANCY_LABEL[profile.pregnancy]}</dd>
              </div>
            ) : null}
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
          {duplicates.length || toDiscuss.length ? (
            <div className="mt-4">
              <p className="text-xs font-semibold">To discuss with your pharmacist or doctor</p>
              <ul className="mt-1 list-disc pl-5 text-xs">
                {duplicates.map((d) => (
                  <li key={d.key}>
                    {SEVERITY_LABEL[d.severity]}: {d.title}
                  </li>
                ))}
                {toDiscuss.map((f) => (
                  <li key={f.pairKey}>
                    {SEVERITY_LABEL[f.severity]} interaction: {medName(f.medAId)} +{" "}
                    {medName(f.medBId)}: {f.title}
                  </li>
                ))}
              </ul>
              {report && !stale ? (
                <p className="mt-1 text-[0.7rem] text-black/70">
                  Interaction check run {new Date(report.generatedAt).toLocaleDateString()}.
                </p>
              ) : null}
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
