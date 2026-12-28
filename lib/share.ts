/** A playground's settings, carried in a link. They sit after the "#", which browsers never send to a server. Anything read back is checked, because anyone can write a link. */
export type Line = [number, number][];
export const pack = (all: Record<string, unknown>) =>
  new URLSearchParams(
    Object.entries(all)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, JSON.stringify(v)]),
  ).toString();
export function unpack(hash: string): Record<string, unknown> {
  if (hash.length > 20000) return {};
  return Object.fromEntries(
    [...new URLSearchParams(hash.replace(/^#/, ""))].flatMap(([k, v]) => {
      try {
        return [[k, JSON.parse(v)]];
      } catch {
        return [];
      }
    }),
  );
}

export const one =
  <T>(list: readonly T[]) =>
  (v: unknown) =>
    list.find((x) => x === v);
export const flag = (v: unknown) => (typeof v === "boolean" ? v : undefined);
/** Whole numbers from 0 up to, but not including, `top`. */
export const whole = (top: number) => (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < top ? v : undefined);
export const many =
  (top: number, most = 80) =>
  (v: unknown) =>
    Array.isArray(v) && v.length <= most && v.every((x) => whole(top)(x) !== undefined) ? [...new Set(v as number[])] : undefined;
export const letters = (allowed: string, most: number) => (v: unknown) =>
  typeof v === "string" && v.length <= most && [...v].every((c) => allowed.includes(c)) ? v : undefined;

/** A drawing as text: two characters across and two down for each point, with a dot between lines. */
export const packLines = (lines: Line[]) =>
  lines
    .map((l) => {
      const kept = l.filter((p, i) => i === 0 || i === l.length - 1 || i % Math.ceil(l.length / 60) === 0);
      return kept
        .flat()
        .map((v) =>
          Math.round((Math.max(-1, Math.min(1, v)) + 1) * 647.5)
            .toString(36)
            .padStart(2, "0"),
        )
        .join("");
    })
    .join(".");
export function readLines(v: unknown): Line[] | undefined {
  if (typeof v !== "string" || v.length > 12000 || !/^[0-9a-z.]*$/.test(v)) return undefined;
  if (!v) return [];
  const lines = v
    .split(".")
    .map((l) =>
      (l.match(/.{4}/g) ?? []).map((p): [number, number] => [
        parseInt(p.slice(0, 2), 36) / 647.5 - 1,
        parseInt(p.slice(2), 36) / 647.5 - 1,
      ]),
    );
  return lines.length <= 40 && lines.every((l) => l.length) ? lines : undefined;
}

/** A post on X with a score already written in it. The writer can change every word before it goes out. Only the paper and the score are in it, never what was said. */
export const boast = (title: string, slug: string, got: number, of: number, site: string) =>
  `https://x.com/intent/post?${new URLSearchParams({ text: `I explained "${title.length > 120 ? `${title.slice(0, 119).trimEnd()}…` : title}" in my own words and covered ${got} of its ${of} steps.\n\nCan you beat that?\n`, url: `${site}/explain/${slug}` })}`;
