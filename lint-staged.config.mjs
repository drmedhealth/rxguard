/**
 * Pre-commit checks. Very large commits (e.g. the first one) lint the whole
 * project instead of passing every path, which would exceed the Windows
 * command-line length limit.
 */
const MAX_FILES = 40;
const quote = (files) => files.map((f) => JSON.stringify(f)).join(" ");

const config = {
  "*.{ts,tsx,js,mjs}": (files) =>
    files.length > MAX_FILES
      ? ["eslint --fix --max-warnings=0", "prettier --write ."]
      : [`eslint --fix --max-warnings=0 ${quote(files)}`, `prettier --write ${quote(files)}`],
  "*.{json,md,css,yml,yaml}": (files) =>
    files.length > MAX_FILES ? "prettier --write ." : `prettier --write ${quote(files)}`,
};

export default config;
