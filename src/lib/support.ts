/**
 * Donation links and addresses. The crypto addresses are asserted exactly in
 * support.test.ts so a fork or typo cannot silently change them.
 */
export const SUPPORT = {
  githubSponsors: "https://github.com/sponsors/drmedhealth",
  kofi: "https://ko-fi.com/KOFI_USERNAME", // TODO(owner): set Ko-fi username
  buyMeACoffee: "https://buymeacoffee.com/drnileshlp",
  btc: "bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t",
  eth: "0xDaE66ac4dB7FF14EE7ceEEBaAa6d5a916fB30E0d",
} as const;

/** True while a link still contains its placeholder username (the button is hidden). */
export function isPlaceholderLink(url: string): boolean {
  return /_USERNAME\b/.test(url);
}
