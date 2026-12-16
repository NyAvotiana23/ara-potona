/** Small helpers shared by the repositories' SQL. */

/** `%text%` for `LIKE … ESCAPE '\'`, with the user's own % and _ taken literally. */
export const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ');

/** Trimmed text, or null when nothing is left: optional text columns never store blanks. */
export const clean = (s: string | null | undefined) => s?.trim() || null;
