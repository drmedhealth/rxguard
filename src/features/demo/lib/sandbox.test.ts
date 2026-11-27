import { EMPTY_PROFILE } from "@/domain/schemas";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useDemoStore } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { makeMed } from "@/test/fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { isUneditedDemo } from "@/features/interactions/lib/runAnalysis";
import { enterDemo, exitDemo } from "./sandbox";

beforeEach(() => {
  localStorage.clear();
  useDemoStore.setState({ active: false });
  useMedsStore.getState().replaceAll([makeMed({ id: "mine", name: "My med" })]);
  useProfileStore.setState({ profile: { ...EMPTY_PROFILE, age: 33 } });
});

describe("demo sandbox", () => {
  it("never writes demo data over the user's saved data, and restores it on exit", async () => {
    const savedMeds = localStorage.getItem("rxguard.meds");
    expect(savedMeds).toContain("My med");
    enterDemo();
    expect(useMedsStore.getState().meds.map((m) => m.id)).toContain("demo_warfarin");
    expect(useAnalysisStore.getState().report?.isDemo).toBe(true);
    // Edits inside the demo are not persisted either.
    useMedsStore.getState().add({ ...makeMed(), name: "Demo edit" });
    expect(localStorage.getItem("rxguard.meds")).toBe(savedMeds);

    await exitDemo();
    expect(useDemoStore.getState().active).toBe(false);
    expect(useMedsStore.getState().meds.map((m) => m.name)).toEqual(["My med"]);
    expect(useProfileStore.getState().profile.age).toBe(33);
    expect(useAnalysisStore.getState().report).toBeNull();
  });

  it("treats an edited demo medication as no longer matching the sample results", () => {
    enterDemo();
    const meds = useMedsStore.getState().meds;
    const profile = useProfileStore.getState().profile;
    expect(isUneditedDemo(meds, profile)).toBe(true);
    const edited = meds.map((m, i) => (i === 0 ? { ...m, strength: "10 mg" } : m));
    expect(isUneditedDemo(edited, profile)).toBe(false);
  });
});
