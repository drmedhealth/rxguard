import { type LabelScan, LabelScanSchema } from "@/domain/schemas";
import type { ChatMessage, ImageInput, LLMProvider } from "@/lib/ai";

export function labelScanMessages(): ChatMessage[] {
  return [
    {
      role: "system",
      content:
        "You read photos of prescription bottles, pharmacy labels and medicine boxes and transcribe the medication details exactly as printed. If the image is not a medication label, set isMedicationLabel to false and leave the other fields empty. Never guess a strength that is not visible.",
    },
    {
      role: "user",
      content: `Extract from this label:
- drugName: generic or brand name as printed (no strength)
- strength: e.g. "5 mg"
- dose: amount per dose, e.g. "1 tablet"
- frequency: one of once-daily, twice-daily, three-times-daily, four-times-daily, bedtime, as-needed, custom
- times: suggested 24h HH:MM dose times only if the label states them, else an empty list
- instructions: other directions (take with food, avoid alcohol, ...)
- confidence: how legible and certain the reading is`,
    },
  ];
}

export const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function isSupportedImageType(type: string): type is ImageInput["mediaType"] {
  return (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(type);
}

export function scanLabel(
  provider: LLMProvider,
  image: ImageInput,
  signal?: AbortSignal,
): Promise<LabelScan> {
  return provider.generateJSON(LabelScanSchema, labelScanMessages(), [image], {
    signal,
    schemaName: "label_scan",
    maxTokens: 4000,
  });
}
