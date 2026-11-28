import { makeMed } from "@/test/fixtures";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyStorageEvent } from "./crossTabSync";
import { useDemoStore } from "./demoStore";
import { useMedsStore } from "./medsStore";

const MEDS_KEY = "rxguard.meds";

/** What another tab writes after adding a medication. */
function otherTabSaves(names: string[]) {
  const meds = names.map((name, i) => makeMed({ id: `med_${i}`, name }));
  const value = JSON.stringify({ state: { meds, updatedAt: null }, version: 1 });
  localStorage.setItem(MEDS_KEY, value);
  return value;
}

describe("cross-tab sync", () => {
  beforeEach(() => {
    localStorage.clear();
    useDemoStore.getState().setActive(false);
    useMedsStore.setState({ meds: [], updatedAt: null });
  });

  it("picks up a medication added in another tab, so the next save keeps it", async () => {
    useMedsStore.getState().add(makeMed({ id: "med_0", name: "Tab A med" }));
    const value = otherTabSaves(["Tab A med", "Tab B med"]);

    await expect(applyStorageEvent(MEDS_KEY, value)).resolves.toBe("sync");
    expect(useMedsStore.getState().meds.map((m) => m.name)).toEqual(["Tab A med", "Tab B med"]);

    useMedsStore.getState().add(makeMed({ id: "med_9", name: "Tab A second" }));
    const saved = JSON.parse(localStorage.getItem(MEDS_KEY) ?? "{}") as {
      state: { meds: Array<{ name: string }> };
    };
    expect(saved.state.meds.map((m) => m.name)).toEqual(["Tab A med", "Tab B med", "Tab A second"]);
  });

  it("leaves the demo sandbox's sample data alone", async () => {
    useDemoStore.getState().setActive(true);
    useMedsStore.setState({ meds: [] });
    await applyStorageEvent(MEDS_KEY, otherTabSaves(["Real med"]));
    expect(useMedsStore.getState().meds).toEqual([]);
  });

  it("reloads the page when another tab deletes the data", async () => {
    const reload = vi.fn();
    await expect(applyStorageEvent(MEDS_KEY, null, reload)).resolves.toBe("reload-page");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("ignores keys that are not RxGuard's", async () => {
    const reload = vi.fn();
    await expect(applyStorageEvent("something-else", null, reload)).resolves.toBe("ignore");
    expect(reload).not.toHaveBeenCalled();
  });
});
