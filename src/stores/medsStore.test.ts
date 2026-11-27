import { beforeEach, describe, expect, it } from "vitest";
import { useMedsStore } from "./medsStore";

const base = {
  name: "  Metformin ",
  rxcui: "6809",
  ingredients: ["metformin"],
  strength: "500 mg",
  dose: "1 tablet",
  frequency: "twice-daily" as const,
  times: ["20:00", "08:00", "08:00"],
  instructions: "",
  source: "search" as const,
};

beforeEach(() => useMedsStore.getState().clear());

describe("medsStore", () => {
  it("adds sanitized medications with ids", () => {
    const med = useMedsStore.getState().add(base);
    expect(med.id).toMatch(/^med_/);
    expect(med.name).toBe("Metformin");
    expect(med.times).toEqual(["08:00", "20:00"]);
    expect(useMedsStore.getState().meds).toHaveLength(1);
  });

  it("supports remove + undo", () => {
    const med = useMedsStore.getState().add(base);
    const removed = useMedsStore.getState().remove(med.id);
    expect(useMedsStore.getState().meds).toHaveLength(0);
    if (removed) useMedsStore.getState().restore(removed);
    useMedsStore.getState().restore(med); // restoring twice is a no-op
    expect(useMedsStore.getState().meds).toHaveLength(1);
  });

  it("rejects invalid updates", () => {
    const med = useMedsStore.getState().add(base);
    expect(() => useMedsStore.getState().update(med.id, { times: ["25:00"] })).toThrow();
  });
});
