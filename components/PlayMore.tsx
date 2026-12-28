"use client";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { scribble, SHAPES, SIDE, sketch } from "../lib/live";
import {
  CELLS,
  CLUB,
  Fills,
  type Friends,
  inside,
  linked,
  Listens,
  type Memory as Kept,
  Recalls,
  type Squeeze,
  Squeezes,
  SYMBOLS,
  trail,
  type Valley,
  WAITS,
} from "../lib/live-more";
import { filling } from "../lib/machines";
import { DARK, GREY, LIGHT, MID } from "../lib/scene";
import { flag, letters, type Line, many, one, packLines, readLines, whole } from "../lib/share";
import { seeded } from "../lib/tensor";
import {
  Card,
  Chips,
  COPY,
  Pad,
  Paper,
  percent,
  Progress,
  type Props,
  Runs,
  useDevice,
  useKept,
  useLesson,
  useRoom,
  hand,
  range,
} from "./PlayParts";
import { drawMachine, Flat, MachineView, shade, Stage, tapped, tileAt, Word, write } from "./Stage";

export const Slide = ({
  name,
  small,
  low,
  high,
  step = 1,
  value,
  on,
  ends,
}: {
  name: string;
  small: string;
  low: number;
  high: number;
  step?: number;
  value: number;
  on: (v: number) => void;
  ends?: [string, string];
}) => (
  <label className="slider" style={{ "--p": (value - low) / (high - low || 1) } as CSSProperties}>
    <span className="name">
      {name}
      <small>{small}</small>
    </span>
    <input type="range" min={low} max={high} step={step} value={value} aria-valuetext={small} onChange={(e) => on(+e.target.value)} />
    {ends && (
      <span className="ends" aria-hidden="true">
        {ends.map((e) => (
          <small key={e}>{e}</small>
        ))}
      </span>
    )}
  </label>
);

// ---------- A memory carried along ----------
const FLOOR = -1.6,
  HIGH = 2.5,
  across = (n: number) => Math.min(1.15, 10.4 / n),
  when = (t: number, n: number) => (t - (n - 1) / 2) * across(n),
  cell = (c: number) => (c - (CELLS - 1) / 2) * 0.46;
/** Time runs from left to right. Each row going back is one memory cell, and height is the number it holds. A row that stays level is something remembered. */
function Ridge({ rows, wiped, still, onTap }: { rows: Float32Array[]; wiped: number; still: boolean; onTap: (t: number) => void }) {
  const mesh = useRef<THREE.InstancedMesh>(null!),
    tops = useRef<THREE.InstancedMesh>(null!),
    n = rows.length,
    now = useMemo(() => new Float32Array(n * CELLS), [n]),
    o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.05)),
      ink = new THREE.Color(),
      pale = new THREE.Color(LIGHT);
    for (let t = 0; t < n; t++)
      for (let c = 0; c < CELLS; c++) {
        const i = t * CELLS + c,
          v = (now[i] += (rows[t][c] - now[i]) * k),
          h = 0.05 + v * HIGH;
        o.position.set(when(t, n), FLOOR + h / 2, cell(c));
        o.scale.set(across(n) * 0.8, h, 0.3);
        o.updateMatrix();
        mesh.current.setMatrixAt(i, o.matrix);
        mesh.current.setColorAt(i, ink.set(shade(v * 0.85)));
        // A paler top, so that bars of one height read as a level row.
        o.position.y = FLOOR + h;
        o.scale.y = 0.025;
        o.updateMatrix();
        tops.current.setMatrixAt(i, o.matrix);
        tops.current.setColorAt(i, ink.lerp(pale, 0.3));
      }
    for (const m of [mesh.current, tops.current]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });
  const tap = (t: number) => (e: ThreeEvent<MouseEvent>) => {
    if (tapped(e)) {
      e.stopPropagation();
      onTap(t);
    }
  };
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, n * CELLS]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={tops} args={[undefined, undefined, n * CELLS]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {range(n).map((t) => (
        <mesh key={t} position={[when(t, n), FLOOR - 0.05, 0.35]} onClick={tap(t)} onPointerOver={hand(true)} onPointerOut={hand(false)}>
          <boxGeometry args={[across(n) * 0.94, 0.06, CELLS * 0.46 + 1.1]} />
          <meshBasicMaterial color={t === wiped ? DARK : "#E6DFD1"} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}
const makeRecalls = (s: Kept) => new Recalls(s),
  KINDS = ["Plain", "LSTM"],
  VIEWS = ["Memory", "Blame"],
  LONGEST = WAITS.at(-1)! + 1;
const jumble = (rnd: () => number) =>
  range(LONGEST)
    .map(() => SYMBOLS[Math.floor(rnd() * SYMBOLS.length)])
    .join("");
export function Memory({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    luck = useRef(seeded(8)),
    [gated, setGated] = useKept("gated", false, flag),
    [wait, setWait] = useKept("wait", 8, one(WAITS)),
    [typed, setTyped] = useKept("letters", () => `B${jumble(seeded(5)).slice(1)}`, letters(SYMBOLS, LONGEST)),
    [wiped, setWiped] = useKept("wiped", -1, (v) => (v === -1 ? -1 : whole(LONGEST)(v))),
    [view, setView] = useKept("view", 0, whole(2)),
    [changed, setChanged] = useState(false);
  const set = useMemo(() => ({ gated, wait }), [gated, wait]),
    { model, right, rounds, done, early, tick, runs } = useLesson(
      "recalls",
      set,
      makeRecalls,
      `${gated ? "LSTM" : "Plain"}, ${wait} letters later`,
    );
  const word = useMemo(() => Array.from({ length: wait + 1 }, (_, i) => Math.max(0, SYMBOLS.indexOf(typed[i] ?? "A"))), [typed, wait]),
    wipe = wiped >= 0 && wiped <= wait ? wiped : undefined;
  const run = useMemo(() => {
    if (!model) return;
    const { states, scores } = model.run([word], wipe);
    return { states: states.map((s) => s.v), says: scores.v.indexOf(Math.max(...scores.v)) };
  }, [model, word, wipe, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const blame = useMemo(() => (model && view ? model.blame() : undefined), [model, view, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const from = blame ?? run?.states;
    if (!from) return;
    const top = Math.max(...from.map((r) => Math.max(...r.map(Math.abs))), 1e-9),
      all = from.map((r) => r.map((v) => (blame ? v / top : (v / top + 1) / 2))),
      high = range(CELLS).map((c) => all.reduce((s, r) => s + r[c], 0)),
      order = range(CELLS).sort((a, b) => high[b] - high[a]);
    return all.map((r) => Float32Array.from(order, (c) => r[c]));
  }, [blame, run]);
  const tested = useMemo(() => (model && done && wipe !== undefined ? model.test(wipe) : undefined), [model, done, wipe]),
    now = tested ?? right;
  const sum = (r: Float32Array) => r.reduce((a, b) => a + b, 0),
    part = blame ? sum(blame[0]) / (sum(blame.at(-1)!) || 1) : 0,
    reach =
      part < 0.0005
        ? "less than 0.05% of"
        : part < 0.1
          ? `${(part * 100).toFixed(1)}% of`
          : part < 1.5
            ? `${percent(part)} of`
            : `${part.toFixed(part < 10 ? 1 : 0)} times`;
  const says = run ? SYMBOLS[run.says] : "",
    ok = run?.says === word[0],
    n = rows?.length ?? 0,
    size = Math.min(0.62, across(n || 9) * 1.05),
    label = `A recurrent network reading ${word.length} letters. It says the first was ${says}.`;
  const change = (f: () => void) => {
      f();
      setWiped(-1);
    },
    tap = (t: number) => setWiped((w) => (w === t ? -1 : t));
  return (
    <>
      {device &&
        rows &&
        (device.gl ? (
          <Stage size={[-5.4, FLOOR - 0.5, 4.4, 7.4, 1, -3.8]} side={0.5} tilt={0.5} room={room} still={device.still} label={label}>
            <Ridge key={n} rows={rows} wiped={wipe ?? -1} still={device.still} onTap={tap} />
            {word.slice(0, n).map((k, t) => (
              <Word
                key={t}
                up
                sign={{ text: SYMBOLS[k], x: when(t, n) - (t ? 0 : 0.2), y: FLOOR + 0.1, size, look: t ? undefined : "lit" }}
                z={4.35}
              />
            ))}
            <Word up sign={{ text: `First was ${says}`, x: 6.7, y: FLOOR + 1.2, size: 0.62, look: ok ? "lit" : "box" }} z={0} />
          </Stage>
        ) : (
          <Flat
            size={[-5.6, -3.4, 5.6, 3.4]}
            room={room}
            label={label}
            onTap={(x) => {
              const t = Math.round(x / across(n) + (n - 1) / 2);
              if (t >= 0 && t < n) tap(t);
            }}
            draw={(c) => {
              rows.forEach((r, t) => {
                r.forEach((v, i) => {
                  c.fillStyle = shade(v);
                  c.fillRect(when(t, n) - across(n) * 0.45, cell(i) * 0.66 - 0.13, across(n) * 0.9, 0.26);
                });
                if (t === wipe) {
                  c.fillStyle = DARK;
                  c.fillRect(when(t, n) - across(n) * 0.45, -2.65, across(n) * 0.9, 0.12);
                }
                write(c, {
                  text: SYMBOLS[word[t] ?? 0],
                  x: when(t, n),
                  y: 2.8,
                  size: Math.min(0.5, across(n)),
                  look: t ? undefined : "lit",
                });
              });
              write(c, { text: `First was ${says}`, x: 0, y: -3.05, size: 0.5, look: ok ? "lit" : "box" });
            }}
          />
        ))}
      <Card
        card={card}
        title="Remember the first letter"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ layers: 1, width: CELLS }} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                Memory: each row of bars from left to right is one of its {CELLS} memory cells, tallest at the back. Tall and dark is a high
                number, short and pale a low one. Rows that hold their height are being remembered.
              </p>
              <p>
                Blame: after an answer, the network works backwards to find which numbers to correct. The bars show how much of that reaches
                each letter, averaged over 100 tests. If hardly any reaches the first letter, it can&apos;t learn to keep it.
              </p>
              <p>
                The gates come from <a href="https://doi.org/10.1162/neco.1997.9.8.1735">Hochreiter and Schmidhuber, 1997</a>, with the
                later &ldquo;keep&rdquo; gate that most LSTMs use.
              </p>
            </details>
          </>
        }
        tries={[
          {
            say: "Letters go in from left to right. At the end it must name the first one. Change the first letter: does its answer follow?",
            done: changed && right > 0.9,
            result: `It answers ${says}.`,
          },
          {
            say: "Tap a letter near the middle to wipe the memory there.",
            done: wipe !== undefined && tested !== undefined,
            guess: {
              ask: "What if we wipe its memory halfway? Will it still know the first letter?",
              options: ["Yes", "No"],
              right: (tested ?? 0) > 0.6 ? 0 : 1,
            },
            result: tested === undefined ? undefined : `With the memory wiped it got ${percent(tested)} right. Guessing gives 25%.`,
          },
          {
            say: "Set the wait to 24 letters, and let it learn.",
            done: !gated && wait === 24 && done,
            guess: { ask: "Now make it wait 24 letters. Can it still learn this?", options: ["Yes", "No"], right: right > 0.6 ? 0 : 1 },
            result: `It got ${percent(right)}. Guessing gives 25%.`,
          },
          {
            say: "See why: switch the view to Blame.",
            done: view === 1 && wait === 24 && done,
            result: `The first letter gets ${reach} the blame the last one gets.`,
          },
          {
            say: "Switch to LSTM. It has gates that decide what to keep.",
            done: gated && wait === 24 && done,
            guess: {
              ask: "An LSTM adds gates that protect the memory. Will 24 letters work now?",
              options: ["Yes", "No"],
              right: right > 0.6 ? 0 : 1,
            },
            result: `It got ${percent(right)}.`,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          It says the first letter was {says}. {ok ? "Correct." : `It was ${SYMBOLS[word[0]]}.`}
        </p>
        <Chips
          name="First letter"
          items={[...SYMBOLS]}
          on={(i) => i === word[0]}
          pick={(i) => {
            setTyped((t) => SYMBOLS[i] + t.slice(1));
            setChanged(true);
          }}
        />
        <Progress
          right={now}
          rounds={rounds}
          done={done}
          early={early}
          what={tested === undefined ? "of first letters remembered, on new words" : "remembered, with the memory wiped"}
        />
        <Chips name="Network" items={KINDS} on={(i) => !!i === gated} pick={(i) => change(() => setGated(!!i))} />
        <Chips name="Letters to wait" items={WAITS} on={(i) => WAITS[i] === wait} pick={(i) => change(() => setWait(WAITS[i]))} />
        <Chips name="Show" items={VIEWS} on={(i) => i === view} pick={setView} />
        {view === 1 && <p>The first letter gets {reach} the blame the last one gets.</p>}
        <Slide
          name="Wipe the memory"
          small={wipe === undefined ? "Not wiped" : `After letter ${wipe + 1}`}
          low={0}
          high={wait + 1}
          value={wipe === undefined ? 0 : wipe + 1}
          on={(v) => setWiped(v - 1)}
        />
        <button className="link" onClick={() => setTyped((t) => (t[0] ?? "A") + jumble(luck.current).slice(1))}>
          New letters after the first
        </button>
      </Card>
    </>
  );
}

// ---------- A picture squeezed into a few numbers ----------
const ACROSS = 9,
  MAP = 8.6,
  LOW = -2,
  makeSqueezes = (s: Squeeze) => new Squeezes(s),
  CODES = [1, 2, 8],
  INKS = range(64).map((i) => {
    const n = parseInt(shade(i / 63).slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  });
/** Where on the map a code sits, from -0.5 to 0.5. */
const spot = (v: number, [low, high]: number[]) => (v - low) / (high - low) - 0.5;
function sheetOf(pictures: Float32Array, rows: number) {
  const c = document.createElement("canvas"),
    g = SIDE + 1;
  c.width = ACROSS * g;
  c.height = rows * g;
  const p = c.getContext("2d")!,
    img = p.createImageData(c.width, c.height);
  img.data.fill(255);
  const edge = parseInt(LIGHT.slice(1), 16);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = edge >> 16;
    img.data[i + 1] = (edge >> 8) & 255;
    img.data[i + 2] = edge & 255;
  }
  for (let k = 0; k < ACROSS * rows; k++)
    for (let i = 0; i < SIDE * SIDE; i++) {
      const at = ((Math.floor(k / ACROSS) * g + Math.floor(i / SIDE)) * c.width + (k % ACROSS) * g + (i % SIDE)) * 4,
        [r, gr, b] = INKS[Math.round(Math.min(1, pictures[k * SIDE * SIDE + i]) * 63)];
      img.data[at] = r;
      img.data[at + 1] = gr;
      img.data[at + 2] = b;
    }
  p.putImageData(img, 0, 0);
  return c;
}
/** The map on the floor, with a pin at the code in use and threads to both pictures. */
function Ground({
  sheet,
  rows,
  at,
  groups,
  still,
  onTap,
}: {
  sheet: HTMLCanvasElement;
  rows: number;
  at: [number, number];
  groups: [string, number, number][];
  still: boolean;
  onTap: (x: number, y: number) => void;
}) {
  const map = useMemo(() => {
      const t = new THREE.CanvasTexture(sheet);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      t.anisotropy = 8;
      return t;
    }, [sheet]),
    pin = useRef<THREE.Group>(null!),
    deep = (MAP * rows) / ACROSS;
  useEffect(() => () => map.dispose(), [map]);
  const threads = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    return g;
  }, []);
  useEffect(() => () => threads.dispose(), [threads]);
  const x = Math.max(-0.56, Math.min(0.56, at[0])) * MAP,
    z = -Math.max(-0.56, Math.min(0.56, at[1])) * deep;
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-10 * Math.min(dt, 0.05)),
      p = pin.current.position;
    p.x += (x - p.x) * k;
    p.z += (z - p.z) * k;
    (threads.attributes.position.array as Float32Array).set([-1.35, 1.5, -BACK, p.x, PIN, p.z, p.x, PIN, p.z, 1.35, 1.5, -BACK]);
    threads.attributes.position.needsUpdate = true;
  });
  return (
    <>
      <mesh
        position={[0, LOW, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          if (tapped(e)) {
            e.stopPropagation();
            onTap(e.point.x / MAP, -e.point.z / deep);
          }
        }}
        onPointerOver={hand(true)}
        onPointerOut={hand(false)}
      >
        <planeGeometry args={[MAP, deep]} />
        <meshBasicMaterial map={map} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, LOW - 0.06, 0]} raycast={() => null}>
        <boxGeometry args={[MAP + 0.16, 0.1, deep + 0.16]} />
        <meshBasicMaterial color={MID} toneMapped={false} />
      </mesh>
      <group ref={pin}>
        <mesh position={[0, (LOW + PIN) / 2, 0]}>
          <cylinderGeometry args={[0.03, 0.03, PIN - LOW, 10]} />
          <meshBasicMaterial color={DARK} toneMapped={false} />
        </mesh>
        <mesh position={[0, PIN, 0]}>
          <sphereGeometry args={[0.16, 20, 20]} />
          <meshBasicMaterial color={DARK} toneMapped={false} />
        </mesh>
        <mesh position={[0, LOW + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.34, 0.43, 36]} />
          <meshBasicMaterial color={DARK} toneMapped={false} />
        </mesh>
      </group>
      <lineSegments geometry={threads} frustumCulled={false}>
        <lineBasicMaterial color={GREY} toneMapped={false} />
      </lineSegments>
      {groups.map(([name, u, v]) => (
        <Word key={name} up sign={{ text: name, x: u * MAP, y: LOW + 0.3, size: 0.4, look: "box" }} z={-v * deep} />
      ))}
    </>
  );
}
const BACK = 4.9,
  PIN = -0.7,
  minus = (v: number) => (+v.toFixed(1) || 0).toFixed(1).replace("-", "\u2212");
export function Squeezing({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    luck = useRef(seeded(17)),
    [code, setCode] = useKept("numbers", 2, one(CODES)),
    [close, setClose] = useKept("close", false, flag),
    [lines, setLines] = useKept(
      "drawing",
      () => scribble(3, seeded(2)).map((l) => l.map(([x, y]): [number, number] => [x * 0.62, y * 0.62])),
      readLines,
      packLines,
    ),
    [drew, setDrew] = useState(false);
  // A place on the map, from -0.5 to 0.5 each way. Without one, the pin follows the drawing.
  const [place, setPlace] = useKept<number[] | null>(
    "place",
    null,
    (v) => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Math.abs(x) <= 0.5) ? v : undefined),
    (v) => v?.map((x) => +x.toFixed(3)) ?? undefined,
  );
  const picture = useMemo(() => sketch(lines), [lines]),
    set = useMemo(() => ({ code, close }), [code, close]),
    { model, right, rounds, done, early, tick, runs, seen } = useLesson(
      "squeezes",
      set,
      makeSqueezes,
      `${code} number${code > 1 ? "s" : ""}${close ? ", kept close" : ""}`,
    );
  const scene = useMemo(() => {
    if (!model) return;
    const K = model.set.code,
      all = model.encode(Float32Array.from(model.exam.flatMap(([p]) => [...p]))).code.v,
      own = model.encode(picture).code.v;
    const ends = [0, 1].map((d) => {
      if (d >= K) return [-1, 1];
      let low = Infinity,
        high = -Infinity;
      for (let i = d; i < all.length; i += K) {
        low = Math.min(low, all[i]);
        high = Math.max(high, all[i]);
      }
      const room = (high - low) * 0.06 + 1e-3;
      return [low - room, high + room];
    });
    const from = (u: number, v: number) =>
        Array.from(own, (o, d) =>
          d === 0 ? ends[0][0] + (u + 0.5) * (ends[0][1] - ends[0][0]) : d === 1 ? ends[1][0] + (v + 0.5) * (ends[1][1] - ends[1][0]) : o,
        ),
      rows = K > 1 ? ACROSS : 1;
    const used = place ? from(place[0], place[1]) : [...own],
      redrawn = model.draw(used),
      sheet = sheetOf(
        model.draw(
          range(rows * ACROSS).flatMap((i) =>
            from(((i % ACROSS) + 0.5) / ACROSS - 0.5, rows > 1 ? 0.5 - (Math.floor(i / ACROSS) + 0.5) / rows : 0),
          ),
        ),
        rows,
      );
    const groups = SHAPES.map((name, s): [string, number, number] => {
      let u = 0,
        v = 0,
        n = 0;
      model.exam.forEach(([, k], i) => {
        if (k === s) {
          u += all[i * K];
          v += K > 1 ? all[i * K + 1] : 0;
          n++;
        }
      });
      return [name, spot(u / n, ends[0]), K > 1 ? spot(v / n, ends[1]) : 0];
    });
    return { used, redrawn, sheet, rows, groups, at: [spot(used[0], ends[0]), K > 1 ? spot(used[1], ends[1]) : 0] as [number, number] };
  }, [model, picture, place, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const machine = useMemo(
    () =>
      scene && {
        tiles: [
          [-1, -3, "Your drawing"],
          [-2, 3, "Redrawn"],
        ].map(([id, x, name], i) => ({
          id: id as number,
          x: x as number,
          y: 1.5,
          w: 3.3,
          cols: SIDE,
          rows: SIDE,
          stage: i * 5,
          name: name as string,
        })),
        values: [picture, scene.redrawn],
        links: [],
        signs: [
          { text: place ? "Not in use" : "Your drawing", x: -3, y: 3.65, size: 0.55, look: "faint" as const },
          { text: "Redrawn", x: 3, y: 3.65, size: 0.55, look: "faint" as const },
        ],
        bars: [],
      },
    [scene, picture, place],
  );
  const score = (n: number) => seen(`${n} number${n > 1 ? "s" : ""}`),
    told = scene ? scene.used.map(minus).join(", ") : "",
    label = `A drawing squeezed into ${code} numbers, a map of what every code draws, and the picture redrawn. The code is ${told}.`,
    two = score(2),
    eight = score(8);
  const move = (d: number, v: number) =>
    setPlace((p) => {
      const q = [...(p ?? scene!.at)].map((x) => Math.max(-0.5, Math.min(0.5, x)));
      q[d] = v;
      return q;
    });
  return (
    <>
      {device &&
        scene &&
        machine &&
        (device.gl ? (
          <Stage size={[-4.7, LOW - 0.1, 4.4, 4.7, 3.8, -BACK]} side={0.3} tilt={0.56} room={room} still={device.still} label={label}>
            <group position={[0, 0, -BACK]}>
              <MachineView machine={machine} beat={picture} still={device.still} onTap={() => setPlace(null)} />
            </group>
            <Ground
              sheet={scene.sheet}
              rows={scene.rows}
              at={scene.at}
              groups={scene.groups}
              still={device.still}
              onTap={(x, y) => setPlace([x, y])}
            />
          </Stage>
        ) : (
          <Flat
            size={[-4.8, -9.2, 4.8, 4.1]}
            room={room}
            label={label}
            onTap={(x, y) => {
              const v = (y + 4.7) / MAP;
              if (Math.abs(x) < MAP / 2 && Math.abs(v) < 0.5) setPlace([x / MAP, scene.rows > 1 ? v : 0]);
            }}
            draw={(c) => {
              drawMachine(c, machine);
              const deep = (MAP * scene.rows) / ACROSS;
              c.save();
              c.translate(0, -4.7);
              c.scale(1, -1);
              c.imageSmoothingEnabled = false;
              c.drawImage(scene.sheet, -MAP / 2, -deep / 2, MAP, deep);
              c.restore();
              c.strokeStyle = DARK;
              c.lineWidth = 0.07;
              c.beginPath();
              c.arc(scene.at[0] * MAP, -4.7 + scene.at[1] * deep, 0.4, 0, 7);
              c.stroke();
            }}
          />
        ))}
      <Card
        card={card}
        title="Squeeze a drawing into two numbers"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                The floor is a map of codes. Each small picture is what the network draws from that place. Names mark the average place of
                each shape.
              </p>
              {code === 8 && <p>With 8 numbers the map shows the first two. The other six stay as they are for your drawing.</p>}
              <p>
                &ldquo;Similar codes close&rdquo; is the variational rule from{" "}
                <a href="https://arxiv.org/abs/1312.6114">Kingma and Welling, 2013</a>: blur each code a little while learning, and pull all
                codes towards the middle.
              </p>
              <p>The score is shared ink divided by all ink, over 100 drawings it has not practised on.</p>
            </details>
          </>
        }
        tries={[
          { say: "Draw a shape. The network must describe it in 2 numbers, then redraw it from those alone.", done: drew && right > 0.6 },
          { say: "Every place on the map is a code. Tap one and see what it draws.", done: place !== null },
          {
            say: "Let it use 8 numbers and learn again.",
            done: code === 8 && !close && done && !!two,
            guess: {
              ask: "What if it may use 8 numbers instead of 2?",
              options: ["Much better copies", "About the same"],
              right: (eight?.right ?? 0) - (two?.right ?? 0) > 0.05 ? 0 : 1,
            },
            result: `${percent(two?.right ?? 0)} of the ink matched with 2 numbers${two?.full ? "" : " when you moved on"}, ${percent(eight?.right ?? 0)} with 8.`,
          },
          {
            say: "Go back to 2 numbers and turn on “Similar codes close”. Watch the map rearrange itself.",
            done: close && code === 2 && done,
          },
        ]}
      >
        <div
          className="draw"
          onPointerUp={(e) => {
            if (lines.length && (e.target as HTMLElement).tagName === "CANVAS") setDrew(true);
          }}
        >
          <Pad
            lines={lines}
            label="Drawing area"
            onDraw={(l) => {
              setLines(l);
              setPlace(null);
            }}
          />
          <div>
            <p className="walk-result">
              {place ? "Chosen code" : "Your code"}: {told}
            </p>
            <div role="group" className="chips" aria-label="Draw one for me">
              {SHAPES.map((s, k) => (
                <button
                  key={s}
                  onClick={() => {
                    setLines(scribble(k, luck.current).map((l) => l.map(([x, y]) => [x * 0.62, y * 0.62])));
                    setPlace(null);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Progress right={right} rounds={rounds} done={done} early={early} what="of the ink matches, on new drawings" />
        <Chips
          name="Numbers it may use"
          items={CODES}
          on={(i) => CODES[i] === code}
          pick={(i) => {
            setCode(CODES[i]);
            setPlace(null);
          }}
        />
        <Chips
          name="Similar codes close"
          items={["Off", "On"]}
          on={(i) => !!i === close}
          pick={(i) => {
            setClose(!!i);
            setPlace(null);
          }}
        />
        {scene &&
          range(Math.min(2, code)).map((d) => (
            <Slide
              key={d}
              name={d ? "Second number" : "First number"}
              small={minus(scene.used[d] ?? 0)}
              low={-0.5}
              high={0.5}
              step={0.01}
              value={Math.max(-0.5, Math.min(0.5, scene.at[d]))}
              on={(v) => move(d, v)}
            />
          ))}
        {place && (
          <button className="link" onClick={() => setPlace(null)}>
            Back to my drawing
          </button>
        )}
      </Card>
    </>
  );
}

// ---------- Down, across and up again ----------
const blob = (gap: number, size = 0.62): Line =>
  range(41 - gap).map((i) => {
    const a = (i * Math.PI) / 20 - 0.6,
      r = size * (1 + 0.16 * Math.sin(3 * a) + 0.08 * Math.cos(5 * a));
    return [r * Math.cos(a), r * Math.sin(a)];
  });
const LOOPS: [string, Line[]][] = [
  ["Loop", [blob(0)]],
  ["Loop with a gap", [blob(7)]],
  [
    "Two loops",
    [
      blob(0, 0.34).map(([x, y]): [number, number] => [x - 0.48, y - 0.3]),
      blob(0, 0.34).map(([x, y]): [number, number] => [x + 0.45, y + 0.35]),
    ],
  ],
  ["Loop in a loop", [blob(0, 0.75), blob(0, 0.3)]],
  [
    "Cross",
    [
      [
        [-0.6, -0.6],
        [0.6, 0.6],
      ],
      [
        [0.6, -0.6],
        [-0.6, 0.6],
      ],
    ],
  ],
];
const makeFills = (s: Valley) => new Fills(s),
  LEVELS = [1, 2, 3];
export function Colouring({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [levels, setLevels] = useKept("levels", 3, one(LEVELS)),
    [shortcuts, setShortcuts] = useKept("shortcuts", true, flag),
    [lines, setLines] = useKept("drawing", LOOPS[0][1], readLines, packLines),
    [off, setOff] = useKept<ReadonlySet<number>>(
      "off",
      new Set(),
      (v) => {
        const ids = many(700)(v);
        return ids && new Set(ids);
      },
      (s) => (s.size ? [...s] : undefined),
    ),
    [picked, setPicked] = useState<number>(),
    [drew, setDrew] = useState(false);
  const picture = useMemo(() => trail(lines), [lines]),
    set = useMemo(() => ({ levels, shortcuts }), [levels, shortcuts]),
    { model, right, rounds, done, early, tick, runs, seen } = useLesson(
      "fills",
      set,
      makeFills,
      `${levels} level${levels > 1 ? "s" : ""}, ${shortcuts ? "shortcuts" : "no shortcuts"}`,
    );
  const scene = useMemo(() => model && filling(model, picture, off), [model, picture, off, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useMemo(() => (model && done && off.size ? model.test(off) : right), [model, done, off, right]),
    change = (f: () => void) => {
      f();
      setOff(new Set());
      setPicked(undefined);
    },
    tap = (id: number) => setPicked((p) => (p === id || id < 0 ? undefined : id));
  const count = useMemo(() => {
    const want = inside(picture),
      c = { want: 0, hit: 0, extra: 0 };
    want.forEach((w, i) => {
      const f = (scene?.filled[i] ?? 0) > 0.5;
      if (w) {
        c.want++;
        if (f) c.hit++;
      } else if (f) c.extra++;
    });
    return c;
  }, [picture, scene]);
  const dots = (n: number) => `${n} dot${n === 1 ? "" : "s"}`,
    said = !lines.length
      ? "Nothing drawn yet."
      : count.want
        ? `It filled ${count.hit} of the ${dots(count.want)} inside, and ${count.extra} outside.`
        : `Nothing is closed off here, so it should fill nothing. It filled ${dots(count.extra)}.`,
    before = seen(`${levels} level${levels > 1 ? "s" : ""}, shortcuts`);
  const L = model?.set.levels ?? levels,
    end = L * 2.35 + 2;
  return (
    <>
      {device &&
        scene &&
        (device.gl ? (
          <Stage
            size={[-end, -L * 2.5 - 1.3, 0, end, 6.9, 0.4]}
            side={-0.26}
            tilt={0.12}
            room={room}
            still={device.still}
            label={`A U-Net. ${said}`}
          >
            <MachineView machine={scene.machine} beat={picture} still={device.still} picked={picked} off={off} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-end, -L * 2.5 - 1.3, end, 6.9]}
            room={room}
            label={`A U-Net. ${said}`}
            draw={(c) => drawMachine(c, scene.machine, picked)}
            onTap={(x, y) => {
              const id = tileAt(scene.machine, x, y);
              if (id !== undefined) tap(id);
            }}
          />
        ))}
      <Card
        card={card}
        title="Colour inside the lines"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                Going down, the picture is halved at each level, so each dot sees more of the whole. Going up, it grows back. Shortcuts
                carry the fine detail straight across.
              </p>
              <p>
                The right answer comes from a strict rule: a dot is inside if no path leads from it to the edge without crossing a line.
              </p>
              <p>The score is dots rightly filled, divided by all dots that were filled or should have been, over 40 new pictures.</p>
            </details>
          </>
        }
        tries={[
          {
            say: "Draw a closed loop. The network must colour only the inside.",
            done: drew && right > 0.8 && count.want > 0,
            result: said,
          },
          {
            say: "Now draw a loop, but leave a gap in it.",
            done: drew && right > 0.8 && !!lines.length && !count.want,
            guess: {
              ask: "What if the loop has a gap? Will it leave it empty?",
              options: ["Yes, empty", "No, it fills some"],
              right: count.extra > 3 ? 1 : 0,
            },
            result: `It filled ${dots(count.extra)}. The strict rule says none.`,
          },
          {
            say: "Switch the shortcuts off and let it learn again.",
            done: !shortcuts && done && !!before,
            guess: {
              ask: "What if we remove the shortcuts across the valley?",
              options: ["Worse", "About the same"],
              right: (before?.right ?? 0) - right > 0.05 ? 0 : 1,
            },
            result: `${percent(before?.right ?? 0)} with shortcuts${before?.full ? "" : " when you moved on"}, ${percent(right)} without.`,
          },
          {
            say: "Turn them back on, and give it only 1 level.",
            done: shortcuts && levels === 1 && done,
            result: `With 1 level it got ${percent(right)}.`,
          },
        ]}
      >
        <div
          className="draw"
          onPointerUp={(e) => {
            if (lines.length && (e.target as HTMLElement).tagName === "CANVAS") setDrew(true);
          }}
        >
          <Pad lines={lines} label="Drawing area" onDraw={setLines} />
          <div>
            <p className="walk-result" aria-live="polite">
              {said}
            </p>
            <div role="group" className="chips" aria-label="Draw one for me">
              {LOOPS.map(([n, l]) => (
                <button
                  key={n}
                  aria-pressed={lines === l}
                  onClick={() => {
                    setLines(l);
                    setDrew(true);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
        {picked !== undefined && (
          <div className="picked">
            <p>
              <b>
                Stage {Math.floor(picked / 100) + 1}, sheet {(picked % 100) + 1}
              </b>
              . {off.has(picked) ? "Switched off." : "Darker dots respond more."}
            </p>
            <button
              className="link"
              onClick={() =>
                setOff((o) => {
                  const n = new Set(o);
                  if (!n.delete(picked)) n.add(picked);
                  return n;
                })
              }
            >
              {off.has(picked) ? "Switch it on" : "Switch it off"}
            </button>
          </div>
        )}
        <Progress
          right={now}
          rounds={rounds}
          done={done}
          early={early}
          what={off.size && done ? `right, with ${off.size} sheet${off.size > 1 ? "s" : ""} off` : "right, on new pictures"}
        />
        <Chips name="Levels down" items={LEVELS} on={(i) => LEVELS[i] === levels} pick={(i) => change(() => setLevels(LEVELS[i]))} />
        <Chips name="Shortcuts across" items={["Off", "On"]} on={(i) => !!i === shortcuts} pick={(i) => change(() => setShortcuts(!!i))} />
      </Card>
    </>
  );
}

// ---------- People who listen to their friends ----------
const N = CLUB.size,
  SIDES = ["A", "B"],
  DEPTHS = [0, 1, 2, 3, 8],
  makeListens = (s: Friends) => new Listens(s);
/** Friends pull together and everyone else pushes apart, until the group settles. */
const PLACES = (() => {
  const r = seeded(11),
    p = range(N).map(() => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(5)),
    d = new THREE.Vector3();
  for (let k = 0; k < 500; k++) {
    const move = p.map((v) => v.clone().multiplyScalar(-0.02)),
      heat = 0.5 * (1 - k / 500);
    for (let a = 0; a < N; a++)
      for (let b = 0; b < a; b++) {
        d.subVectors(p[a], p[b]);
        const f = 0.35 / (d.lengthSq() + 0.05);
        move[a].addScaledVector(d, f);
        move[b].addScaledVector(d, -f);
      }
    for (const [a, b] of CLUB.links) {
      d.subVectors(p[a], p[b]).multiplyScalar(0.09);
      move[a].sub(d);
      move[b].add(d);
    }
    p.forEach((v, i) => v.add(move[i].clampLength(0, heat)));
  }
  // Turned so the two leaders sit left and right, where the split is easiest to see.
  const axis = new THREE.Vector3().subVectors(p[N - 1], p[0]).normalize(),
    q = new THREE.Quaternion().setFromUnitVectors(axis, new THREE.Vector3(1, 0, 0));
  p.forEach((v) => v.applyQuaternion(q));
  const box = new THREE.Box3().setFromPoints(p),
    middle = box.getCenter(new THREE.Vector3()),
    size = box.getSize(new THREE.Vector3());
  return p.map((v) =>
    v
      .sub(middle)
      .divide(size)
      .multiply(new THREE.Vector3(9.4, 6.8, 5)),
  );
})();
function People({
  lean,
  set,
  picked,
  heard,
  still,
  onTap,
}: {
  lean: Float32Array;
  set: Friends;
  picked?: number;
  heard?: Float32Array;
  still: boolean;
  onTap: (i: number) => void;
}) {
  const people = useRef<THREE.InstancedMesh>(null!),
    edges = useRef<THREE.InstancedMesh>(null!),
    lines = useRef<THREE.InstancedMesh>(null!),
    now = useRef({ lean: Float32Array.from(lean), size: new Float32Array(N) }),
    ties = useMemo(() => linked(set.changed), [set.changed]);
  useEffect(() => {
    const o = new THREE.Object3D(),
      up = new THREE.Vector3(0, 1, 0),
      way = new THREE.Vector3(),
      ink = new THREE.Color();
    ties.forEach(([a, b], i) => {
      way.subVectors(PLACES[b], PLACES[a]);
      o.position.addVectors(PLACES[a], PLACES[b]).multiplyScalar(0.5);
      const mine = picked === a || picked === b,
        fresh = set.changed.includes(a * 100 + b),
        w = mine || fresh ? 0.045 : 0.018;
      o.scale.set(w, way.length(), w);
      o.quaternion.setFromUnitVectors(up, way.normalize());
      o.updateMatrix();
      lines.current.setMatrixAt(i, o.matrix);
      lines.current.setColorAt(i, ink.set(mine || fresh ? DARK : MID));
    });
    lines.current.count = ties.length;
    lines.current.instanceMatrix.needsUpdate = true;
    if (lines.current.instanceColor) lines.current.instanceColor.needsUpdate = true;
  }, [ties, picked, set.changed]);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.05)),
      o = new THREE.Object3D(),
      a = new THREE.Color(DARK),
      b = new THREE.Color(LIGHT),
      ink = new THREE.Color(),
      most = heard ? Math.max(...heard) : 1;
    for (let i = 0; i < N; i++) {
      const size = heard ? 0.09 + 0.34 * Math.sqrt(heard[i] / most) : set.told.includes(i) ? 0.32 : 0.22;
      now.current.lean[i] += (lean[i] - now.current.lean[i]) * k;
      now.current.size[i] += (size - now.current.size[i]) * k;
      o.position.copy(PLACES[i]);
      o.scale.setScalar(now.current.size[i]);
      o.updateMatrix();
      people.current.setMatrixAt(i, o.matrix);
      people.current.setColorAt(i, ink.lerpColors(a, b, now.current.lean[i]));
      o.scale.setScalar(now.current.size[i] + (i === picked ? 0.09 : 0.03));
      o.updateMatrix();
      edges.current.setMatrixAt(i, o.matrix);
    }
    people.current.instanceMatrix.needsUpdate = edges.current.instanceMatrix.needsUpdate = true;
    if (people.current.instanceColor) people.current.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={lines} args={[undefined, undefined, 160]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={people} args={[undefined, undefined, N]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={edges} args={[undefined, undefined, N]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshBasicMaterial color={DARK} side={THREE.BackSide} toneMapped={false} />
      </instancedMesh>
      {PLACES.map((p, i) => (
        <mesh
          key={i}
          position={p}
          onClick={(e) => {
            if (tapped(e)) {
              e.stopPropagation();
              onTap(i);
            }
          }}
          onPointerOver={hand(true)}
          onPointerOut={hand(false)}
        >
          <sphereGeometry args={[0.42, 8, 6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {PLACES.map((p, i) => {
        const told = set.told.includes(i),
          wrong = !told && +(lean[i] > 0.5) !== CLUB.side[i];
        return told || wrong ? (
          <Word
            key={i}
            up
            sign={{ text: told ? `Told: ${SIDES[CLUB.side[i]]}` : "Wrong", x: p.x, y: p.y + 0.62, size: 0.38, look: told ? "lit" : "box" }}
            z={p.z}
          />
        ) : null;
      })}
    </>
  );
}
export function Club({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [layers, setLayers] = useKept("layers", 2, one(DEPTHS)),
    [told, setTold] = useKept("told", [0, N - 1], (v) => {
      const t = many(N)(v);
      return t?.length ? t : undefined;
    }),
    [changed, setChanged] = useKept("changed", [] as number[], (v) => {
      const c = many(N * 100)(v);
      return c?.every((x) => x % 100 < N && Math.floor(x / 100) < x % 100) ? c : undefined;
    }),
    [picked, setPicked] = useState<number>(),
    [joining, setJoining] = useState(false),
    [looked, setLooked] = useState(false),
    usual = useRef<Float32Array>(null);
  const set = useMemo(() => ({ layers, told, changed }), [layers, told, changed]),
    name = [
      `${layers} layer${layers === 1 ? "" : "s"}`,
      `${told.length} told`,
      changed.length && `${changed.length} link${changed.length > 1 ? "s" : ""} changed`,
    ]
      .filter(Boolean)
      .join(", "),
    { model, right, rounds, done, early, tick, runs } = useLesson("listens", set, makeListens, name);
  const lean = useMemo(() => model?.leaning(), [model, tick]),
    heard = useMemo(() => (model && picked !== undefined ? model.heard(picked) : undefined), [model, picked]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (done && !changed.length && lean && layers) usual.current = lean;
  }, [done, changed, lean, layers]);
  const moved = done && changed.length && usual.current && lean ? range(N).filter((i) => lean[i] > 0.5 !== usual.current![i] > 0.5) : [],
    side = (i: number) => SIDES[+(lean![i] > 0.5)],
    sure = (i: number) => percent(Math.max(lean![i], 1 - lean![i])),
    rest = N - told.length;
  const tap = (i: number) => {
    if (joining && picked !== undefined && picked !== i) {
      const id = Math.min(i, picked) * 100 + Math.max(i, picked);
      setChanged((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
      setJoining(false);
    } else {
      setPicked((p) => (p === i ? undefined : i));
      setJoining(false);
      setLooked(true);
    }
  };
  const ties = useMemo(() => linked(changed), [changed]),
    friends = picked === undefined ? 0 : ties.filter((l) => l.includes(picked)).length,
    label = `A friendship network of ${N} people. The network places ${percent(right)} of the others on the right side.`;
  return (
    <>
      {device &&
        model &&
        lean &&
        (device.gl ? (
          <Stage size={[-5, -3.6, 2.2, 5, 4, -2.2]} side={0.25} tilt={0.18} room={room} still={device.still} label={label}>
            <People lean={lean} set={set} picked={picked} heard={heard} still={device.still} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-5.2, -3.9, 5.2, 4.3]}
            room={room}
            label={label}
            onTap={(x, y) => {
              const i = range(N).sort(
                (a, b) => Math.hypot(PLACES[a].x - x, PLACES[a].y - y) - Math.hypot(PLACES[b].x - x, PLACES[b].y - y),
              )[0];
              if (Math.hypot(PLACES[i].x - x, PLACES[i].y - y) < 0.5) tap(i);
            }}
            draw={(c) => {
              if (!lean) return;
              for (const [a, b] of ties) {
                c.strokeStyle = picked === a || picked === b ? DARK : MID;
                c.lineWidth = 0.03;
                c.beginPath();
                c.moveTo(PLACES[a].x, PLACES[a].y);
                c.lineTo(PLACES[b].x, PLACES[b].y);
                c.stroke();
              }
              const most = heard ? Math.max(...heard) : 1;
              PLACES.forEach((p, i) => {
                c.fillStyle = shade(1 - lean[i]);
                if (lean[i] > 0.5) c.fillStyle = LIGHT;
                c.strokeStyle = DARK;
                c.lineWidth = i === picked ? 0.1 : 0.03;
                c.beginPath();
                c.arc(p.x, p.y, heard ? 0.08 + 0.26 * Math.sqrt(heard[i] / most) : 0.2, 0, 7);
                c.fill();
                c.stroke();
                const t = told.includes(i);
                if (t || +(lean[i] > 0.5) !== CLUB.side[i])
                  write(c, {
                    text: t ? `Told: ${SIDES[CLUB.side[i]]}` : "Wrong",
                    x: p.x,
                    y: p.y + 0.5,
                    size: 0.32,
                    look: t ? "lit" : "box",
                  });
              });
            }}
          />
        ))}
      <Card
        card={card}
        title="Who sides with whom?"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ layers }} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                Real data: the friendships in a karate club that split in two, recorded by Wayne Zachary in 1977. The network is told which
                side a few people took, and works out the rest from who knows whom.
              </p>
              <p>
                In each layer, everyone averages what they know with what their friends know. The rule is from{" "}
                <a href="https://arxiv.org/abs/1609.02907">Kipf and Welling, 2016</a>.
              </p>
              <p>
                When you pick a person, sizes show how much of what reaches them comes from each other person. Links you change are your own
                experiment, not part of the record.
              </p>
            </details>
          </>
        }
        tries={[
          {
            say: `These are real people in a club that split in two. The network is told the side of ${told.length === 1 ? "one person" : `${told.length} people`}. Tap anyone to see whom they hear from.`,
            done: looked,
          },
          {
            say: "Set the layers to 0, so nobody listens to friends.",
            done: layers === 0 && done,
            guess: {
              ask: "What if nobody listens to their friends? How many will it place right?",
              options: ["Nearly everyone", "About half"],
              right: right > 0.7 ? 0 : 1,
            },
            result: `It placed ${percent(right)} of the others right.`,
          },
          {
            say: "Go back to 2 layers. Then pick a person and change their friendships until someone switches sides.",
            done: layers > 0 && moved.length > 0,
            result: `${moved.length === 1 ? "1 person" : `${moved.length} people`} changed sides.`,
          },
          {
            say: "Pick someone marked “Wrong” and tell the network their real side.",
            done: layers > 0 && told.length > 2 && done,
            result: `It now places ${percent(right)} of the other ${rest} right.`,
          },
        ]}
      >
        <p className="legend">
          <span>
            <i className="dot-forged" />
            Side A
          </span>
          <span>
            <i className="dot-side-b" />
            Side B
          </span>
          <span>In between: not sure</span>
        </p>
        <Progress right={right} rounds={rounds} done={done} early={early} what={`of the other ${rest} people placed right`} />
        <label className="pick">
          Person
          <select
            value={picked ?? ""}
            onChange={(e) => {
              setPicked(e.target.value === "" ? undefined : +e.target.value);
              setJoining(false);
              setLooked(true);
            }}
          >
            <option value="">Nobody picked</option>
            {range(N).map((i) => (
              <option key={i} value={i}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        {picked !== undefined && lean && (
          <>
            <p>
              <b>Person {picked + 1}</b>, {friends} friend{friends === 1 ? "" : "s"}. The network says side {side(picked)}, {sure(picked)}{" "}
              sure. In the end they took side {SIDES[CLUB.side[picked]]}.
            </p>
            <div className="row">
              <button className="button" aria-pressed={joining} onClick={() => setJoining(!joining)}>
                {joining ? "Now tap another person" : "Add or cut a friendship"}
              </button>
              <button
                className="link"
                disabled={told.length === 1 && told.includes(picked)}
                onClick={() => setTold((t) => (t.includes(picked) ? t.filter((x) => x !== picked) : [...t, picked]))}
              >
                {told.includes(picked) ? "Stop telling their side" : "Tell it their side"}
              </button>
            </div>
            {joining && (
              <label className="pick">
                Or choose
                <select value="" onChange={(e) => tap(+e.target.value)}>
                  <option value="" disabled>
                    Another person
                  </option>
                  {range(N)
                    .filter((i) => i !== picked)
                    .map((i) => (
                      <option key={i} value={i}>
                        {i + 1}
                        {ties.some((l) => l.includes(i) && l.includes(picked)) ? ", friend" : ""}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </>
        )}
        <Chips name="Layers of listening" items={DEPTHS} on={(i) => DEPTHS[i] === layers} pick={(i) => setLayers(DEPTHS[i])} />
        {(changed.length > 0 || told.length !== 2 || !told.includes(0) || !told.includes(N - 1)) && (
          <button
            className="link"
            onClick={() => {
              setChanged([]);
              setTold([0, N - 1]);
            }}
          >
            Back to the real club
          </button>
        )}
      </Card>
    </>
  );
}
