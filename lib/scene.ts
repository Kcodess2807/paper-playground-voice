/** The parts every walk is built from. */
/** A flat picture standing somewhere along the path. The path runs away from the visitor, towards negative z. */
export type Panel = {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  word?: number;
  /** Drawn over any line it touches. */ top?: boolean;
};
export type Arc = {
  from: [number, number, number];
  to: [number, number, number];
  lift: number;
  weight: number;
  /** Background, behind the lines that matter. */ faint?: boolean;
};
/** A solid block, for parts drawn from their size alone. */
export type Box = { x: number; y: number; z: number; w: number; h: number; d: number; lit?: boolean };
/** What the visitor has chosen, by name. */
export type Pick = Record<string, number>;
/** A row of choices: `at` is the chosen one, and `pick` says what choosing another changes. */
export type Row = { name: string; items: readonly (string | number)[]; at: number; pick: (i: number) => Pick };
export type Stop = {
  heading: string;
  text: string;
  tag: string;
  /** Where the camera looks, how wide a view it needs, and how far it stands to one side. */
  z: number;
  wide: number;
  tall: number;
  side?: number;
  tilt?: number;
  /** Aims the camera this far ahead, at the middle of something long. */
  ahead?: number;
  /** How far ahead things can be seen. */
  deep?: number;
  /** The specks drift the other way, back towards the picture. */
  back?: boolean;
  /** Changes the choices by itself, once, until the visitor makes one. */
  play?: { from: Pick; next: (pick: Pick) => Pick | undefined };
  rows?: (pick: Pick) => Row[];
  /** What the current choice shows. */
  result?: (pick: Pick) => string;
  /** The words in the paper this stop is drawn from. */
};
export type Walk = {
  home: string;
  start: Pick;
  stops: (pick: Pick) => Stop[];
  panels: (pick: Pick) => Panel[];
  arcs: (pick: Pick) => Arc[];
  boxes?: (pick: Pick) => Box[];
  about: { text: string; url?: string; paper: string; /** Its page on this site. */ study?: string };
  /** A tapped word in the scene. */ tap?: (word: number, z: number) => Pick;
};
export const recorded = (source: string, paper: string, url: string, study?: string) => ({
  text: `Everything shown was recorded from ${source}, not from the authors' own code for`,
  paper,
  url,
  study,
});

export const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const memo = <T>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
export const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
/** Everywhere, darker means stronger, and pale means nothing there. */
export const DARK = "#1B1A18",
  GREY = "#6F6B64",
  MID = "#A8A39A",
  PALE = "#DDD5C5",
  LIGHT = "#FAF7F1";
export const INK = [27, 26, 24],
  BONE = [250, 244, 232],
  BLANK = [229, 222, 208];

/** Values drawn as square tiles in a grid. A `photo` keeps its own light and dark; for anything else, more ink is a larger number. */
export function tiles(
  values: ArrayLike<number>,
  w: number,
  h: number,
  columns: number,
  count: number,
  scale = 4,
  start = 0,
  photo = false,
) {
  const [none, full] = photo ? [INK, BONE] : [BLANK, INK];
  const gap = columns > 1 ? Math.max(2, Math.round(w * scale * 0.06)) : 0,
    rows = Math.ceil(count / columns);
  const c = canvas(columns * w * scale + (columns - 1) * gap, rows * h * scale + (rows - 1) * gap),
    ctx = c.getContext("2d")!;
  for (let n = 0; n < count; n++) {
    const image = new ImageData(w, h),
      small = canvas(w, h);
    for (let i = 0; i < w * h; i++) {
      const t = values[start + n * w * h + i] / 255;
      image.data.set(
        [0, 1, 2].map((k) => none[k] + (full[k] - none[k]) * t),
        i * 4,
      );
      image.data[i * 4 + 3] = 255;
    }
    small.getContext("2d")!.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, (n % columns) * (w * scale + gap), Math.floor(n / columns) * (h * scale + gap), w * scale, h * scale);
  }
  return c;
}
/** Text as a panel, `size` world units tall per line. */
export function text(
  lines: string[],
  size: number,
  at: { x: number; y: number; z: number },
  look: { serif?: boolean; faint?: boolean; box?: boolean; lit?: boolean; word?: number } = {},
): Panel {
  const px = 72,
    font = `${look.serif ? 400 : 550} ${px * 0.72}px ${look.serif ? '"STIX Two Text Variable"' : '"Instrument Sans Variable"'}, sans-serif`,
    probe = canvas(1, 1).getContext("2d")!;
  probe.font = font;
  const pad = look.box ? 26 : 6,
    w = Math.ceil(Math.max(...lines.map((l) => probe.measureText(l).width))) + pad * 2,
    c = canvas(w, px * lines.length + (look.box ? 16 : 0)),
    ctx = c.getContext("2d", { willReadFrequently: true })!; // Drawn without the graphics card, which can leave bites in small letters.
  if (look.box) {
    ctx.fillStyle = look.lit ? DARK : PALE;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, c.height, 22);
    ctx.fill();
  }
  ctx.font = font;
  ctx.fillStyle = look.lit ? LIGHT : look.faint ? GREY : DARK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, w / 2, c.height / 2 + (i - (lines.length - 1) / 2) * px + 3));
  return { canvas: c, ...at, w: (w / px) * size, h: (c.height / px) * size, word: look.word };
}
/** How many stops each walk has, for pages that do not load the walks themselves. */
export const STOPS: Record<string, number> = {
  "/inside/residual-network": 11,
  "/inside/transformer": 7,
  "/inside/graph": 8,
  "/inside/diffusion": 7,
};
/** Answers with a bar for how sure the network is. */
export function odds(rows: [string, number][], z: number, title: string): Panel[] {
  const c = canvas(1100, 130 + rows.length * 104),
    ctx = c.getContext("2d")!;
  ctx.fillStyle = GREY;
  ctx.font = '400 44px "Instrument Sans Variable", sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText(title, 0, 48);
  rows.forEach(([name, p], i) => {
    const y = 156 + i * 104;
    ctx.fillStyle = PALE;
    ctx.beginPath();
    ctx.roundRect(0, y - 40, 1100, 80, 18);
    ctx.fill();
    ctx.fillStyle = i ? MID : DARK;
    ctx.beginPath();
    ctx.roundRect(0, y - 40, Math.max(18, 11 * p), 80, 18);
    ctx.fill();
    ctx.font = `${i ? 400 : 600} 46px "Instrument Sans Variable", sans-serif`;
    const inside = !i && 11 * p > ctx.measureText(name).width + 60;
    ctx.fillStyle = inside ? LIGHT : DARK;
    ctx.fillText(name, inside ? 28 : Math.max(18, 11 * p) + 24, y + 3);
    ctx.textAlign = "right";
    ctx.fillStyle = 11 * p > 1000 ? LIGHT : DARK;
    ctx.fillText(`${p < 1 ? p.toFixed(2) : p.toFixed(0)}%`, 1072, y + 3);
    ctx.textAlign = "left";
  });
  return [{ canvas: c, x: 0, y: 0, z, w: 5.4, h: (5.4 * c.height) / 1100 }];
}
