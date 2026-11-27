import { jsonResponse } from "@/test/fixtures";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLabel, normalizeLabel, pickBestLabel } from "./openfda";

afterEach(() => vi.unstubAllGlobals());

const otc = {
  openfda: { generic_name: ["OMEPRAZOLE"], product_type: ["HUMAN OTC DRUG"] },
  warnings: ["Ask a doctor."],
};
const rx = {
  set_id: "rx-1",
  effective_time: "20240101",
  openfda: {
    generic_name: ["OMEPRAZOLE"],
    brand_name: ["Prilosec"],
    product_type: ["HUMAN PRESCRIPTION DRUG"],
  },
  drug_interactions: ["Monitor INR and prothrombin time.", "Second paragraph."],
  contraindications: ["Hypersensitivity."],
};

describe("pickBestLabel", () => {
  it("prefers prescription labels with interaction sections", () => {
    expect(pickBestLabel([otc, rx], "omeprazole")).toBe(rx);
  });
  it("returns null for no results", () => {
    expect(pickBestLabel([], "x")).toBeNull();
  });
});

describe("normalizeLabel", () => {
  it("joins paragraphs and builds a title with the brand", () => {
    const label = normalizeLabel(rx, "omeprazole");
    expect(label.title).toBe("OMEPRAZOLE (Prilosec)");
    expect(label.sections.drug_interactions).toBe(
      "Monitor INR and prothrombin time. Second paragraph.",
    );
    expect(label.setId).toBe("rx-1");
  });
});

describe("fetchLabel", () => {
  it("queries generic and substance names and normalizes the best match", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ results: [otc, rx] }));
    vi.stubGlobal("fetch", fetchMock);
    const label = await fetchLabel("Omeprazole-test-1");
    expect(label?.setId).toBe("rx-1");
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain("openfda.generic_name");
    expect(url).toContain("openfda.substance_name");
  });

  it("treats a 404 (no matches) as no label", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: { code: "NOT_FOUND" } }, 404)),
    );
    await expect(fetchLabel("nonexistent-drug-xyz")).resolves.toBeNull();
  });

  it("serves repeat lookups from the IndexedDB cache", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ results: [rx] }));
    vi.stubGlobal("fetch", fetchMock);
    await fetchLabel("cached-drug");
    await fetchLabel("cached-drug");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
