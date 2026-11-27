import { describe, expect, it } from "vitest";
import { isPlaceholderLink, SUPPORT } from "./support";

describe("SUPPORT", () => {
  it("keeps the official crypto addresses exactly", () => {
    expect(SUPPORT.btc).toBe("bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t");
    expect(SUPPORT.eth).toBe("0xDaE66ac4dB7FF14EE7ceEEBaAa6d5a916fB30E0d");
  });

  it("hides links that still contain a placeholder username", () => {
    expect(isPlaceholderLink("https://ko-fi.com/KOFI_USERNAME")).toBe(true);
    expect(isPlaceholderLink(SUPPORT.kofi)).toBe(false);
    expect(isPlaceholderLink(SUPPORT.buyMeACoffee)).toBe(false);
    expect(isPlaceholderLink(SUPPORT.githubSponsors)).toBe(false);
  });
});
