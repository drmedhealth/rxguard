import type { OrganFunction, PregnancyStatus, Sex } from "@/domain/schemas";

/** Human-readable labels for profile enums (forms and the wallet card). */
export const ORGAN_LABEL: Record<OrganFunction, string> = {
  unknown: "Not sure / prefer not to say",
  normal: "Normal",
  mild: "Mildly reduced",
  moderate: "Moderately reduced",
  severe: "Severely reduced / dialysis",
};

/** Shorter organ labels for compact printouts. */
export const ORGAN_SHORT_LABEL: Record<OrganFunction, string> = {
  unknown: "Not known",
  normal: "Normal",
  mild: "Mildly reduced",
  moderate: "Moderately reduced",
  severe: "Severely reduced",
};

export const PREGNANCY_LABEL: Record<PregnancyStatus, string> = {
  "not-applicable": "Not applicable",
  pregnant: "Pregnant",
  breastfeeding: "Breastfeeding",
  trying: "Trying to conceive",
};

export const SEX_LABEL: Record<Sex, string> = {
  "not-specified": "Prefer not to say",
  female: "Female",
  male: "Male",
  intersex: "Intersex",
};
