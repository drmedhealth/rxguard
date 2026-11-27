/**
 * Demo mode: a realistic sample list and pre-computed results so the whole app
 * can be explored without an API key. Quotes are taken from current FDA labels
 * (openFDA) and are marked verified accordingly.
 */
import {
  type InteractionReport,
  type Medication,
  NO_PRN_LIMITS,
  type Profile,
} from "@/domain/schemas";
import { reportInputKey } from "@/features/interactions/lib/analyze";
import { pairKey } from "@/features/interactions/lib/pairs";

export const DEMO_ADDED_AT = "2026-01-01T08:00:00.000Z";

export const DEMO_MEDS: Medication[] = [
  {
    id: "demo_warfarin",
    name: "Warfarin",
    rxcui: "11289",
    ingredients: ["warfarin"],
    strength: "5 mg",
    dose: "1 tablet",
    frequency: "once-daily",
    times: ["18:00"],
    instructions: "Same time each evening. Keep vitamin K intake consistent.",
    source: "demo",
    addedAt: DEMO_ADDED_AT,
    prn: NO_PRN_LIMITS,
    supply: null,
  },
  {
    id: "demo_aspirin",
    name: "Aspirin",
    rxcui: "1191",
    ingredients: ["aspirin"],
    strength: "81 mg",
    dose: "1 tablet",
    frequency: "once-daily",
    times: ["08:00"],
    instructions: "Take with food.",
    source: "demo",
    addedAt: DEMO_ADDED_AT,
    prn: NO_PRN_LIMITS,
    supply: null,
  },
  {
    id: "demo_omeprazole",
    name: "Omeprazole",
    rxcui: "7646",
    ingredients: ["omeprazole"],
    strength: "20 mg",
    dose: "1 capsule",
    frequency: "once-daily",
    times: ["07:30"],
    instructions: "30 minutes before breakfast.",
    source: "demo",
    addedAt: DEMO_ADDED_AT,
    prn: NO_PRN_LIMITS,
    supply: null,
  },
  {
    id: "demo_atorvastatin",
    name: "Atorvastatin",
    rxcui: "83367",
    ingredients: ["atorvastatin"],
    strength: "40 mg",
    dose: "1 tablet",
    frequency: "bedtime",
    times: ["22:00"],
    instructions: "",
    source: "demo",
    addedAt: DEMO_ADDED_AT,
    prn: NO_PRN_LIMITS,
    supply: null,
  },
];

export const DEMO_PROFILE: Profile = {
  age: 72,
  sex: "not-specified",
  weightKg: null,
  pregnancy: "not-applicable",
  kidney: "mild",
  liver: "normal",
  allergies: ["penicillin"],
  conditions: ["atrial fibrillation", "high cholesterol"],
};

/** Fingerprint of the untouched demo list and profile. */
export function demoInputKey(): string {
  return reportInputKey(DEMO_MEDS, DEMO_PROFILE);
}

const [W, A, O, S] = [
  "demo_warfarin",
  "demo_aspirin",
  "demo_omeprazole",
  "demo_atorvastatin",
] as const;

export const DEMO_REPORT: InteractionReport = {
  generatedAt: DEMO_ADDED_AT,
  provider: "demo",
  model: "pre-computed sample",
  isDemo: true,
  medIds: [W, A, O, S],
  pairsChecked: 6,
  labelErrors: [],
  labelGaps: [],
  unresolvedFindings: 0,
  // Filled in when the demo is loaded (see sandbox.ts), from the demo list and profile.
  inputKey: "",
  summary:
    "The main concern is bleeding: warfarin with daily aspirin substantially raises bleeding risk and needs a clinician's explicit plan and INR monitoring. Omeprazole and atorvastatin each have smaller, monitorable effects on warfarin. None of these combinations is unusual, but all should be known to your prescriber and pharmacist.",
  findings: [
    {
      medAId: W,
      medBId: A,
      pairKey: pairKey(W, A),
      severity: "major",
      title: "Additive bleeding risk",
      mechanism:
        "Warfarin reduces clotting-factor production while aspirin blocks platelet function. Together they impair two separate parts of clotting, so bleeding (including stomach and brain bleeds) becomes more likely.",
      management:
        "Only combine if your prescriber intends it (for example after a stent or valve). Ask whether low-dose aspirin is still needed, how often INR should be checked, and report black stools, unusual bruising, blood in urine or severe headache immediately.",
      confidence: "high",
      evidence: [
        {
          medId: W,
          section: "boxed_warning",
          quote: "Warfarin sodium can cause major or fatal bleeding",
          verified: true,
        },
        {
          medId: W,
          section: "drug_interactions",
          quote: "Concomitant use of drugs that increase bleeding risk",
          verified: true,
        },
        {
          medId: A,
          section: "ask_doctor_or_pharmacist",
          quote: "taking a prescription drug for anticoagulation (thinning the blood)",
          verified: true,
        },
      ],
    },
    {
      medAId: W,
      medBId: O,
      pairKey: pairKey(W, O),
      severity: "moderate",
      title: "Omeprazole may raise warfarin levels",
      mechanism:
        "Omeprazole inhibits CYP2C19, one of the enzymes that clears warfarin. Warfarin exposure and INR can rise, especially when omeprazole is started, stopped or its dose changes.",
      management:
        "Ask for an INR check after starting, stopping or changing omeprazole. Do not stop either medicine on your own.",
      confidence: "medium",
      evidence: [
        {
          medId: O,
          section: "drug_interactions",
          quote: "Monitor INR and prothrombin time",
          verified: true,
        },
        {
          medId: W,
          section: "drug_interactions",
          quote:
            "More frequent INR monitoring should be performed when starting or stopping other drugs",
          verified: true,
        },
      ],
    },
    {
      medAId: W,
      medBId: S,
      pairKey: pairKey(W, S),
      severity: "minor",
      title: "Small change in INR with atorvastatin",
      mechanism:
        "Atorvastatin is not a strong inhibitor of warfarin metabolism, but statins have occasionally been associated with small INR changes when they are started or the dose is changed.",
      management:
        "Usually fine together. Mention the statin to whoever manages your INR so they can check it after dose changes.",
      confidence: "medium",
      evidence: [
        {
          medId: W,
          section: "drug_interactions",
          quote: "Consult the labeling of all concurrently used drugs",
          verified: true,
        },
        { medId: S, section: "general_knowledge", quote: "", verified: false },
      ],
    },
    {
      medAId: A,
      medBId: O,
      pairKey: pairKey(A, O),
      severity: "minor",
      title: "Omeprazole is often used to protect the stomach on aspirin",
      mechanism:
        "This is usually a helpful combination: a proton pump inhibitor lowers the risk of aspirin-related stomach ulcers and bleeding.",
      management:
        "No action needed beyond your usual directions. Report heartburn or black stools.",
      confidence: "medium",
      evidence: [{ medId: A, section: "general_knowledge", quote: "", verified: false }],
    },
  ],
  lifestyle: [
    {
      medId: W,
      kind: "food",
      agent: "Vitamin K foods (leafy greens)",
      severity: "moderate",
      note: "Large changes in how much kale, spinach or other leafy greens you eat can change your INR. Keep intake steady rather than avoiding them.",
      section: "boxed_warning",
    },
    {
      medId: W,
      kind: "alcohol",
      agent: "Alcohol",
      severity: "moderate",
      note: "Heavy or binge drinking can raise INR and bleeding risk. Ask what amount, if any, is safe for you.",
      section: "general_knowledge",
    },
    {
      medId: W,
      kind: "supplement",
      agent: "St John's wort, ginkgo, fish oil",
      severity: "major",
      note: "Many botanical products change warfarin's effect or add to bleeding risk. Check every supplement with your pharmacist first.",
      section: "drug_interactions",
    },
    {
      medId: A,
      kind: "alcohol",
      agent: "Alcohol",
      severity: "moderate",
      note: "Three or more drinks a day with aspirin increases the chance of stomach bleeding.",
      section: "warnings",
    },
    {
      medId: S,
      kind: "food",
      agent: "Grapefruit juice",
      severity: "moderate",
      note: "Large amounts of grapefruit juice (over about 1.2 litres a day) raise atorvastatin levels and the risk of muscle problems.",
      section: "drug_interactions",
    },
  ],
  conditionAlerts: [
    {
      medId: W,
      factor: "age",
      severity: "moderate",
      note: "People over 65 are more sensitive to warfarin and may need lower doses and closer INR checks.",
      section: "use_in_specific_populations",
    },
    {
      medId: A,
      factor: "age",
      severity: "moderate",
      note: "At 72, bleeding risk from daily aspirin is higher. Ask whether aspirin is still recommended for you alongside warfarin.",
      section: "general_knowledge",
    },
    {
      medId: S,
      factor: "kidney",
      severity: "minor",
      note: "Mild kidney impairment does not usually require an atorvastatin dose change, but report unexplained muscle pain or weakness.",
      section: "warnings_and_cautions",
    },
  ],
  sources: [
    {
      medId: W,
      title: "warfarin sodium",
      setId: null,
      effectiveTime: null,
      sections: [
        "boxed_warning",
        "contraindications",
        "drug_interactions",
        "warnings_and_cautions",
      ],
    },
    {
      medId: A,
      title: "aspirin",
      setId: null,
      effectiveTime: null,
      sections: ["warnings", "do_not_use", "ask_doctor_or_pharmacist"],
    },
    {
      medId: O,
      title: "omeprazole",
      setId: null,
      effectiveTime: null,
      sections: ["contraindications", "drug_interactions", "warnings_and_cautions"],
    },
    {
      medId: S,
      title: "atorvastatin calcium",
      setId: null,
      effectiveTime: null,
      sections: ["contraindications", "drug_interactions", "warnings_and_cautions"],
    },
  ],
};

export const DEMO_TIPS = `### Warfarin
- **Generic available** and usually inexpensive; brand names include Coumadin and Jantoven.
- Ask whether staying on the same manufacturer's tablets is possible, which helps keep INR stable.
- Question for your pharmacist: "Can I get a 90-day supply at a lower price?"
### Aspirin (81 mg)
- Sold over the counter as a generic; store brands are typically the cheapest option.
- Question for your pharmacist: "Is a store-brand low-dose aspirin equivalent to what I use?"
### Omeprazole
- **Generic available** on prescription and over the counter; compare both prices.
- Ask your prescriber whether you still need it long term and at what dose.
- Question for your pharmacist: "Is the over-the-counter version cheaper than my copay?"
### Atorvastatin
- **Generic available**; many pharmacy discount programs list it at low cost.
- 90-day supplies and mail-order pharmacies often lower the per-month price.
- Question for your pharmacist: "Is there a discount program price lower than my insurance price?"
Prices and coverage vary by country, pharmacy and insurance plan.`;
