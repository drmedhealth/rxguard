import type { CitationSection } from "@/domain/schemas";

/** Human-readable names for FDA label sections. */
export const SECTION_LABEL: Record<CitationSection, string> = {
  boxed_warning: "Boxed warning",
  contraindications: "Contraindications",
  drug_interactions: "Drug interactions",
  warnings: "Warnings",
  warnings_and_cautions: "Warnings and precautions",
  precautions: "Precautions",
  use_in_specific_populations: "Use in specific populations",
  pregnancy: "Pregnancy",
  do_not_use: "Do not use (Drug Facts)",
  ask_doctor_or_pharmacist: "Ask a doctor or pharmacist (Drug Facts)",
  general_knowledge: "General pharmacology knowledge",
};

/** DailyMed page for a label set id. */
export function dailyMedUrl(setId: string): string {
  return `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(setId)}`;
}
