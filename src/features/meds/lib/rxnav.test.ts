import { jsonResponse } from "@/test/fixtures";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getIngredients, parseApproximate, parseIngredients, searchDrugs } from "./rxnav";

afterEach(() => vi.unstubAllGlobals());

describe("parseApproximate", () => {
  it("prefers RXNORM names, dedupes by rxcui and skips nameless candidates", () => {
    const out = parseApproximate({
      approximateGroup: {
        candidate: [
          { rxcui: "11289", source: "GS" },
          { rxcui: "11289", name: "WARFARIN", source: "VANDF" },
          { rxcui: "11289", name: "warfarin", source: "RXNORM" },
          { rxcui: "855332", name: "warfarin sodium 5 MG Oral Tablet", source: "RXNORM" },
        ],
      },
    });
    expect(out).toEqual([
      { rxcui: "11289", name: "warfarin" },
      { rxcui: "855332", name: "warfarin sodium 5 MG Oral Tablet" },
    ]);
  });

  it("handles empty responses", () => {
    expect(parseApproximate({})).toEqual([]);
  });
});

describe("parseIngredients", () => {
  it("uses IN and falls back to MIN", () => {
    expect(
      parseIngredients({
        relatedGroup: {
          conceptGroup: [{ tty: "IN", conceptProperties: [{ name: "warfarin" }] }, { tty: "MIN" }],
        },
      }),
    ).toEqual(["warfarin"]);
    expect(
      parseIngredients({
        relatedGroup: {
          conceptGroup: [{ tty: "IN" }, { tty: "MIN", conceptProperties: [{ name: "a / b" }] }],
        },
      }),
    ).toEqual(["a / b"]);
  });
});

describe("RxNav client", () => {
  it("does not call the API for very short terms", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(searchDrugs("a")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("searches approximate terms and caches the result", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        approximateGroup: { candidate: [{ rxcui: "1", name: "metformin", source: "RXNORM" }] },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    expect(await searchDrugs("Metfor-test")).toEqual([{ rxcui: "1", name: "metformin" }]);
    expect(await searchDrugs("metfor-test")).toEqual([{ rxcui: "1", name: "metformin" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain(
      "approximateTerm.json?term=metfor-test",
    );
  });

  it("fetches ingredients for an rxcui", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          relatedGroup: { conceptGroup: [{ tty: "IN", conceptProperties: [{ name: "aspirin" }] }] },
        }),
      ),
    );
    await expect(getIngredients("test-1191")).resolves.toEqual(["aspirin"]);
  });

  it("retries transient failures", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ relatedGroup: { conceptGroup: [] } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getIngredients("retry-1")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
