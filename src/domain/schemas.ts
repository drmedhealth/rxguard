/**
 * Single source of truth for RxGuard's domain model.
 *
 * Every persisted entity and every structured LLM response is described here as a
 * zod schema; TypeScript types are inferred from the schemas so runtime validation
 * and static types can never drift apart.
 *
 * LLM output schemas deliberately avoid optional properties and numeric/string
 * constraints: every field is required (nullable where needed) so the same JSON
 * Schema is accepted by Anthropic structured outputs, OpenAI strict mode, Gemini
 * and Ollama alike.
 */
import { z } from "zod";

/* -------------------------------------------------------------------------- */
/* Shared enums                                                               */
/* -------------------------------------------------------------------------- */

export const SEVERITIES = ["major", "moderate", "minor"] as const;
export const SeveritySchema = z.enum(SEVERITIES);
export type Severity = z.infer<typeof SeveritySchema>;

export const PROVIDER_IDS = ["anthropic", "openai", "gemini", "openrouter", "ollama"] as const;
export const ProviderIdSchema = z.enum(PROVIDER_IDS);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const FREQUENCIES = [
  "once-daily",
  "twice-daily",
  "three-times-daily",
  "four-times-daily",
  "bedtime",
  "as-needed",
  "custom",
] as const;
export const FrequencySchema = z.enum(FREQUENCIES);
export type Frequency = z.infer<typeof FrequencySchema>;

/** Label sections we request from openFDA and allow the model to cite. */
export const LABEL_SECTIONS = [
  "boxed_warning",
  "contraindications",
  "drug_interactions",
  "warnings",
  "warnings_and_cautions",
  "precautions",
  "use_in_specific_populations",
  "pregnancy",
  // Over-the-counter "Drug Facts" sections
  "do_not_use",
  "ask_doctor_or_pharmacist",
] as const;
export const LabelSectionSchema = z.enum(LABEL_SECTIONS);
export type LabelSection = z.infer<typeof LabelSectionSchema>;

/** A citation target: a label section, or an explicit "not from the label" marker. */
export const CitationSectionSchema = z.enum([...LABEL_SECTIONS, "general_knowledge"]);
export type CitationSection = z.infer<typeof CitationSectionSchema>;

export const ConfidenceSchema = z.enum(["high", "medium", "low"]);
export type Confidence = z.infer<typeof ConfidenceSchema>;

/* -------------------------------------------------------------------------- */
/* Medications                                                                */
/* -------------------------------------------------------------------------- */

/** 24h "HH:MM" clock time. */
export const ClockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

/** Limits for as-needed (PRN) medicines, used for "took a dose" warnings. */
export const PrnLimitsSchema = z.object({
  /** Minimum hours between doses, e.g. 4 for "every 4 hours as needed". */
  minIntervalHours: z.number().positive().max(72).nullable(),
  /** Maximum doses in any 24 hours. */
  maxPerDay: z.number().int().positive().max(48).nullable(),
});
export type PrnLimits = z.infer<typeof PrnLimitsSchema>;
export const NO_PRN_LIMITS: PrnLimits = { minIntervalHours: null, maxPerDay: null };

/** Refill tracking: units on hand when last counted. */
export const SupplySchema = z.object({
  /** Units (tablets, capsules, ml...) on hand at `countedAt`. */
  onHand: z.number().min(0).max(100_000),
  countedAt: z.string(),
  /** Warn when the estimated supply drops to this many days or fewer. */
  lowDays: z.number().int().min(0).max(90),
});
export type Supply = z.infer<typeof SupplySchema>;

export const MedicationSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Name is required"),
  rxcui: z.string().nullable(),
  /** Active ingredient names (RxNorm IN), used to look up labels. */
  ingredients: z.array(z.string()),
  strength: z.string(),
  dose: z.string(),
  frequency: FrequencySchema,
  times: z.array(ClockTimeSchema),
  instructions: z.string(),
  source: z.enum(["search", "scan", "manual", "demo"]),
  addedAt: z.string(),
  prn: PrnLimitsSchema.default(NO_PRN_LIMITS),
  supply: SupplySchema.nullable().default(null),
});
export type Medication = z.infer<typeof MedicationSchema>;

/* -------------------------------------------------------------------------- */
/* Profile                                                                    */
/* -------------------------------------------------------------------------- */

export const OrganFunctionSchema = z.enum(["normal", "mild", "moderate", "severe", "unknown"]);
export type OrganFunction = z.infer<typeof OrganFunctionSchema>;

export const PregnancyStatusSchema = z.enum([
  "not-applicable",
  "pregnant",
  "breastfeeding",
  "trying",
]);
export type PregnancyStatus = z.infer<typeof PregnancyStatusSchema>;

/** Display and entry units for body measurements. Values are always stored in metric. */
export const UnitSystemSchema = z.enum(["imperial", "metric"]);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

export const SexSchema = z.enum(["not-specified", "female", "male", "intersex"]);
export type Sex = z.infer<typeof SexSchema>;

export const ProfileSchema = z.object({
  age: z.number().int().min(0).max(130).nullable(),
  /** Sex assigned at birth, optional: affects dosing and some label warnings. */
  sex: SexSchema.default("not-specified"),
  /** Body weight in kilograms, optional. */
  weightKg: z.number().min(1).max(500).nullable().default(null),
  pregnancy: PregnancyStatusSchema,
  kidney: OrganFunctionSchema,
  liver: OrganFunctionSchema,
  allergies: z.array(z.string()),
  conditions: z.array(z.string()),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const EMPTY_PROFILE: Profile = {
  age: null,
  sex: "not-specified",
  weightKg: null,
  pregnancy: "not-applicable",
  kidney: "unknown",
  liver: "unknown",
  allergies: [],
  conditions: [],
};

/* -------------------------------------------------------------------------- */
/* LLM outputs: interaction analysis                                          */
/* -------------------------------------------------------------------------- */

export const EvidenceSchema = z.object({
  /** Medication id ("m1", ...) whose label the quote comes from. */
  medId: z.string(),
  section: CitationSectionSchema,
  quote: z.string(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const InteractionFindingSchema = z.object({
  medAId: z.string(),
  medBId: z.string(),
  severity: SeveritySchema,
  title: z.string(),
  mechanism: z.string(),
  management: z.string(),
  confidence: ConfidenceSchema,
  evidence: z.array(EvidenceSchema),
});
export type InteractionFinding = z.infer<typeof InteractionFindingSchema>;

export const InteractionLLMOutputSchema = z.object({
  findings: z.array(InteractionFindingSchema),
  summary: z.string(),
});
export type InteractionLLMOutput = z.infer<typeof InteractionLLMOutputSchema>;

export const LifestyleNoteSchema = z.object({
  medId: z.string(),
  kind: z.enum(["food", "alcohol", "supplement"]),
  agent: z.string(),
  severity: SeveritySchema,
  note: z.string(),
  section: CitationSectionSchema,
});
export type LifestyleNote = z.infer<typeof LifestyleNoteSchema>;

export const ConditionAlertSchema = z.object({
  medId: z.string(),
  factor: z.enum(["age", "sex", "weight", "pregnancy", "kidney", "liver", "allergy", "condition"]),
  severity: SeveritySchema,
  note: z.string(),
  section: CitationSectionSchema,
});
export type ConditionAlert = z.infer<typeof ConditionAlertSchema>;

export const ContextLLMOutputSchema = z.object({
  lifestyle: z.array(LifestyleNoteSchema),
  conditionAlerts: z.array(ConditionAlertSchema),
});
export type ContextLLMOutput = z.infer<typeof ContextLLMOutputSchema>;

/** A finding after post-processing: ids resolved, citations verified. */
export const VerifiedEvidenceSchema = EvidenceSchema.extend({ verified: z.boolean() });
export type VerifiedEvidence = z.infer<typeof VerifiedEvidenceSchema>;

export const ReportFindingSchema = InteractionFindingSchema.extend({
  pairKey: z.string(),
  evidence: z.array(VerifiedEvidenceSchema),
});
export type ReportFinding = z.infer<typeof ReportFindingSchema>;

export const LabelSourceSchema = z.object({
  medId: z.string(),
  title: z.string(),
  setId: z.string().nullable(),
  effectiveTime: z.string().nullable(),
  sections: z.array(LabelSectionSchema),
});
export type LabelSource = z.infer<typeof LabelSourceSchema>;

export const InteractionReportSchema = z.object({
  generatedAt: z.string(),
  provider: z.string(),
  model: z.string(),
  isDemo: z.boolean(),
  /** Med ids included in the analysis, so stale reports can be detected. */
  medIds: z.array(z.string()),
  pairsChecked: z.number().int(),
  findings: z.array(ReportFindingSchema),
  lifestyle: z.array(LifestyleNoteSchema),
  conditionAlerts: z.array(ConditionAlertSchema),
  sources: z.array(LabelSourceSchema),
  /** Med ids whose openFDA label lookup failed (network/HTTP error, not "no label"). */
  labelErrors: z.array(z.string()).default([]),
  /**
   * Ingredients of combination products whose own FDA label was not found, so
   * that part of the product was not label-grounded.
   */
  labelGaps: z.array(z.object({ medId: z.string(), ingredient: z.string() })).default([]),
  /** Model findings discarded because they named unknown medications or pairs. */
  unresolvedFindings: z.number().int().default(0),
  /**
   * Fingerprint of the medications (names, strengths, ingredients) and profile
   * the report was computed from. Empty for reports saved by older versions.
   */
  inputKey: z.string().default(""),
  summary: z.string(),
});
export type InteractionReport = z.infer<typeof InteractionReportSchema>;

/* -------------------------------------------------------------------------- */
/* LLM outputs: label scan                                                    */
/* -------------------------------------------------------------------------- */

export const LabelScanSchema = z.object({
  isMedicationLabel: z.boolean(),
  drugName: z.string(),
  strength: z.string(),
  dose: z.string(),
  frequency: FrequencySchema,
  times: z.array(z.string()),
  instructions: z.string(),
  confidence: ConfidenceSchema,
});
export type LabelScan = z.infer<typeof LabelScanSchema>;

/** Minimal schema used by "Test connection". */
export const ConnectionProbeSchema = z.object({ ok: z.boolean() });

/* -------------------------------------------------------------------------- */
/* Adherence                                                                  */
/* -------------------------------------------------------------------------- */

export const DoseStatusSchema = z.enum(["taken", "skipped"]);
export type DoseStatus = z.infer<typeof DoseStatusSchema>;

export const AdherenceRecordSchema = z.object({
  /** `${date}|${medId}|${time}` */
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  medId: z.string(),
  time: ClockTimeSchema,
  status: DoseStatusSchema,
  recordedAt: z.string(),
});
export type AdherenceRecord = z.infer<typeof AdherenceRecordSchema>;

/** One logged dose of an as-needed medicine. */
export const PrnDoseSchema = z.object({
  id: z.string().min(1),
  medId: z.string().min(1),
  takenAt: z.string(),
});
export type PrnDose = z.infer<typeof PrnDoseSchema>;

/* -------------------------------------------------------------------------- */
/* Wallet card                                                                */
/* -------------------------------------------------------------------------- */

/** Optional details printed on the wallet card only (never sent to an AI model). */
export const WalletInfoSchema = z.object({
  name: z.string().max(120).default(""),
  emergencyContact: z.string().max(200).default(""),
  prescriber: z.string().max(200).default(""),
  pharmacy: z.string().max(200).default(""),
});
export type WalletInfo = z.infer<typeof WalletInfoSchema>;
export const EMPTY_WALLET_INFO: WalletInfo = {
  name: "",
  emergencyContact: "",
  prescriber: "",
  pharmacy: "",
};

/* -------------------------------------------------------------------------- */
/* Settings                                                                   */
/* -------------------------------------------------------------------------- */

export const QualitySchema = z.enum(["auto", "high", "low", "off"]);
export type Quality = z.infer<typeof QualitySchema>;

export const EffortSchema = z.enum(["low", "medium", "high"]);
export type Effort = z.infer<typeof EffortSchema>;
