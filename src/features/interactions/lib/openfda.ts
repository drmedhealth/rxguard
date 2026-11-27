/**
 * openFDA drug label client (https://open.fda.gov/apis/drug/label/).
 * Keyless (rate-limited per IP), CORS-enabled. Results are cached for 7 days.
 */
import { LABEL_SECTIONS, type LabelSection } from "@/domain/schemas";
import { fetchWithRetry, HttpError } from "@/lib/http/fetchWithRetry";
import { cached, DAY_MS } from "@/lib/storage/cache";

export const OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json";
const TTL = 7 * DAY_MS;

export interface DrugLabel {
  title: string;
  setId: string | null;
  effectiveTime: string | null;
  sections: Partial<Record<LabelSection, string>>;
}

type RawLabel = Partial<Record<LabelSection, string[]>> & {
  set_id?: string;
  effective_time?: string;
  openfda?: {
    generic_name?: string[];
    brand_name?: string[];
    product_type?: string[];
  };
};

interface LabelResponse {
  results?: RawLabel[];
}

function sectionCount(label: RawLabel): number {
  return LABEL_SECTIONS.filter((s) => label[s]?.length).length;
}

/**
 * Pure: picks the most useful label. Prefers prescription labels whose generic
 * name matches the ingredient exactly, then the one with the most sections.
 */
export function pickBestLabel(results: RawLabel[], ingredient: string): RawLabel | null {
  if (results.length === 0) return null;
  const target = ingredient.toLowerCase();
  const score = (label: RawLabel) => {
    const generic = (label.openfda?.generic_name ?? []).map((g) => g.toLowerCase());
    let s = sectionCount(label);
    if (generic.some((g) => g === target)) s += 20;
    else if (generic.some((g) => g.startsWith(target))) s += 10;
    if (label.openfda?.product_type?.includes("HUMAN PRESCRIPTION DRUG")) s += 5;
    if (label.drug_interactions?.length) s += 5;
    return s;
  };
  return [...results].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Pure: normalizes a raw label into our section map. */
export function normalizeLabel(raw: RawLabel, ingredient: string): DrugLabel {
  const sections: Partial<Record<LabelSection, string>> = {};
  for (const section of LABEL_SECTIONS) {
    const text = raw[section]?.join("\n").replace(/\s+/g, " ").trim();
    if (text) sections[section] = text;
  }
  const brand = raw.openfda?.brand_name?.[0];
  const generic = raw.openfda?.generic_name?.[0] ?? ingredient;
  return {
    title:
      brand && brand.toLowerCase() !== generic.toLowerCase() ? `${generic} (${brand})` : generic,
    setId: raw.set_id ?? null,
    effectiveTime: raw.effective_time ?? null,
    sections,
  };
}

/** Fetches the best label for one ingredient, or null when openFDA has none. */
export function fetchLabel(ingredient: string, signal?: AbortSignal): Promise<DrugLabel | null> {
  const name = ingredient.trim().toLowerCase();
  return cached(`openfda:label:${name}`, TTL, async () => {
    const quoted = `"${name.replace(/"/g, "")}"`;
    const search = `openfda.generic_name:${quoted}+openfda.substance_name:${quoted}`;
    const url = `${OPENFDA_LABEL_URL}?search=${encodeURIComponent(search).replace(/%2B/g, "+")}&limit=10`;
    const response = await fetchWithRetry(
      url,
      { headers: { Accept: "application/json" } },
      {
        signal,
        retries: 3,
      },
    );
    // openFDA answers 404 when a search has no matches.
    if (response.status === 404) return null;
    if (!response.ok) throw new HttpError(response.status, await response.text(), url);
    const data = (await response.json()) as LabelResponse;
    const best = pickBestLabel(data.results ?? [], name);
    return best ? normalizeLabel(best, name) : null;
  });
}
