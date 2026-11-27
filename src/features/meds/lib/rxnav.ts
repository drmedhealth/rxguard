/**
 * NIH RxNav / RxNorm client (https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html).
 * CORS-enabled and keyless. Responses are cached in IndexedDB for 30 days.
 */
import { fetchJSON } from "@/lib/http/fetchWithRetry";
import { cached, DAY_MS } from "@/lib/storage/cache";

export const RXNAV_BASE = "https://rxnav.nlm.nih.gov/REST";
const TTL = 30 * DAY_MS;

export interface DrugSuggestion {
  rxcui: string;
  name: string;
}

interface ApproximateTermResponse {
  approximateGroup?: {
    candidate?: Array<{ rxcui?: string; name?: string; source?: string; rank?: string }>;
  };
}

interface RelatedResponse {
  relatedGroup?: {
    conceptGroup?: Array<{ tty?: string; conceptProperties?: Array<{ name?: string }> }>;
  };
}

interface DisplayTermsResponse {
  suggestionGroup?: { suggestionList?: { suggestion?: string[] } };
}

/** Pure: turns an approximateTerm response into unique, display-ready suggestions. */
export function parseApproximate(data: ApproximateTermResponse, limit = 8): DrugSuggestion[] {
  const seen = new Set<string>();
  const out: DrugSuggestion[] = [];
  const candidates = data.approximateGroup?.candidate ?? [];
  // Prefer RxNorm's own names; other sources repeat the same concept in other casings.
  const ordered = [
    ...candidates.filter((c) => c.source === "RXNORM"),
    ...candidates.filter((c) => c.source !== "RXNORM"),
  ];
  for (const candidate of ordered) {
    if (!candidate.rxcui || !candidate.name || seen.has(candidate.rxcui)) continue;
    seen.add(candidate.rxcui);
    out.push({ rxcui: candidate.rxcui, name: candidate.name });
    if (out.length >= limit) break;
  }
  return out;
}

/** Autocomplete: approximate matching tolerates typos and partial names. */
export function searchDrugs(term: string, signal?: AbortSignal): Promise<DrugSuggestion[]> {
  const query = term.trim().toLowerCase();
  if (query.length < 2) return Promise.resolve([]);
  return cached(`rxnav:approx:${query}`, TTL, async () => {
    const url = `${RXNAV_BASE}/approximateTerm.json?term=${encodeURIComponent(query)}&maxEntries=20&option=1`;
    return parseApproximate(await fetchJSON<ApproximateTermResponse>(url, { signal, retries: 2 }));
  });
}

/** Spelling suggestions, used when a search returns nothing. */
export function spellingSuggestions(term: string, signal?: AbortSignal): Promise<string[]> {
  const query = term.trim().toLowerCase();
  if (query.length < 3) return Promise.resolve([]);
  return cached(`rxnav:spell:${query}`, TTL, async () => {
    const url = `${RXNAV_BASE}/spellingsuggestions.json?name=${encodeURIComponent(query)}`;
    const data = await fetchJSON<DisplayTermsResponse>(url, { signal, retries: 2 });
    return (data.suggestionGroup?.suggestionList?.suggestion ?? []).slice(0, 5);
  });
}

/** Pure: extracts ingredient names (IN, then MIN) from a related.json response. */
export function parseIngredients(data: RelatedResponse): string[] {
  const groups = data.relatedGroup?.conceptGroup ?? [];
  const names = (tty: string) =>
    groups
      .filter((g) => g.tty === tty)
      .flatMap((g) => g.conceptProperties ?? [])
      .map((p) => p.name)
      .filter((n): n is string => Boolean(n));
  const single = names("IN");
  return single.length > 0 ? [...new Set(single)] : [...new Set(names("MIN"))];
}

/** Resolves an RxCUI (any term type) to its active ingredient names. */
export function getIngredients(rxcui: string, signal?: AbortSignal): Promise<string[]> {
  return cached(`rxnav:ingredients:${rxcui}`, TTL, async () => {
    const url = `${RXNAV_BASE}/rxcui/${encodeURIComponent(rxcui)}/related.json?tty=IN+MIN`;
    return parseIngredients(await fetchJSON<RelatedResponse>(url, { signal, retries: 2 }));
  });
}

/** Best match for free text (used after a label scan). */
export async function resolveDrug(
  name: string,
  signal?: AbortSignal,
): Promise<DrugSuggestion | null> {
  const [first] = await searchDrugs(name, signal);
  return first ?? null;
}
