/** Production origin. Override with NEXT_PUBLIC_SITE_URL (e.g. for a fork or preview). */
export const PRODUCTION_URL = "https://rxguard.app";

/** Public site origin, used for metadata, canonical URLs, sitemap and robots. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || PRODUCTION_URL).replace(
  /\/$/,
  "",
);

export const REPO_URL = "https://github.com/drmedhealth/rxguard";
export const ISSUES_URL = `${REPO_URL}/issues`;
export const NEW_ISSUE_URL = `${REPO_URL}/issues/new/choose`;
