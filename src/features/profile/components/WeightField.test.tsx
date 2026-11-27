import type { UnitSystem } from "@/domain/schemas";
import { KG_PER_LB } from "@/lib/units";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { WeightField } from "./WeightField";

let savedKg: number | null = null;

function Harness({
  initialUnits,
  initialKg,
}: {
  initialUnits: UnitSystem;
  initialKg: number | null;
}) {
  const [units, setUnits] = useState<UnitSystem>(initialUnits);
  const [kg, setKg] = useState<number | null>(initialKg);
  return (
    <WeightField
      weightKg={kg}
      onWeightChange={(next) => {
        savedKg = next;
        setKg(next);
      }}
      units={units}
      onUnitsChange={setUnits}
    />
  );
}

describe("WeightField", () => {
  it("is a keyboard-operable radio group that converts the value instead of clearing it", async () => {
    const user = userEvent.setup();
    savedKg = null;
    render(<Harness initialUnits="imperial" initialKg={null} />);
    const group = screen.getByRole("radiogroup", { name: "Weight units" });
    expect(group).toBeInTheDocument();
    const lb = screen.getByRole("radio", { name: "lb" });
    const kg = screen.getByRole("radio", { name: "kg" });
    expect(lb).toHaveAttribute("aria-checked", "true");
    expect(kg).toHaveAttribute("tabindex", "-1");

    const input = screen.getByLabelText("Weight (lb)");
    await user.type(input, "176");
    expect(savedKg).toBeCloseTo(176 * KG_PER_LB, 10);

    // Tab to the toggle and switch with the arrow key.
    await user.tab();
    expect(lb).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(kg).toHaveAttribute("aria-checked", "true");
    expect(kg).toHaveFocus();
    expect(screen.getByLabelText("Weight (kg)")).toHaveValue("79.8");
    expect(savedKg).toBeCloseTo(176 * KG_PER_LB, 10);

    await user.click(lb);
    expect(screen.getByLabelText("Weight (lb)")).toHaveValue("176");
  });

  it("shows validation in the active unit and converts an invalid entry on switch", async () => {
    const user = userEvent.setup();
    savedKg = 70;
    render(<Harness initialUnits="metric" initialKg={70} />);
    const input = screen.getByLabelText("Weight (kg)");
    expect(input).toHaveValue("70");
    await user.clear(input);
    await user.type(input, "600");
    await user.tab();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a weight between 1 and 500 kg.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    // The last valid value typed ("60") stays saved; the invalid one is not.
    expect(savedKg).toBe(60);

    await user.click(screen.getByRole("radio", { name: "lb" }));
    expect(screen.getByLabelText("Weight (lb)")).toHaveValue("1322.8");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a weight between 2.3 and 1,102.3 lb.",
    );

    const lbInput = screen.getByLabelText("Weight (lb)");
    await user.clear(lbInput);
    await user.type(lbInput, "150");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(savedKg).toBeCloseTo(150 * KG_PER_LB, 10);
  });
});
