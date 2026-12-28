"use client";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { apart, begin, build, LIMIT, type Parts, SIZE, solvable, trial, turn, type World } from "../lib/agent";
import {
  centred,
  GRID,
  LETTERS,
  LONG,
  REACH,
  Reads,
  scribble,
  Sees,
  type Setup,
  SHAPES,
  SHEET,
  sketch,
  solve,
  TASKS,
  TIMES,
} from "../lib/live";
import type { Duel, Return, Walks } from "../lib/live.worker";
import { likes, reading as readingScene, seeing } from "../lib/machines";
import type { Kind } from "../lib/read-paper";
import { flag, type Line, letters, many, one, pack, packLines, readLines, whole } from "../lib/share";
import { seeded } from "../lib/tensor";
import { drawMachine, Flat, MachineView, shade, Stage, tapped, tileAt, Word, write } from "./Stage";
import { DARK, GREY, LIGHT, MID, PALE } from "../lib/scene";
import {
  Card,
  Chips,
  COPY,
  nearest,
  Pad,
  Paper,
  percent,
  Progress,
  type Props,
  type Run,
  Runs,
  Shared,
  useDevice,
  useKept,
  useLesson,
  useRoom,
  range,
} from "./PlayParts";
import { Club, Colouring, Memory, Squeezing } from "./PlayMore";
import { Bending, Experts, Recalling, Shrinking, Trying, WordMap } from "./PlayNew";
import { Caching, Electing, Finding, Keeping, Multiplying, Packing, Queueing, Serving, Sharing, Splitting } from "./PlaySys";

/** Parts the visitor switched off. */
const useOff = (top: number) =>
  useKept<ReadonlySet<number>>(
    "off",
    new Set(),
    (v) => {
      const ids = many(top)(v);
      return ids && new Set(ids);
    },
    (s) => (s.size ? [...s] : undefined),
  );
const makeSees = (s: Setup) => new Sees(s),
  makeReads = (s: Setup) => new Reads(s);
const EXAMS = () => {
  const r = seeded(31);
  return Array.from({ length: 25 }, (_, i): [Float32Array<ArrayBuffer>, number] => [sketch(scribble(i % 5, r)), i % 5]);
};
/** A ready-made drawing, kept inside the drawing area. */
const sample = (kind: number, rnd: () => number) =>
  scribble(kind, rnd).map((l) => l.map(([x, y]): [number, number] => [x * 0.62, y * 0.62]));
function Eye({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    LAYERS = [1, 2, 4, 8];
  const [layers, setLayers] = useKept("layers", () => Math.min(4, nearest(LAYERS, reading?.found.layers[0]?.value) ?? 4), one(LAYERS)),
    [shortcuts, setShortcuts] = useKept("shortcuts", !!reading?.shortcuts, flag),
    [off, setOff] = useOff(800),
    [picked, setPicked] = useState<number>();
  const luck = useRef(seeded(12)),
    [lines, setLines] = useKept("drawing", () => sample(2, seeded(4)), readLines, packLines),
    [drew, setDrew] = useState(false),
    picture = useMemo(() => sketch(lines), [lines]),
    exams = useMemo(EXAMS, []);
  const set = useMemo(() => ({ layers, heads: 1, shortcuts, order: true, task: 0 }), [layers, shortcuts]),
    { model, right, rounds, done, early, runs, tick } = useLesson(
      "sees",
      set,
      makeSees,
      `${layers} layer${layers > 1 ? "s" : ""}${shortcuts ? ", shortcuts" : ""}`,
    );
  const scene = useMemo(() => model && seeing(model, picture, off, picked), [model, picture, off, picked, tick]);
  const change = (f: () => void) => {
    f();
    setOff(new Set());
    setPicked(undefined);
  };
  const like = useMemo(
    () => (model && picked !== undefined && picked >= 0 && picked < layers * 100 ? likes(model, picked, exams) : undefined),
    [model, picked, done, exams, layers],
  );
  const now = useMemo(() => (model && done && off.size ? model.test(off) : right), [model, done, off, right]);
  const broken = !!(model && off.size && scene && seeing(model, picture, new Set()).answer !== scene.answer);
  const tap = (id: number) => setPicked((p) => (p === id || id < 0 ? undefined : id)),
    empty = !lines.length;
  const said =
    scene && !empty
      ? `${scene.sure > 0.8 ? "It says" : "It guesses"} ${SHAPES[scene.answer].toLowerCase()}, ${percent(scene.sure)} sure.`
      : "Nothing drawn yet.";
  const w = 3.5 + (layers - 1) * (layers > 4 ? 1.75 : 2.2),
    shiftX = -(w + 3) / 2;
  const size: [number, number, number, number, number, number] = [-1.9 + shiftX, -5.4, 0, w + 4.9 + shiftX, 4.8, 0.4];
  return (
    <>
      {device &&
        scene &&
        (device.gl ? (
          <Stage size={size} side={-0.32} tilt={0.12} room={room} still={device.still} label={`A picture network. ${said}`}>
            <group position={[shiftX, 0, 0]}>
              <MachineView machine={scene.machine} beat={picture} still={device.still} picked={picked} off={off} onTap={tap} />
            </group>
          </Stage>
        ) : (
          <Flat
            size={[-1.9, -5.4, w + 4.9, 4.8]}
            room={room}
            label={`A picture network. ${said}`}
            draw={(c) => drawMachine(c, scene.machine, picked)}
            onTap={(x, y) => {
              const id = tileAt(scene.machine, x, y);
              if (id !== undefined) tap(id);
            }}
          />
        ))}
      <Card
        card={card}
        title="Draw a shape. Watch it look."
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ layers }} />
          </>
        }
        tries={[
          { say: "Draw a circle, square, triangle, cross or zigzag.", done: drew },
          { say: "Tap any small square in the model. It is a detector, and it responds to one kind of mark.", done: picked !== undefined },
          {
            say: "Switch detectors off until it gets your drawing wrong.",
            done: broken,
            result: scene && `Now it calls your drawing a ${SHAPES[scene.answer].toLowerCase()}.`,
          },
          {
            say: "Give it only 1 layer and let it learn again.",
            done: layers === 1 && done,
            guess: {
              ask: "What if it has only 1 layer? Will it still tell the shapes apart?",
              options: ["Nearly always", "Often wrong"],
              right: right > 0.9 ? 0 : 1,
            },
            result: `With 1 layer it got ${percent(right)} right. Guessing gives 20%.`,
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
              {SHAPES.map((s, k) => (
                <button key={s} onClick={() => setLines(sample(k, luck.current))}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
        {picked !== undefined && picked >= 0 ? (
          <div className="picked">
            <p>
              <b>
                Layer {Math.floor(picked / 100) + 1}, detector {(picked % 100) + 1}
              </b>
              .{" "}
              {off.has(picked)
                ? "Switched off."
                : like
                  ? like.share > 0.3
                    ? `Responds most to a ${SHAPES[like.shape].toLowerCase()}.`
                    : "Responds to all the shapes about equally."
                  : "It stays blank for every shape."}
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
        ) : null}
        <Progress
          right={now}
          rounds={rounds}
          done={done}
          early={early}
          what={
            off.size && done
              ? `of 100 new drawings right, with ${off.size} detector${off.size > 1 ? "s" : ""} off`
              : "of 100 new drawings right"
          }
        />
        <Chips name="Layers" items={LAYERS} on={(i) => LAYERS[i] === layers} pick={(i) => change(() => setLayers(LAYERS[i]))} />
        <Chips name="Shortcuts" items={["Off", "On"]} on={(i) => !!i === shortcuts} pick={(i) => change(() => setShortcuts(!!i))} />
      </Card>
    </>
  );
}

function Letters({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    HEADS = [1, 2, 4],
    LAYERS = [1, 2, 3, 4];
  const [layers, setLayers] = useKept("layers", () => Math.min(2, reading?.found.layers[0]?.value ?? 2), one(LAYERS)),
    [heads, setHeads] = useKept("heads", () => Math.min(2, nearest(HEADS, reading?.found.heads[0]?.value) ?? 2), one(HEADS)),
    [shortcuts, setShortcuts] = useKept("shortcuts", true, flag),
    [order, setOrder] = useKept("order", true, flag),
    [task, setTask] = useKept("task", 0, whole(TASKS.length));
  const [typed, setTyped] = useKept("letters", "BADCGE", letters(LETTERS, LONG)),
    [edited, setEdited] = useState(false),
    [off, setOff] = useOff(400),
    [picked, setPicked] = useState<number>(),
    word = useMemo(() => Array.from({ length: LONG }, (_, i) => Math.max(0, LETTERS.indexOf(typed[i] ?? "A"))), [typed]),
    want = useMemo(() => solve(word, task), [word, task]);
  const set = useMemo(() => ({ layers, heads, shortcuts, order, task }), [layers, heads, shortcuts, order, task]),
    name = [
      `${layers} layer${layers > 1 ? "s" : ""}`,
      `${heads} head${heads > 1 ? "s" : ""}`,
      !order && "no order",
      !shortcuts && "no shortcuts",
      task === 1 && "sorting",
      task === 2 && "shifting",
    ]
      .filter(Boolean)
      .join(", ");
  const { model, right, rounds, done, early, tick, runs } = useLesson("reads", set, makeReads, name),
    scene = useMemo(() => model && readingScene(model, word, solve(word, model.set.task), off, picked), [model, word, off, picked, tick]);
  // Without the order, or 4 deep without shortcuts, the score stops moving by round 100 (measured to 700), so nobody has to wait for the end.
  const settled = done || rounds >= 200;
  const now = useMemo(() => (model && done && off.size ? model.test(off) : right), [model, done, off, right]),
    change = (f: () => void) => {
      f();
      setOff(new Set());
      setPicked(undefined);
    };
  const tap = (id: number) => setPicked((p) => (p === id ? undefined : id)),
    all = Array.from({ length: layers * heads }, (_, i) => Math.floor(i / heads) * 100 + (i % heads)),
    h = ((model?.set.layers ?? layers) * 2.3) / 2 + 1.7;
  const said = scene?.said.map((k) => LETTERS[k]).join("") ?? "",
    ok = scene?.said.every((k, i) => k === want[i]);
  return (
    <>
      {device &&
        scene &&
        (device.gl ? (
          <Stage
            size={[-5.8, -h, 0, 5.8, h, 0.4]}
            side={0.3}
            tilt={0.1}
            room={room}
            still={device.still}
            label={`A Transformer. ${typed} goes in and ${said} comes out.`}
          >
            <MachineView machine={scene.machine} beat={typed} still={device.still} picked={picked} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-5.8, -h, 5.8, h]}
            room={room}
            label={`A Transformer. ${typed} goes in and ${said} comes out.`}
            draw={(c) => drawMachine(c, scene.machine, picked)}
            onTap={(x, y) => {
              const id = tileAt(scene.machine, x, y);
              if (id !== undefined) tap(id);
            }}
          />
        ))}
      <Card
        card={card}
        title="Letters looking at letters"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ layers, heads, width: 32 }} />
          </>
        }
        tries={[
          {
            say: "Your letters go in at the bottom. The lines show which letter looks at which. Type your own, using A to H.",
            done: edited,
          },
          { say: "Tap a block in the model to follow just that letter.", done: picked !== undefined },
          {
            say: "Turn off “Knows the order” and let it learn to write backwards again.",
            done: !order && task === 0 && settled,
            guess: {
              ask: "What if it can’t tell which letter comes first? Can it still write a word backwards?",
              options: ["Yes", "No"],
              right: right > 0.9 ? 0 : 1,
            },
            result: `After ${rounds} rounds it got ${percent(right)} of letters right. Guessing gives about 13%.`,
          },
          {
            say: "Turn that back on. Now try 4 layers without shortcuts.",
            done: layers === 4 && !shortcuts && order && task === 0 && settled,
            guess: {
              ask: "What about 4 layers, but no shortcuts between them?",
              options: ["It still learns", "It gets stuck"],
              right: right > 0.9 ? 0 : 1,
            },
            result: `After ${rounds} rounds it got ${percent(right)} of letters right.`,
          },
        ]}
      >
        <label className="type">
          Letters in{" "}
          <input
            value={typed}
            maxLength={LONG}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby="said"
            onChange={(e) => {
              setTyped(e.target.value.toUpperCase().replace(/[^A-H]/g, ""));
              setEdited(true);
            }}
            onBlur={() => setTyped((t) => t.padEnd(LONG, "A"))}
          />
        </label>
        <p className="walk-result" id="said" aria-live="polite">
          It writes {said}. {ok ? "Correct." : `It should be ${want.map((k) => LETTERS[k]).join("")}.`}
        </p>
        <Progress
          right={now}
          rounds={rounds}
          done={done}
          early={early}
          what={
            off.size && done ? `of letters right, with ${off.size} head${off.size > 1 ? "s" : ""} off` : "of letters right, on new words"
          }
        />
        <Chips name="Task" items={TASKS} on={(i) => i === task} pick={(i) => change(() => setTask(i))} />
        <Chips name="Layers" items={LAYERS} on={(i) => LAYERS[i] === layers} pick={(i) => change(() => setLayers(LAYERS[i]))} />
        <Chips name="Heads per layer" items={HEADS} on={(i) => HEADS[i] === heads} pick={(i) => change(() => setHeads(HEADS[i]))} />
        <Chips
          name="Parts"
          items={["Knows the order", "Shortcuts"]}
          on={(i) => (i ? shortcuts : order)}
          pick={(i) => change(() => (i ? setShortcuts(!shortcuts) : setOrder(!order)))}
        />
        <Chips
          name="Heads switched on"
          items={all.map((id) => `${Math.floor(id / 100) + 1}.${(id % 100) + 1}`)}
          hint="Layer and head. Press to switch it off or on."
          on={(i) => !off.has(all[i])}
          pick={(i) =>
            setOff((o) => {
              const n = new Set(o);
              if (!n.delete(all[i])) n.add(all[i]);
              return n;
            })
          }
        />
      </Card>
    </>
  );
}

const REAL: [string, Line[]][] = [
  ["Ring", [range(49).map((i) => [Math.cos(i * 0.1309) * 0.72, Math.sin(i * 0.1309) * 0.72])]],
  ["Wave", [range(40).map((i) => [i / 19.5 - 1, Math.sin(i / 4.6) * 0.5].map((v) => v * 0.85) as [number, number])]],
  [
    "Two groups",
    [
      [
        [-0.6, -0.45],
        [-0.45, -0.35],
      ],
      [
        [0.5, 0.4],
        [0.6, 0.5],
      ],
    ],
  ],
];
/** Points spread evenly along the lines, with the picture's top at the far side. */
const along = (lines: Line[]) => {
  const out: [number, number][] = [];
  for (const l of lines)
    for (let i = 0; i < Math.max(1, l.length - 1); i++) {
      const a = l[i],
        b = l[i + 1] ?? a,
        n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02));
      for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
  return out;
};
const height = (f: Float32Array, x: number, y: number) => {
  const at = (v: number) => Math.min(GRID - 1, Math.max(0, Math.round(((v / REACH + 1) / 2) * (GRID - 1))));
  return f[at(y) * GRID + at(x)];
};
const LAND = 3.2,
  TALL = 1.7;
function Land({ duel, still }: { duel: Duel; still: boolean }) {
  const mesh = useRef<THREE.Mesh>(null!),
    wire = useRef<THREE.LineSegments>(null!),
    real = useRef<THREE.InstancedMesh>(null!),
    forged = useRef<THREE.InstancedMesh>(null!),
    now = useRef<{ field: Float32Array; forged: Float32Array } | null>(null);
  const ground = useMemo(() => {
    const g = new THREE.PlaneGeometry(LAND * 2, LAND * 2, GRID - 1, GRID - 1).rotateX(-Math.PI / 2);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(GRID * GRID * 3), 3));
    return g;
  }, []);
  const net = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      ids: number[] = [];
    for (let i = 0; i < GRID; i += 3)
      for (let k = 0; k < GRID - 1; k++) ids.push(i * GRID + k, i * GRID + k + 1, k * GRID + i, (k + 1) * GRID + i);
    g.setIndex(ids);
    g.setAttribute("position", ground.attributes.position);
    return g;
  }, [ground]);
  useEffect(
    () => () => {
      ground.dispose();
      net.dispose();
    },
    [ground, net],
  );
  useFrame((_, dt) => {
    const [least, most] = duel.field.reduce(([l, h], v) => [Math.min(l, v), Math.max(h, v)], [1, 0]),
      span = Math.max(0.12, most - least),
      a = (now.current ??= { field: duel.field.slice(), forged: duel.forged.slice() }),
      k = still ? 1 : 1 - Math.exp(-7 * Math.min(dt, 0.05)),
      p = ground.attributes.position,
      c = ground.attributes.color,
      o = new THREE.Object3D(),
      q = new THREE.Color(),
      low = new THREE.Color(PALE),
      high = new THREE.Color("#8E887C");
    for (let i = 0; i < a.field.length; i++) {
      a.field[i] += ((duel.field[i] - least) / span - a.field[i]) * k;
      p.setY(i, a.field[i] * TALL);
      q.lerpColors(low, high, a.field[i]);
      c.setXYZ(i, q.r, q.g, q.b);
    }
    for (let i = 0; i < a.forged.length; i++) a.forged[i] += (duel.forged[i] - a.forged[i]) * k;
    p.needsUpdate = c.needsUpdate = true;
    for (const [m, v, s] of [
      [real.current, duel.real, 0.036],
      [forged.current, a.forged, 0.05],
    ] as const) {
      for (let i = 0; i < v.length / 2; i++) {
        const x = Math.max(-REACH, Math.min(REACH, v[i * 2])),
          y = Math.max(-REACH, Math.min(REACH, v[i * 2 + 1]));
        o.position.set((x / REACH) * LAND, height(a.field, x, y) * TALL + s, (y / REACH) * LAND);
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group position={[0, -0.7, 0]}>
      <mesh ref={mesh} geometry={ground}>
        <meshBasicMaterial
          vertexColors
          toneMapped={false}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      <lineSegments ref={wire} geometry={net} frustumCulled={false}>
        <lineBasicMaterial color={GREY} transparent opacity={0.28} toneMapped={false} />
      </lineSegments>
      <instancedMesh ref={real} args={[undefined, undefined, 220]} frustumCulled={false}>
        <boxGeometry args={[1.7, 1.7, 1.7]} />
        <meshBasicMaterial color={LIGHT} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={forged} args={[undefined, undefined, 220]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
const PACE = [
  ["Both", 1, 1],
  ["Only the judge", 1, 0],
  ["Only the forger", 0, 1],
  ["Neither", 0, 0],
] as const;
const ALONE = 600;
function Duelists({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    worker = useRef<Worker>(null),
    [lines, setLines] = useKept("drawing", REAL[0][1], readLines, packLines),
    [mine, setMine] = useState(false),
    [pace, setPace] = useKept("practises", 0, whole(PACE.length)),
    [again, setAgain] = useState(0),
    [duel, setDuel] = useState<Duel>(),
    [seen, setSeen] = useState(new Set<number>()),
    [mark, setMark] = useState<Duel>();
  useEffect(() => {
    const points = along(lines);
    if (points.length < 8) return;
    // Wait for a pause in the drawing before starting over.
    const wait = setTimeout(() => {
      const w = (worker.current = new Worker(new URL("../lib/live.worker.ts", import.meta.url), { type: "module" }));
      let first = true;
      w.onmessage = (e: MessageEvent<Duel>) => {
        if (first) setMark(e.data);
        first = false;
        setDuel(e.data);
      };
      w.postMessage({ judge: PACE[pace][1], forger: PACE[pace][2] });
      w.postMessage({ kind: "rivals", real: points });
    }, 350);
    return () => {
      clearTimeout(wait);
      worker.current?.terminate();
      worker.current = null;
    };
    // The pace is sent on its own, so changing it does not start over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, again]);
  const since = duel && mark ? duel.rounds - mark.rounds : 0;
  const say = !duel
      ? "Starting."
      : duel.right > 0.8
        ? "The judge spots most forgeries."
        : duel.right > 0.6
          ? "The judge is often fooled."
          : duel.rounds < 60
            ? "Both are still guessing."
            : "The judge can barely tell them apart.",
    label = `Forged points on a landscape of what the judge believes. ${say}`;
  return (
    <>
      {device &&
        duel &&
        (device.gl ? (
          <Stage size={[-LAND, -0.7, LAND, LAND, 1, -LAND]} side={0.45} tilt={0.72} room={room} still={device.still} label={label}>
            <Land duel={duel} still={device.still} />
          </Stage>
        ) : (
          <Flat
            size={[-1.3, -1.3, 1.3, 1.3]}
            room={room}
            label={label}
            draw={(c) => {
              const s = (2 * REACH) / GRID;
              duel.field.forEach((v, i) => {
                c.fillStyle = shade(v * 0.6);
                c.fillRect(-REACH + (i % GRID) * s, REACH - (Math.floor(i / GRID) + 1) * s, s * 1.05, s * 1.05);
              });
              for (const [p, r, f] of [
                [duel.real, 0.014, LIGHT],
                [duel.forged, 0.02, DARK],
              ] as const)
                for (let i = 0; i < p.length; i += 2) {
                  c.fillStyle = f;
                  c.beginPath();
                  c.arc(p[i], -p[i + 1], r, 0, 7);
                  c.fill();
                }
            }}
          />
        ))}
      <Card
        card={card}
        title="The forger and the judge"
        note={COPY}
        paper={<Paper kind={kind} reading={reading} here={{}} />}
        tries={[
          {
            say: "The forger must copy the white points. High ground is where the judge believes a point is real. Watch the dark points climb.",
            done: !!duel && duel.rounds > 300,
          },
          {
            say: `Let only the judge practise, for ${ALONE} rounds.${pace === 1 ? ` ${Math.min(ALONE, since)} so far.` : ""}`,
            done: pace === 1 && since >= ALONE,
            guess: {
              ask: "What if only the judge practises? Will it spot more forgeries?",
              options: ["Clearly more", "About the same"],
              right: (duel?.right ?? 0) - (mark?.right ?? 0) > 0.05 ? 0 : 1,
            },
            result: `It judged ${percent(mark?.right ?? 0)} right before, and ${percent(duel?.right ?? 0)} after.`,
          },
          {
            say: `Let both practise again, for ${ALONE} rounds.${pace === 0 && seen.has(1) ? ` ${Math.min(ALONE, since)} so far.` : ""}`,
            done: seen.has(1) && pace === 0 && since >= ALONE,
            guess: {
              ask: "Now both practise again. Will the forger fool the judge?",
              options: ["Yes, nearly always", "Not really"],
              right: (duel?.right ?? 1) < 0.58 ? 0 : 1,
            },
            result: `The judge gets ${percent(duel?.right ?? 0)} right. 50% is pure guessing.`,
          },
          { say: "Draw your own shape for it to forge.", done: mine },
        ]}
      >
        <p className="legend">
          <span>
            <i className="dot-real" />
            Real
          </span>
          <span>
            <i className="dot-forged" />
            Forged
          </span>
          <span>Higher and darker: looks more real to the judge</span>
        </p>
        <div className="learned">
          <p>
            <b>{percent(duel?.right ?? 0.5)}</b> of points judged correctly
          </p>
          <i style={{ transform: `scaleX(${duel?.right ?? 0.5})` }} />
          <p className="small">
            {say} 50% is pure guessing. Round {(duel?.rounds ?? 0).toLocaleString("en-GB")}
          </p>
        </div>
        <Chips
          name="Who practises"
          items={PACE.map((p) => p[0])}
          on={(i) => i === pace}
          pick={(i) => {
            if (i === pace) return;
            setPace(i);
            setMark(duel);
            setSeen((s) => new Set(s).add(i));
            worker.current?.postMessage({ judge: PACE[i][1], forger: PACE[i][2] });
          }}
        />
        <div className="draw">
          <Pad
            lines={lines}
            label="The real shape"
            onDraw={(l) => {
              setLines(mine || !l.length ? l : l.slice(-1));
              setMine(true);
            }}
          />
          <div>
            <p>What is real</p>
            <div className="chips">
              {REAL.map(([n, l]) => (
                <button
                  key={n}
                  aria-pressed={lines === l}
                  onClick={() => {
                    setLines(l);
                    setMine(false);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button className="link" onClick={() => setAgain(again + 1)}>
              Start over
            </button>
          </div>
        </div>
      </Card>
    </>
  );
}

const SHAPE: [string, Line[]][] = [
  [
    "Heart",
    [
      range(61).map((i) => {
        const a = i * 0.10472;
        return [0.05 * 16 * Math.sin(a) ** 3, -0.05 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
      }),
    ],
  ],
  [
    "Star",
    [
      range(11).map((i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          r = i % 2 ? 0.38 : 0.88;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
    ],
  ],
  REAL[0],
  REAL[2],
];
/** From noise at the back to the shape at the front. */
const DEEP = 10,
  WIDTH = 1.15,
  depth = (t: number) => (0.5 - t / TIMES) * DEEP,
  DOTS = 220,
  OWN = 6;
function River({
  show,
  real,
  t,
  still,
  onDrop,
}: {
  show: Return;
  real: [number, number][];
  t: number;
  still: boolean;
  onDrop: (x: number, y: number) => void;
}) {
  const dots = useRef<THREE.InstancedMesh>(null!),
    own = useRef<THREE.InstancedMesh>(null!),
    sheet = useRef<THREE.Group>(null!),
    now = useRef<{ t: number; paths: Float32Array } | null>(null),
    settled = useRef(false);
  /** Threads run through every step, two ends per piece. */
  const lines = (n: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * TIMES * 6), 3));
    return g;
  };
  const threads = useMemo(() => lines(DOTS), []),
    bright = useMemo(() => lines(OWN), []),
    arrows = useMemo(() => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SHEET.length * 3), 3));
      return g;
    }, []);
  useEffect(
    () => () => {
      threads.dispose();
      bright.dispose();
      arrows.dispose();
    },
    [threads, bright, arrows],
  );
  useEffect(() => {
    settled.current = false;
  }, [show]);
  const target = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(Float32Array.from(real.flatMap(([x, y]) => [x * WIDTH, -y * WIDTH, depth(0) - 0.05])), 3),
    );
    return g;
  }, [real]);
  useEffect(() => () => target.dispose(), [target]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05),
      a = (now.current ??= { t, paths: show.paths.slice() }),
      k = still ? 1 : 1 - Math.exp(-8 * d),
      o = new THREE.Object3D();
    a.t += (t - a.t) * (still || Math.abs(t - a.t) > 25 ? 1 : 1 - Math.exp(-11 * d));
    const at = (path: Float32Array, row: number, i: number) => {
      const u = Math.floor(row),
        f = row - u,
        p = u * row0(path) + i * 2,
        q = Math.min(TIMES, u + 1) * row0(path) + i * 2;
      return [path[p] + (path[q] - path[p]) * f, path[p + 1] + (path[q + 1] - path[p + 1]) * f];
    };
    if (!settled.current) {
      let far = 0;
      for (let i = 0; i < a.paths.length; i++) {
        const g = show.paths[i] - a.paths[i];
        far = Math.max(far, Math.abs(g));
        a.paths[i] += g * k;
      }
      settled.current = far < 0.004;
      const draw = (g: THREE.BufferGeometry, path: Float32Array, n: number, first: number) => {
        const v = g.attributes.position.array as Float32Array;
        let c = first * TIMES * 6;
        for (let i = 0; i < n; i++)
          for (let s = 0; s < TIMES; s++)
            for (const u of [s, s + 1]) {
              v[c++] = path[(u * n + i) * 2] * WIDTH;
              v[c++] = -path[(u * n + i) * 2 + 1] * WIDTH;
              v[c++] = depth(u);
            }
        g.attributes.position.needsUpdate = true;
      };
      draw(threads, a.paths, DOTS, 0);
      show.mine.forEach((m, i) => draw(bright, m.path, 1, i));
      bright.setDrawRange(0, show.mine.length * TIMES * 2);
    }
    const put = (m: THREE.InstancedMesh, i: number, [x, y]: number[], size: number, row = a.t) => {
      o.position.set(x * WIDTH, -y * WIDTH, depth(row));
      o.scale.setScalar(size);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    };
    for (let i = 0; i < DOTS; i++) put(dots.current, i, at(a.paths, a.t, i), 0.055);
    show.mine.forEach((m, i) => {
      const r = Math.min(a.t, m.t);
      put(own.current, i, at(m.path, r, 0), 0.13, r);
    });
    own.current.count = show.mine.length;
    dots.current.instanceMatrix.needsUpdate = own.current.instanceMatrix.needsUpdate = true;
    sheet.current.position.z = depth(a.t);
    const v = arrows.attributes.position.array as Float32Array,
      r = a.t / 5,
      u = Math.floor(r),
      f = r - u,
      n = SHEET.length;
    for (let i = 0; i < n; i += 2) {
      const g = (j: number) => show.arrows[u * n + j] * (1 - f) + (show.arrows[Math.min(TIMES / 5, u + 1) * n + j] ?? 0) * f,
        x = g(i),
        y = g(i + 1),
        s = Math.min(1, 0.42 / (Math.hypot(x, y) || 1));
      v.set([SHEET[i] * WIDTH, -SHEET[i + 1] * WIDTH, 0, (SHEET[i] + x * s) * WIDTH, -(SHEET[i + 1] + y * s) * WIDTH, 0], i * 3);
    }
    arrows.attributes.position.needsUpdate = true;
  });
  const edge = 3.1 * WIDTH,
    frame = useMemo(() => {
      const p = new THREE.PlaneGeometry(edge * 2, edge * 2),
        g = new THREE.EdgesGeometry(p);
      p.dispose();
      return g;
    }, [edge]);
  useEffect(() => () => frame.dispose(), [frame]);
  return (
    <>
      <lineSegments geometry={threads} frustumCulled={false}>
        <lineBasicMaterial color={GREY} transparent opacity={0.24} depthWrite={false} toneMapped={false} />
      </lineSegments>
      <lineSegments geometry={bright} frustumCulled={false}>
        <lineBasicMaterial color={DARK} transparent toneMapped={false} />
      </lineSegments>
      <points geometry={target} frustumCulled={false}>
        <pointsMaterial color={MID} size={0.07} toneMapped={false} />
      </points>
      <instancedMesh ref={dots} args={[undefined, undefined, DOTS]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={own} args={[undefined, undefined, OWN]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </instancedMesh>
      <group ref={sheet}>
        <mesh
          onClick={(e) => {
            if (tapped(e)) {
              e.stopPropagation();
              onDrop(e.point.x / WIDTH, -e.point.y / WIDTH);
            }
          }}
          onPointerOver={() => {
            document.body.style.cursor = "crosshair";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        >
          <planeGeometry args={[edge * 2, edge * 2]} />
          <meshBasicMaterial color={GREY} transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <lineSegments geometry={frame}>
          <lineBasicMaterial color={GREY} toneMapped={false} />
        </lineSegments>
        <lineSegments geometry={arrows} frustumCulled={false}>
          <lineBasicMaterial color={GREY} transparent opacity={0.75} toneMapped={false} />
        </lineSegments>
      </group>
      <Word up sign={{ text: "Pure noise", x: 0, y: edge + 0.5, size: 0.6, look: "faint" }} z={depth(TIMES)} />
      <Word up sign={{ text: "New points", x: 0, y: -edge - 1.15, size: 0.5, look: "faint" }} z={depth(0)} />
    </>
  );
}
/** Numbers in one row of a path: two for every point. */
const row0 = (path: Float32Array) => path.length / (TIMES + 1),
  TAKES = [1, 3, 10, 50];
/** Steps, which noise, then three numbers for every dropped point. */
const readWalks = (v: unknown): Walks | undefined => {
  if (
    !Array.isArray(v) ||
    v.length < 2 ||
    v.length > 2 + OWN * 3 ||
    v.length % 3 !== 2 ||
    !v.every(Number.isFinite) ||
    !TAKES.includes(v[0]) ||
    whole(1e6)(v[1]) === undefined
  )
    return undefined;
  const dropped = Array.from({ length: (v.length - 2) / 3 }, (_, i) => ({ x: v[2 + i * 3], y: v[3 + i * 3], t: v[4 + i * 3] }));
  return dropped.every((d) => Math.abs(d.x) < 4 && Math.abs(d.y) < 4 && whole(TIMES + 1)(d.t))
    ? { take: v[0], from: v[1], dropped }
    : undefined;
};
function Noise({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    worker = useRef<Worker>(null),
    [lines, setLines] = useKept("drawing", SHAPE[0][1], readLines, packLines),
    [mine, setMine] = useState(false),
    [again, setAgain] = useState(0);
  const [walks, setWalks] = useKept<Walks>("walks", { take: TIMES, from: 1, dropped: [] }, readWalks, (w) => [
      w.take,
      w.from,
      ...w.dropped.flatMap((d) => [+d.x.toFixed(2), +d.y.toFixed(2), d.t]),
    ]),
    [show, setShow] = useState<Return & { real: [number, number][] }>(),
    [t, setT] = useState(TIMES),
    [going, setGoing] = useState(true),
    [slid, setSlid] = useState(false),
    [tried, setTried] = useState(new Set<number>()),
    [runs, setRuns] = useState<Run[]>([]),
    wait = useRef(0),
    asked = useRef(walks);
  asked.current = walks;
  useEffect(() => {
    const drawn = along(lines);
    if (drawn.length < 8) return;
    const pause = setTimeout(() => {
      const real = centred(drawn),
        w = (worker.current = new Worker(new URL("../lib/live.worker.ts", import.meta.url), { type: "module" }));
      setRuns([]);
      w.onmessage = ({ data }: MessageEvent<Return>) => {
        setShow({ ...data, real });
        setRuns((old) =>
          [...old.filter((r) => r.name !== steps(data.take)), { name: steps(data.take), right: data.right, rounds: data.rounds }].sort(
            (a, b) => parseInt(a.name) - parseInt(b.name),
          ),
        );
      };
      w.postMessage(asked.current);
      w.postMessage({ kind: "restores", real });
    }, 350);
    return () => {
      clearTimeout(pause);
      worker.current?.terminate();
      worker.current = null;
    };
  }, [lines, again]);
  useEffect(() => {
    worker.current?.postMessage(walks);
  }, [walks]);
  const still = !!device?.still,
    ready = !!show;
  useEffect(() => {
    if (still) {
      setT(0);
      setGoing(false);
    }
  }, [still]);
  // From noise to shape, a pause to look at it, and round again.
  useEffect(() => {
    if (!going || !ready) return;
    const beat = setInterval(
      () =>
        setT((v) => {
          if (v > 0) {
            wait.current = 0;
            return v - 1;
          }
          if (++wait.current < 26) return 0;
          wait.current = 0;
          return TIMES;
        }),
      105,
    );
    return () => clearInterval(beat);
  }, [going, ready]);
  const change = (w: Partial<Walks>) => {
      setWalks((old) => ({ ...old, ...w }));
      if (going) setT(TIMES);
    },
    fresh = show?.take === walks.take && show.from === walks.from,
    right = show?.right ?? 0;
  // Where the visitor's newest point ended: on the shape or not. Unknown until it has arrived.
  const last = show?.mine.at(-1)?.path,
    landed =
      last && fresh && show.mine.length === walks.dropped.length && (t === 0 || still)
        ? show.real.some(([x, y]) => Math.hypot(x - last[0], y - last[1]) < 0.25)
        : undefined;
  // A point let go near the end has nowhere left to travel, so it starts from the noise instead.
  const drop = (x: number, y: number) => {
    const from = t < 8 ? TIMES : t;
    setT(from);
    setWalks((w) => ({ ...w, dropped: [...w.dropped, { x, y, t: from }].slice(-OWN) }));
    if (!still) setGoing(true);
  };
  const where = t === TIMES ? "Pure noise." : t === 0 ? "All the noise is gone." : `Noise step ${t} of ${TIMES}.`,
    label = `Points travelling from noise at the back to a shape at the front. ${where}`;
  return (
    <>
      {device &&
        show &&
        (device.gl ? (
          <Stage size={[-3.6, -4.6, -DEEP / 2, 3.6, 3.9, DEEP / 2]} side={0.72} tilt={0.2} room={room} still={device.still} label={label}>
            <River show={show} real={show.real} t={t} still={device.still} onDrop={drop} />
          </Stage>
        ) : (
          <Flat
            size={[-3.2, -3.2, 3.2, 3.2]}
            room={room}
            label={label}
            onTap={(x, y) => drop(x, -y)}
            draw={(c) => {
              const dot = (x: number, y: number, r: number, f: string) => {
                c.fillStyle = f;
                c.beginPath();
                c.arc(x, -y, r, 0, 7);
                c.fill();
              };
              for (const [x, y] of show.real) dot(x, y, 0.025, MID);
              for (let i = 0; i < DOTS; i++) dot(show.paths[(t * DOTS + i) * 2], show.paths[(t * DOTS + i) * 2 + 1], 0.04, DARK);
              for (const m of show.mine) dot(m.path[t * 2], m.path[t * 2 + 1], 0.09, DARK);
            }}
          />
        ))}
      <Card
        card={card}
        title="From noise to a shape"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ steps: TIMES }} />
          </>
        }
        tries={[
          {
            say: "Random points start at the back. The network moves them forward, removing a little noise at each step. Watch it learn.",
            done: !!show && (show.rounds > 500 || (fresh && right > 0.6)),
          },
          {
            say: "Set the steps to 1 and watch where the points land.",
            done: tried.has(1) && fresh && walks.take === 1 && t === 0,
            guess: {
              ask: "What if it must remove all the noise in 1 step instead of 50?",
              options: ["It still finds the shape", "It misses"],
              right: right > 0.5 ? 0 : 1,
            },
            result: `It recreated ${percent(right)} of the shape in 1 step. The same network gets ${percent(show?.slow ?? 0)} in 50.`,
          },
          { say: "Go back to 50 steps. Then drag the slider to move between noise and shape.", done: slid && walks.take === 50 },
          {
            say: `Tap the ${device?.gl === false ? "picture" : "moving sheet"} to drop a point of your own, and follow it.`,
            done: landed !== undefined,
            guess: {
              ask: "If you drop a point anywhere you like, where will it end up?",
              options: ["On the shape", "Somewhere random"],
              right: landed ? 0 : 1,
            },
            result: landed ? "Your point landed on the shape." : "Your point missed the shape.",
          },
          { say: "Draw your own shape for it to learn.", done: mine },
        ]}
      >
        <div className="learned">
          <p>
            <b>{fresh ? percent(right) : "…"}</b> of the shape recreated, in {steps(walks.take)}
          </p>
          <i style={{ transform: `scaleX(${fresh ? right : 0})` }} />
          <p className="small">
            {!show
              ? "Starting from random guesses"
              : show.done
                ? `Stopped after ${show.rounds.toLocaleString("en-GB")} rounds of practice.`
                : `Learning now, round ${show.rounds.toLocaleString("en-GB")}`}
          </p>
        </div>
        <Chips
          name="Steps it may take"
          items={TAKES}
          on={(i) => TAKES[i] === walks.take}
          pick={(i) => {
            change({ take: TAKES[i] });
            setTried((s) => new Set(s).add(TAKES[i]));
          }}
        />
        <label className="slider" style={{ "--p": (TIMES - t) / TIMES } as React.CSSProperties}>
          <span className="name">
            Follow the points<small>{where}</small>
          </span>
          <input
            type="range"
            min={0}
            max={TIMES}
            value={TIMES - t}
            aria-valuetext={where}
            onChange={(e) => {
              setGoing(false);
              setSlid(true);
              setT(TIMES - +e.target.value);
            }}
          />
          <span className="ends" aria-hidden="true">
            <small>Noise</small>
            <small>Shape</small>
          </span>
        </label>
        <div className="row">
          <button
            className="button"
            onClick={() => {
              if (!going && t === 0) setT(TIMES);
              setGoing(!going);
            }}
          >
            {going ? "Pause" : "Play"}
          </button>
          <button className="link" onClick={() => change({ from: walks.from + 1, dropped: [] })}>
            New noise
          </button>
          {walks.dropped.length > 0 && (
            <button className="link" onClick={() => setWalks({ ...walks, dropped: [] })}>
              Remove my points
            </button>
          )}
        </div>
        <div className="draw">
          <Pad
            lines={lines}
            label="The shape to learn"
            onDraw={(l) => {
              setLines(mine || !l.length ? l : l.slice(-1));
              setMine(true);
            }}
          />
          <div>
            <p>What it learns</p>
            <div className="chips">
              {SHAPE.map(([n, l]) => (
                <button
                  key={n}
                  aria-pressed={lines === l}
                  onClick={() => {
                    setLines(l);
                    setMine(false);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button className="link" onClick={() => setAgain(again + 1)}>
              Start over
            </button>
          </div>
        </div>
        <details className="says">
          <summary>What you are looking at</summary>
          <p>
            Each thread is one point&apos;s path. The short lines on the sheet show which way the network would move a point from there.
          </p>
          <p>The score is the lower of two shares: new points that land on the shape, and parts of the shape that get a point.</p>
          <p>
            The method is from Ho et al., 2020, with 50 steps instead of 1,000. We leave out the small random nudge the paper adds at each
            step, so the paths stay smooth. That variation comes from a later paper, <a href="https://arxiv.org/abs/2010.02502">DDIM</a>,
            which also shows how to skip steps.
          </p>
        </details>
      </Card>
    </>
  );
}
const steps = (n: number) => `${n} step${n > 1 ? "s" : ""}`;

const T = 0.62,
  place = (i: number): [number, number] => [((i % SIZE) - (SIZE - 1) / 2) * T, (Math.floor(i / SIZE) - (SIZE - 1) / 2) * T];
type Moment = ReturnType<typeof begin>;
function Rooms({ world, now, still, onTap }: { world: World; now: Moment; still: boolean; onTap: (i: number) => void }) {
  const floor = useRef<THREE.InstancedMesh>(null!),
    one = useRef<THREE.Group>(null!),
    high = useRef(new Float32Array(SIZE * SIZE)),
    light = useRef(new Float32Array(SIZE * SIZE)),
    [x, z] = place(now.at);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-9 * Math.min(dt, 0.05)),
      o = new THREE.Object3D(),
      q = new THREE.Color(),
      a = new THREE.Color(PALE),
      b = new THREE.Color(GREY);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const sees = now.sees.has(i),
        knows = now.knows.has(i),
        wall = world.wall[i],
        [u, v] = place(i);
      high.current[i] += ((wall ? 0.55 : 0.08) - high.current[i]) * k;
      light.current[i] += ((sees ? (wall ? 1 : 0.62) : knows ? (wall ? 0.5 : 0.26) : wall ? 0.16 : 0.05) - light.current[i]) * k;
      o.position.set(u, high.current[i] / 2, v);
      o.scale.set(T * 0.93, high.current[i], T * 0.93);
      o.updateMatrix();
      floor.current.setMatrixAt(i, o.matrix);
      floor.current.setColorAt(i, q.lerpColors(a, b, light.current[i]));
    }
    floor.current.instanceMatrix.needsUpdate = true;
    if (floor.current.instanceColor) floor.current.instanceColor.needsUpdate = true;
    one.current.position.x += (x - one.current.position.x) * k;
    one.current.position.z += (z - one.current.position.z) * k;
  });
  const [kx, kz] = place(world.key),
    [dx, dz] = place(world.door);
  return (
    <group position={[0, -0.3, 0]}>
      <instancedMesh
        ref={floor}
        args={[undefined, undefined, SIZE * SIZE]}
        frustumCulled={false}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (tapped(e) && e.instanceId !== undefined) {
            e.stopPropagation();
            onTap(e.instanceId);
          }
        }}
      >
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {now.path.map((i) => {
        const [u, v] = place(i);
        return (
          <mesh key={i} position={[u, 0.14, v]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshBasicMaterial color={DARK} toneMapped={false} />
          </mesh>
        );
      })}
      <group ref={one} position={[x, 0.1, z]}>
        <mesh position={[0, 0.2, 0]}>
          <capsuleGeometry args={[0.15, 0.16, 6, 16]} />
          <meshBasicMaterial color={DARK} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.27, 32]} />
          <meshBasicMaterial color={DARK} toneMapped={false} />
        </mesh>
      </group>
      {!now.hasKey && <Word up sign={{ text: "Key", x: kx, y: 0.75, size: 0.42, look: now.knows.has(world.key) ? "lit" : "box" }} z={kz} />}
      <Word
        up
        sign={{ text: now.done ? "Open" : "Door", x: dx, y: 0.75, size: 0.42, look: now.knows.has(world.door) ? "lit" : "box" }}
        z={dz}
      />
    </group>
  );
}
const PARTS: [keyof Parts, string][] = [
  ["memory", "Memory"],
  ["planning", "Planning"],
  ["tool", "A radar tool"],
];
const readWorld = (v: unknown): World | undefined => {
  if (
    !Array.isArray(v) ||
    v.length !== 4 ||
    typeof v[3] !== "string" ||
    !new RegExp(`^[01]{${SIZE * SIZE}}$`).test(v[3]) ||
    v.slice(0, 3).some((x) => whole(SIZE * SIZE)(x) === undefined)
  )
    return undefined;
  const w = { start: v[0], key: v[1], door: v[2], wall: [...v[3]].map((x) => x === "1") };
  return new Set(v.slice(0, 3)).size === 3 && solvable(w) ? w : undefined;
};
function Agent({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    luck = useRef(seeded(6)),
    [world, setWorld] = useKept(
      "building",
      () => build(seeded(6)),
      readWorld,
      (w) => [w.start, w.key, w.door, w.wall.map(Number).join("")],
    ),
    [now, setNow] = useState(() => begin(world)),
    [parts, setParts] = useKept<Parts>(
      "parts",
      { memory: true, planning: true, tool: false },
      (v) => {
        const on = many(3)(v);
        return on && { memory: on.includes(0), planning: on.includes(1), tool: on.includes(2) };
      },
      (q) => [q.memory, q.planning, q.tool].flatMap((x, i) => (x ? [i] : [])),
    ),
    [going, setGoing] = useState(true),
    [built, setBuilt] = useState(false),
    [blocked, setBlocked] = useState(""),
    [won, setWon] = useState(false);
  const score = useMemo(() => trial(parts, seeded(4), 200), [parts]),
    full = useMemo(() => trial({ memory: true, planning: true, tool: false }, seeded(4), 200), []),
    stop = now.done || now.steps >= LIMIT;
  useEffect(() => {
    if (!going || stop) {
      if (now.done) setWon(true);
      return;
    }
    const t = setTimeout(() => setNow((m) => turn(world, m, parts, luck.current)), 420);
    return () => clearTimeout(t);
  }, [going, stop, now, world, parts]);
  const restart = useCallback((w: World) => {
    setWorld(w);
    setNow(begin(w));
    setGoing(true);
    setBlocked("");
  }, []);
  const tap = (i: number) => {
    const w = { ...world, wall: world.wall.map((v, k) => (k === i ? !v : v)) };
    if (i === now.at || i === world.key || i === world.door || !solvable({ ...w, start: now.at })) {
      setBlocked("A wall there would leave no way through.");
      return;
    }
    setBlocked("");
    setWorld(w);
    setBuilt(true);
  };
  const goal = now.hasKey ? world.door : world.key,
    loop: [string, string][] = [
      ["Look", `Sees ${now.sees.size} squares around it.`],
      ["Remember", parts.memory ? `Knows ${now.knows.size} of ${SIZE * SIZE} squares.` : "Forgets everything out of sight."],
      ["Think", stop && !now.done ? "Out of time." : now.thought],
      [
        "Act",
        now.done
          ? `Took ${now.steps} turns.`
          : `Turn ${now.steps}.${parts.tool ? ` The radar reads ${apart(now.at, goal)} squares away.` : ""}`,
      ],
    ];
  const label = `An agent in a small building of four rooms. ${loop[2][1]}`,
    half = (SIZE * T) / 2;
  return (
    <>
      {device &&
        (device.gl ? (
          <Stage size={[-half, -0.3, half, half, 0.5, -half]} side={0.5} tilt={0.98} room={room} still={device.still} label={label}>
            <Rooms world={world} now={now} still={device.still} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-half, -half, half, half]}
            room={room}
            label={label}
            onTap={(x, y) => tap(Math.floor((half - y) / T) * SIZE + Math.floor((x + half) / T))}
            draw={(c) => {
              for (let i = 0; i < SIZE * SIZE; i++) {
                const [u, v] = place(i);
                c.fillStyle = shade((now.sees.has(i) ? 0.3 : now.knows.has(i) ? 0.12 : 0) + (world.wall[i] ? 0.3 : 0));
                c.fillRect(u - T * 0.46, -v - T * 0.46, T * 0.92, T * 0.92);
              }
              for (const i of [...now.path, now.at]) {
                const [u, v] = place(i);
                c.fillStyle = DARK;
                c.beginPath();
                c.arc(u, -v, i === now.at ? 0.2 : 0.06, 0, 7);
                c.fill();
              }
              for (const [i, t] of [
                [world.key, now.hasKey ? "" : "Key"],
                [world.door, "Door"],
              ] as const)
                if (t) {
                  const [u, v] = place(i);
                  write(c, { text: t, x: u, y: -v, size: 0.38, look: "lit" });
                }
            }}
          />
        ))}
      <Card
        card={card}
        title="Find the key, then the door"
        note={
          reading
            ? "A small agent that follows rules we wrote. Your paper's agent may think with a language model instead"
            : "A small agent that follows rules we wrote. Many agents today think with a language model instead"
        }
        paper={<Paper kind={kind} reading={reading} here={{}} />}
        tries={[
          { say: "It can only see the darker squares. Watch it explore, one turn at a time.", done: won },
          {
            say: "Take away its memory, then watch where it goes.",
            done: !parts.memory && parts.planning && !parts.tool && now.steps > 12,
            guess: {
              ask: "What if it forgets every place it can’t see? How often will it still get out?",
              options: ["Most of the time", "Hardly ever"],
              right: score.won > 0.5 ? 0 : 1,
            },
            result: `It solved ${percent(score.won)} of 200 other buildings. With memory it solved ${percent(full.won)}.`,
          },
          { say: "Give the memory back, and tap the floor to build a wall in its way.", done: built && parts.memory },
          {
            say: "Give it the radar tool.",
            done: parts.tool && parts.memory && parts.planning,
            guess: {
              ask: "A radar tells it how far away its goal is. Will it need fewer turns?",
              options: ["Clearly fewer", "About the same"],
              right: full.steps - score.steps > 3 ? 0 : 1,
            },
            result: `It took ${score.steps} turns on average. Without the radar it took ${full.steps}.`,
          },
        ]}
      >
        <ol className="loop">
          {loop.map(([n, s]) => (
            <li key={n}>
              <b>{n}</b>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <p role="status" className="problem">
          {blocked}
        </p>
        <Chips
          name="Its parts"
          items={PARTS.map((p) => p[1])}
          on={(i) => parts[PARTS[i][0]]}
          pick={(i) => {
            setParts({ ...parts, [PARTS[i][0]]: !parts[PARTS[i][0]] });
            restart(world);
          }}
        />
        <div className="learned">
          <p>
            <b>{percent(score.won)}</b> of 200 other buildings solved{score.won > 0.05 ? `, in ${score.steps} turns on average` : ""}
          </p>
          <i style={{ transform: `scaleX(${score.won})` }} />
          <p className="small">
            With memory and planning: {percent(full.won)}, in {full.steps} turns. The limit is {LIMIT}.
          </p>
        </div>
        <div className="row">
          <button className="button" onClick={() => (stop ? restart(world) : setGoing(!going))}>
            {stop ? "Run again" : going ? "Pause" : "Carry on"}
          </button>
          {!going && !stop && (
            <button className="link" onClick={() => setNow((m) => turn(world, m, parts, luck.current))}>
              One turn
            </button>
          )}
          <button className="link" onClick={() => restart(build(luck.current))}>
            New building
          </button>
        </div>
      </Card>
    </>
  );
}

const SCENES: Record<Kind, ComponentType<Props>> = {
  transformer: Letters,
  convolutional: Eye,
  unet: Colouring,
  diffusion: Noise,
  graph: Club,
  gan: Duelists,
  recurrent: Memory,
  autoencoder: Squeezing,
  agent: Agent,
  network: Bending,
  experts: Experts,
  words: WordMap,
  trying: Trying,
  memory: Recalling,
  ring: Sharing,
  leader: Electing,
  balance: Queueing,
  cache: Caching,
  pack: Packing,
  split: Splitting,
  search: Finding,
  copies: Keeping,
  order: Multiplying,
  batch: Serving,
  shrink: Shrinking,
};
/** A working small model of the kind the paper describes. `given` holds the settings that came with a shared link. */
export default function Play({ kind, reading, given = {}, onLeave }: Props & { given?: Record<string, unknown>; onLeave: () => void }) {
  const Scene = SCENES[kind],
    [shared] = useState(() => ({ kind, given, now: {} as Record<string, unknown> })),
    [copied, setCopied] = useState("");
  const share = async () => {
    // The link holds the settings only, never anything from the visitor's paper.
    history.replaceState(null, "", `${location.pathname}#${pack({ play: kind, ...shared.now })}`);
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied("Link copied");
    } catch {
      setCopied("Copy it from the address bar");
    }
    setTimeout(() => setCopied(""), 2600);
  };
  return (
    <main className="walk playing" id="main">
      <header className="bar">
        <a className="wordmark" href="/">
          Paper Playground
        </a>
        <nav aria-label="Main">
          {reading && <span className="which">{reading.title}</span>}
          <button className="share" onClick={share} aria-live="polite">
            {copied || "Copy link"}
          </button>
          <button className="button" onClick={onLeave}>
            Leave
          </button>
        </nav>
      </header>
      <Shared value={shared}>
        <Scene kind={kind} reading={reading} />
      </Shared>
    </main>
  );
}
