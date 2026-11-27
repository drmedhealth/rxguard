import { describe, expect, it } from "vitest";
import { qrPath } from "./qr";

describe("qrPath", () => {
  it("builds a deterministic square QR path", () => {
    const a = qrPath("bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t");
    expect(a.size).toBeGreaterThanOrEqual(21);
    expect(a.path.startsWith("M0 0h1v1h-1z")).toBe(true); // finder pattern corner
    expect(qrPath("bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t")).toEqual(a);
  });
});
