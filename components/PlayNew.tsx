"use client";
import { useFrame } from "@react-three/fiber";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { scribble, SHAPES, SIDE, sketch } from "../lib/live";
import {
  ACROSS,
  alike,
  type Bend,
  Bends,
  beside,
  CRUMB,
  CURIOUS,
  DOWN,
  FEAST,
  FROM,
  GROUPS,
  HIDDEN,
  KNOWN,
  LAYOUTS,
  NAMES,
  NEURONS,
  NEW,
  PATIENT,
  type Points,
  type Reader,
  recall,
  Splits,
  SQUARES,
  type Team,
  TEAMS,
  Tries,
  Words,
} from "../lib/live-new";
import { CUT, practise, ROUGH, rough, size, strongest } from "../lib/live-sys";
import { DARK, GREY, LIGHT } from "../lib/scene";
import { flag, type Line, many, one, packLines, readLines, whole } from "../lib/share";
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
import { Slide } from "./PlayMore";
import { drawMachine, Flat, type Machine, MachineView, shade, Stage, tapped, tileAt, Word, write } from "./Stage";

// ---------- A floor that rises where the network is sure ----------
const NET = 49,
  HALF = 3.2,
  TALL = 1.5,
  FLOOR = Float32Array.from(range(NET * NET).flatMap((i) => [((i % NET) / (NET - 1)) * 2 - 1, (Math.floor(i / NET) / (NET - 1)) * 2 - 1])),
  tone = (v: number) => new THREE.Color(shade(v));
const under = (x: number, y: number) => Math.round(((y + 1) / 2) * (NET - 1)) * NET + Math.round(((x + 1) / 2) * (NET - 1));
type Ground = {
  belief: Float32Array;
  /** How dark each place is drawn, from 0 to 1. */ tint: (i: number) => number;
  exam: Points;
  still: boolean;
  onTap?: (x: number, y: number) => void;
  children?: ReactNode;
};
function Hills({ belief, tint, exam, still, onTap, children }: Ground) {
  const light = useRef<THREE.InstancedMesh>(null!),
    dark = useRef<THREE.InstancedMesh>(null!),
    now = useMemo(() => new Float32Array(NET * NET).fill(0.5), []),
    shades = useMemo(() => new Float32Array(NET * NET).fill(0.1), []),
    n = exam.group.length;
  const ground = useMemo(() => {
    const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, NET - 1, NET - 1).rotateX(-Math.PI / 2);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NET * NET * 3), 3));
    return g;
  }, []);
  const net = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      ids: number[] = [];
    for (let i = 0; i < NET; i += 4)
      for (let k = 0; k < NET - 1; k++) ids.push(i * NET + k, i * NET + k + 1, k * NET + i, (k + 1) * NET + i);
    g.setIndex(ids);
    g.setAttribute("position", ground.attributes.position);
    return g;
  }, [ground]);
  const inks = useMemo(() => range(41).map((i) => tone(i / 40)), []),
    o = useMemo(() => new THREE.Object3D(), []);
  useEffect(
    () => () => {
      ground.dispose();
      net.dispose();
    },
    [ground, net],
  );
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.05)),
      p = ground.attributes.position,
      c = ground.attributes.color;
    for (let i = 0; i < NET * NET; i++) {
      now[i] += (belief[i] - now[i]) * k;
      shades[i] += (tint(i) - shades[i]) * k;
      p.setY(i, now[i] * TALL);
      const q = inks[Math.round(shades[i] * 40)];
      c.setXYZ(i, q.r, q.g, q.b);
    }
    p.needsUpdate = c.needsUpdate = true;
    for (const [m, g, s] of [
      [light.current, 0, 0.055],
      [dark.current, 1, 0.06],
    ] as const) {
      let k = 0;
      exam.group.forEach((q, i) => {
        if (q !== g) return;
        const x = exam.at[i * 2],
          y = exam.at[i * 2 + 1];
        o.position.set(x * HALF, now[under(x, y)] * TALL + s, y * HALF);
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(k++, o.matrix);
      });
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <mesh
        geometry={ground}
        onClick={
          onTap &&
          ((e) => {
            if (tapped(e)) {
              e.stopPropagation();
              onTap(e.point.x / HALF, e.point.z / HALF);
            }
          })
        }
        onPointerOver={onTap && hand(true)}
        onPointerOut={onTap && hand(false)}
      >
        <meshBasicMaterial
          vertexColors
          toneMapped={false}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      <lineSegments geometry={net} frustumCulled={false} raycast={() => null}>
        <lineBasicMaterial color={GREY} transparent opacity={0.3} toneMapped={false} />
      </lineSegments>
      <instancedMesh ref={light} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
        <boxGeometry args={[1.7, 1.7, 1.7]} />
        <meshBasicMaterial color={LIGHT} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={dark} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </instancedMesh>
      {children}
    </>
  );
}
/** The same floor from above, for browsers without 3D. */
const flatHills = (c: CanvasRenderingContext2D, tint: (i: number) => number, exam: Points) => {
  const s = 2 / (NET - 1);
  for (let i = 0; i < NET * NET; i++) {
    c.fillStyle = shade(tint(i));
    c.fillRect(FLOOR[i * 2] - s / 2, -FLOOR[i * 2 + 1] - s / 2, s * 1.05, s * 1.05);
  }
  exam.group.forEach((g, i) => {
    c.fillStyle = g ? DARK : LIGHT;
    c.beginPath();
    c.arc(exam.at[i * 2], -exam.at[i * 2 + 1], 0.02, 0, 7);
    c.fill();
  });
};
const Legend = ({ high }: { high: string }) => (
  <p className="legend">
    <span>
      <i className="dot-real" />
      Light group
    </span>
    <span>
      <i className="dot-forged" />
      Dark group
    </span>
    <span>{high}</span>
  </p>
);

// ---------- A plain network that bends a line ----------
const makeBends = (s: Bend) => new Bends(s);
export function Bending({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [layout, setLayout] = useKept("points", 1, whole(LAYOUTS.length)),
    [layers, setLayers] = useKept("layers", 1, one(HIDDEN)),
    [neurons, setNeurons] = useKept("neurons", 4, one(NEURONS)),
    [asked, setAsked] = useState<[number, number]>();
  const set = useMemo(() => ({ layout, layers, neurons }), [layout, layers, neurons]),
    shape = layers ? `${neurons} neurons${layers > 1 ? ", twice" : ""}` : "no hidden layer",
    { model, right, rounds, done, early, tick, runs } = useLesson("bends", set, makeBends, `${LAYOUTS[layout]}, ${shape}`);
  const belief = useMemo(() => model?.believe(FLOOR), [model, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const tint = useCallback((i: number) => 0.04 + (belief?.[i] ?? 0) * 0.34, [belief]),
    says = asked && belief ? belief[under(...asked)] : undefined,
    label = `Two groups of points on a floor that rises where the network expects the dark group. It sorts ${percent(right)} of new points correctly.`;
  const tap = (x: number, y: number) => setAsked([Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))]);
  return (
    <>
      {device &&
        model &&
        belief &&
        (device.gl ? (
          <Stage size={[-HALF, 0, HALF, HALF, 1.4, -HALF]} side={0.45} tilt={0.8} room={room} still={device.still} label={label}>
            <Hills belief={belief} tint={tint} exam={model.exam} still={device.still} onTap={tap}>
              {asked && says !== undefined && (
                <>
                  <mesh position={[asked[0] * HALF, says * TALL + 0.35, asked[1] * HALF]} raycast={() => null}>
                    <cylinderGeometry args={[0.025, 0.025, 0.7, 8]} />
                    <meshBasicMaterial color={DARK} toneMapped={false} />
                  </mesh>
                  <Word
                    up
                    sign={{
                      text: `${says > 0.5 ? "Dark" : "Light"}, ${percent(Math.max(says, 1 - says))} sure`,
                      x: asked[0] * HALF,
                      y: says * TALL + 0.95,
                      size: 0.42,
                      look: says > 0.5 ? "lit" : "box",
                    }}
                    z={asked[1] * HALF}
                  />
                </>
              )}
            </Hills>
          </Stage>
        ) : (
          <Flat
            size={[-1.1, -1.1, 1.1, 1.1]}
            room={room}
            label={label}
            onTap={(x, y) => tap(x, -y)}
            draw={(c) => {
              flatHills(c, tint, model.exam);
              if (asked && says !== undefined)
                write(c, {
                  text: `${says > 0.5 ? "Dark" : "Light"}, ${percent(Math.max(says, 1 - says))} sure`,
                  x: asked[0] * 0.7,
                  y: -asked[1],
                  size: 0.13,
                  look: "lit",
                });
            }}
          />
        ))}
      <Card
        card={card}
        title="Bend a line around the points"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ layers }} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                The floor is every place a point could be. It rises and darkens where the network expects the dark group. The steep part is
                where it draws the line.
              </p>
              <p>Each neuron makes one soft cut across the floor. The next layer adds the cuts up, and that is how a line gets bends.</p>
              <p>
                It learns by tracing each mistake back to the numbers that caused it, the method{" "}
                <a href="https://doi.org/10.1038/323533a0">Rumelhart, Hinton and Williams described in 1986</a>.
              </p>
            </details>
          </>
        }
        tries={[
          {
            say: "It is learning to keep the two groups apart. Tap the floor to ask what it expects there.",
            done: !!asked && (done || rounds > 100),
          },
          {
            say: "Take the hidden layer away, and let it learn.",
            done: layout === 1 && layers === 0 && done,
            guess: {
              ask: "Without a hidden layer it can only make one straight cut. Can that separate a ring?",
              options: ["Yes", "No"],
              right: right > 0.9 ? 0 : 1,
            },
            result: `It got ${percent(right)} right. Guessing gives about 50%.`,
          },
          {
            say: "Now the spiral: one hidden layer with 2 neurons.",
            done: layout === 2 && layers === 1 && neurons === 2 && done,
            guess: { ask: "Is one layer of 2 neurons enough to follow a spiral?", options: ["Yes", "No"], right: right > 0.95 ? 0 : 1 },
            result: `It got ${percent(right)}.`,
          },
          {
            say: "Give it two layers of 8 neurons.",
            done: layout === 2 && layers === 2 && neurons === 8 && done,
            result: `It got ${percent(right)}. More neurons, more bends.`,
          },
        ]}
      >
        <Legend high="Higher: surer of the dark group" />
        <Progress right={right} rounds={rounds} done={done} early={early} what="of new points sorted correctly" />
        <Chips name="Points" items={LAYOUTS} on={(i) => i === layout} pick={setLayout} />
        <Chips name="Hidden layers" items={["None", 1, 2]} on={(i) => HIDDEN[i] === layers} pick={(i) => setLayers(HIDDEN[i])} />
        {layers > 0 && (
          <Chips name="Neurons in each layer" items={NEURONS} on={(i) => NEURONS[i] === neurons} pick={(i) => setNeurons(NEURONS[i])} />
        )}
      </Card>
    </>
  );
}

// ---------- The same network with fewer and rougher numbers ----------
const RING: Bend = { layout: 1, layers: 2, neurons: 8 },
  PRACTICE = 300,
  CUTS = ["None", "Half", "80%", "95%"];
export function Shrinking({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [bits, setBits] = useKept("bits", ROUGH[0], one(ROUGH)),
    [cut, setCut] = useKept("cut", CUT[0], one(CUT)),
    [more, setMore] = useKept("more", false, flag),
    [turn, redraw] = useState(0);
  const { model, right, rounds, done, early, tick } = useLesson("bends", RING, makeBends, "Full network");
  // A second copy of the network takes the cuts and may practise again. A third holds the numbers as they would be stored.
  const small = useMemo(() => {
    if (!model) return;
    const keep = strongest(model.weights, cut),
      net = new Bends(RING);
    rough(model.weights, keep, 32).forEach((v, i) => net.weights[i].v.set(v));
    return { keep, net, show: new Bends(RING), rounds: 0 };
  }, [model, tick, cut, more]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!small || !more || !cut || !done) return;
    const t = setInterval(() => {
      if (small.rounds >= PRACTICE) return;
      for (let i = 0; i < 6; i++) practise(small.net, small.keep);
      small.rounds += 6;
      redraw((n) => n + 1);
    }, 60);
    return () => clearInterval(t);
  }, [small, more, cut, done]);
  const seen = useMemo(() => {
    if (!small) return;
    rough(small.net.weights, small.keep, bits).forEach((v, i) => small.show.weights[i].v.set(v));
    return { belief: small.show.believe(FLOOR), right: small.show.test(), space: size(small.keep, bits) };
  }, [small, bits, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const tint = useCallback((i: number) => 0.04 + (seen?.belief[i] ?? 0) * 0.34, [seen]),
    now = seen?.right ?? 0,
    practised = !!small && small.rounds >= PRACTICE,
    links = model ? model.weights.filter((w) => w.r > 1).reduce((n, w) => n + w.v.length, 0) : 0;
  const how = [bits < 32 && `${bits}-bit numbers`, cut > 0 && `${CUTS[CUT.indexOf(cut)].toLowerCase()} of its connections cut`]
      .filter(Boolean)
      .join(" and "),
    says = !done
      ? "The full network is still learning."
      : how
        ? `With ${how}${more && cut ? `, after ${small?.rounds ?? 0} rounds of new practice` : ""}, it sorts ${percent(now)} of new points correctly and its numbers take ${percent(seen?.space ?? 1)} of the space. The full network got ${percent(right)}.`
        : `The full network sorts ${percent(right)} of new points correctly.`;
  const label = `Two groups of points on a floor that rises where the network expects the dark group. ${says}`,
    same = now >= right - 0.02 ? 0 : 1;
  return (
    <>
      {device &&
        model &&
        seen &&
        (device.gl ? (
          <Stage size={[-HALF, 0, HALF, HALF, 1.4, -HALF]} side={0.45} tilt={0.8} room={room} still={device.still} label={label}>
            <Hills belief={seen.belief} tint={tint} exam={model.exam} still={device.still} />
          </Stage>
        ) : (
          <Flat size={[-1.1, -1.1, 1.1, 1.1]} room={room} label={label} draw={(c) => flatHills(c, tint, model.exam)} />
        ))}
      <Card
        card={card}
        title="Shrink a network"
        note={COPY}
        paper={
          <>
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                The floor is every place a point could be. It rises and darkens where the network expects the dark group. This network has{" "}
                {links} connections, and each is a number stored in 32 bits.
              </p>
              <p>
                There are two ways to make it smaller. Rougher numbers: each is replaced by the nearest of a few evenly spaced values, 256
                of them with 8 bits and only two with 1 bit. Fewer connections: the weakest are set to zero. Afterwards the network can
                practise again while the cut connections stay cut.
              </p>
              <p>The space shown counts only the numbers kept. A real file must also note where each one belongs.</p>
              <p>
                Cutting the weakest connections and then practising again is the method of{" "}
                <a href="https://arxiv.org/abs/1506.02626">
                  Learning both Weights and Connections for Efficient Neural Networks, by Han and three others, 2015
                </a>
                . Running a network on 8-bit whole numbers is worked out by{" "}
                <a href="https://arxiv.org/abs/1712.05877">Jacob and seven others, 2017</a>. This network is tiny, so it has far less to
                spare than the large ones in those papers.
              </p>
            </details>
          </>
        }
        tries={[
          { say: "Wait until it has learned to tell the ring from the middle.", done: done && bits === 32 && !cut, result: says },
          {
            say: "Store every number in 8 bits instead of 32.",
            done: done && bits === 8 && !cut,
            guess: {
              ask: "Each number must now be one of 256 values, and takes a quarter of the space. Will it sort the points as well?",
              options: ["Just as well", "Clearly worse"],
              right: same,
            },
            result: says,
          },
          { say: "Now 1 bit: every number becomes one of two values.", done: done && bits === 1 && !cut, result: says },
          {
            say: "Back to 32 bits, and cut half of the connections.",
            done: done && bits === 32 && cut === CUT[1] && !more,
            guess: {
              ask: "The weaker half of its connections is removed, and nothing else changes. Does it still sort the points?",
              options: ["Just as well", "Clearly worse"],
              right: same,
            },
            result: says,
          },
          {
            say: "Let it practise again with those connections gone.",
            done: done && cut === CUT[1] && more && practised,
            guess: {
              ask: "It practises again, and the cut connections stay cut. Can it get back to where the full network was?",
              options: ["Yes", "No"],
              right: same,
            },
            result: says,
          },
          {
            say: "Cut 95% and let it practise.",
            done: done && cut === CUT[3] && more && practised,
            result: `${says}${now < 0.6 ? " Guessing gives about 50%: too little is left to learn with." : ""}`,
          },
        ]}
      >
        <Legend high="Higher: surer of the dark group" />
        <Progress right={right} rounds={rounds} done={done} early={early} what="of new points sorted correctly by the full network" />
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips name="Bits for each number" items={ROUGH} on={(i) => ROUGH[i] === bits} pick={(i) => setBits(ROUGH[i])} />
        <Chips name="Connections cut" items={CUTS} on={(i) => CUT[i] === cut} pick={(i) => setCut(CUT[i])} />
        {cut > 0 && (
          <Chips name="After cutting" items={["Leave it", "Practise again"]} on={(i) => !!i === more} pick={(i) => setMore(!!i)} />
        )}
      </Card>
    </>
  );
}

// ---------- A team of specialists ----------
const makeSplits = (s: Team) => new Splits(s),
  SHADES = [0.06, 0.4, 0.2, 0.55, 0.12, 0.47, 0.28, 0.62],
  LETTERS = "ABCDEFGH";
export function Experts({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [experts, setExperts] = useKept("experts", 4, one(TEAMS)),
    [home, setHome] = useKept<number[]>("home", [], many(8)),
    off = useMemo(() => home.filter((e) => e < experts), [home, experts]);
  const set = useMemo(() => ({ experts }), [experts]),
    { model, right, rounds, done, early, tick, runs } = useLesson("splits", set, makeSplits, `${experts} expert${experts > 1 ? "s" : ""}`);
  const here = model?.set.experts === experts,
    floor = useMemo(() => (model && here ? model.ask(FLOOR, off) : undefined), [model, here, off, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const exam = useMemo(() => {
    if (!model || !here) return;
    const { who } = model.ask(model.exam.at, off);
    return { share: range(experts).map((e) => who.filter((w) => w === e).length / who.length), right: model.test(off) };
  }, [model, here, experts, off, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(floor);
  if (floor) last.current = floor;
  const show = floor ?? last.current;
  const tint = useCallback((i: number) => (show ? SHADES[show.who[i]] : 0.1), [show]);
  /** The middle of each expert's part of the floor. */
  const signs = useMemo(() => {
    if (!show) return [];
    const sum = range(8).map(() => [0, 0, 0]);
    show.who.forEach((e, i) => {
      sum[e][0] += FLOOR[i * 2];
      sum[e][1] += FLOOR[i * 2 + 1];
      sum[e][2]++;
    });
    return sum.flatMap(([x, y, n], e) => (n > NET * NET * 0.02 ? [{ e, x: x / n, y: y / n }] : []));
  }, [show]);
  const send = (e: number) => {
      const next = off.includes(e) ? off.filter((k) => k !== e) : [...off, e];
      if (next.length < experts) setHome(next);
    },
    tap = (x: number, y: number) => {
      if (show) send(show.who[under(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)))]);
    };
  const now = off.length ? (exam?.right ?? 0) : right,
    busiest = exam ? exam.share.indexOf(Math.max(...exam.share)) : 0,
    label = `A floor split between ${experts} experts. ${percent(now)} of new points sorted correctly.`;
  return (
    <>
      {device &&
        model &&
        show &&
        (device.gl ? (
          <Stage size={[-HALF, 0, HALF, HALF, 1.7, -HALF]} side={0.35} tilt={0.85} room={room} still={device.still} label={label}>
            <Hills belief={show.belief} tint={tint} exam={model.exam} still={device.still} onTap={tap}>
              {signs.map(({ e, x, y }) => (
                <Word
                  key={e}
                  up
                  sign={{ text: LETTERS[e], x: x * HALF, y: show.belief[under(x, y)] * TALL + 0.55, size: 0.5, look: "lit" }}
                  z={y * HALF}
                />
              ))}
            </Hills>
          </Stage>
        ) : (
          <Flat
            size={[-1.1, -1.1, 1.1, 1.1]}
            room={room}
            label={label}
            onTap={(x, y) => tap(x, -y)}
            draw={(c) => {
              flatHills(c, tint, model.exam);
              signs.forEach(({ e, x, y }) => write(c, { text: LETTERS[e], x, y: -y, size: 0.16, look: "lit" }));
            }}
          />
        ))}
      <Card
        card={card}
        title="Send each point to a specialist"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                Each shade is one expert&apos;s part of the floor. An expert can only make a single straight cut. Nobody told them how to
                share the work: a small router learned that alongside them.
              </p>
              <p>
                Large language models use the same idea. A router picks a few experts for each piece of text, so the model can be large
                while only a small part of it runs. Shown by <a href="https://arxiv.org/abs/1701.06538">Shazeer and others in 2017</a>,
                building on <a href="https://doi.org/10.1162/neco.1991.3.1.79">Jacobs and others, 1991</a>.
              </p>
            </details>
          </>
        }
        tries={[
          { say: "The two groups meet along a wave. Watch the experts split the floor between them.", done: done || rounds > 700 },
          {
            say: "Leave just one expert, and let it learn.",
            done: experts === 1 && done,
            guess: {
              ask: "What if one expert has to do all of it?",
              options: ["About as good", "Clearly worse"],
              right: right > 0.92 ? 0 : 1,
            },
            result: `Alone it got ${percent(right)} right.`,
          },
          {
            say: "Go back to 4 experts. When they have learned, tap the busiest one's part of the floor to send it home.",
            done: experts === 4 && done && off.length > 0,
            guess: {
              ask: "Four experts again. If the busiest one goes home, can the others cover for it?",
              options: ["Yes", "No"],
              right: (exam?.right ?? 0) > right - 0.05 ? 0 : 1,
            },
            result: `The score went from ${percent(right)} to ${percent(exam?.right ?? 0)}.`,
          },
        ]}
      >
        <Legend high="Each shade: one expert's part" />
        <Progress
          right={now}
          rounds={rounds}
          done={done}
          early={early}
          what={off.length ? `sorted correctly without ${off.map((e) => LETTERS[e]).join(", ")}` : "of new points sorted correctly"}
        />
        <Chips
          name="Experts"
          items={TEAMS}
          on={(i) => TEAMS[i] === experts}
          pick={(i) => {
            setExperts(TEAMS[i]);
            setHome([]);
          }}
        />
        {experts > 1 && (
          <Chips
            name="Who is at work"
            items={range(experts).map((e) => `${LETTERS[e]} ${off.includes(e) ? "home" : percent(exam?.share[e] ?? 0)}`)}
            on={(e) => !off.includes(e)}
            pick={send}
          />
        )}
        {experts > 1 && <p>The number is the share of points each one gets. {LETTERS[busiest]} is the busiest.</p>}
      </Card>
    </>
  );
}

// ---------- A map of words ----------
const makeWords = (s: Reader) => new Words(s),
  BALL = 3,
  FRONT = new THREE.Vector3(0.3, 0.42, 0.86).normalize(),
  USED = ["Never", ...GROUPS];
/** Words of one kind end up almost on top of each other, so they are nudged apart until every name can be read. */
function spread(from: [number, number, number][], shown: number[]) {
  const p = from.map((q) => new THREE.Vector3(...q)),
    d = new THREE.Vector3();
  for (let turn = 0; turn < 60; turn++)
    for (const i of shown)
      for (const j of shown) {
        if (j <= i) continue;
        const far = d.subVectors(p[i], p[j]).length();
        if (far >= 0.5) continue;
        if (far < 1e-3) d.set(0.1, 0.05 * (i + 1), 0.02 * j);
        d.setLength((0.5 - far) * 0.25);
        p[i].add(d).normalize();
        p[j].sub(d).normalize();
      }
  return p.map((q): [number, number, number] => [q.x, q.y, q.z]);
}
function Sky({
  places,
  shown,
  picked,
  near,
  still,
  onTap,
}: {
  places: [number, number, number][];
  shown: number[];
  picked: number;
  near: number[];
  still: boolean;
  onTap: (i: number) => void;
}) {
  const ball = useRef<THREE.Group>(null!),
    spots = useRef<(THREE.Group | null)[]>([]),
    face = useMemo(() => new THREE.Quaternion(), []),
    threads = useMemo(() => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
      return g;
    }, []),
    v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => () => threads.dispose(), [threads]);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-5 * Math.min(dt, 0.05)),
      line = threads.attributes.position.array as Float32Array;
    // The word in use always comes round to the front.
    ball.current.quaternion.slerp(face.setFromUnitVectors(v.set(...places[picked]), FRONT), k * 0.5);
    shown.forEach((i) => {
      const s = spots.current[i];
      if (s) s.position.lerp(v.set(...places[i]).multiplyScalar(BALL), s.userData.set ? k : 1).setLength(BALL);
      if (s) s.userData.set = true;
    });
    near.forEach((i, n) => {
      const a = spots.current[picked]?.position,
        b = spots.current[i]?.position;
      if (a && b) line.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6);
    });
    threads.attributes.position.needsUpdate = true;
  });
  return (
    <group ref={ball}>
      <mesh raycast={() => null}>
        <sphereGeometry args={[BALL * 0.985, 28, 18]} />
        <meshBasicMaterial color={GREY} wireframe transparent opacity={0.12} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments geometry={threads} frustumCulled={false} raycast={() => null}>
        <lineBasicMaterial color={DARK} toneMapped={false} />
      </lineSegments>
      {shown.map((i) => (
        <group
          key={i}
          ref={(g) => {
            spots.current[i] = g;
          }}
        >
          <mesh raycast={() => null}>
            <sphereGeometry args={[i === picked ? 0.13 : 0.08, 16, 16]} />
            <meshBasicMaterial color={DARK} toneMapped={false} />
          </mesh>
          <mesh
            onClick={(e) => {
              if (tapped(e)) {
                e.stopPropagation();
                onTap(i);
              }
            }}
            onPointerOver={hand(true)}
            onPointerOut={hand(false)}
          >
            <sphereGeometry args={[0.42, 10, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <Word
            up
            sign={{
              text: NAMES[i],
              x: 0,
              y: 0.32,
              size: 0.4,
              look: i === picked ? "lit" : near.includes(i) || i === KNOWN ? "box" : undefined,
            }}
            z={0}
          />
        </group>
      ))}
    </group>
  );
}
export function WordMap({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [as, setAs] = useKept("used", -1, (v) => (v === -1 ? -1 : whole(GROUPS.length)(v))),
    [mixed, setMixed] = useKept("mixed", false, flag),
    [picked, setPicked] = useKept("word", 0, whole(NAMES.length)),
    [touched, setTouched] = useState(false);
  const set = useMemo(() => ({ as, mixed }), [as, mixed]),
    { model, right, rounds, done, early, tick, runs } = useLesson(
      "words",
      set,
      makeWords,
      `${mixed ? "Mixed-up words" : "Real sentences"}${as >= 0 ? `, ${NEW} as ${GROUPS[as].toLowerCase()}` : ""}`,
    );
  const word = as < 0 && picked === KNOWN ? 0 : picked,
    shown = useMemo(() => range(as < 0 ? KNOWN : NAMES.length), [as]),
    view = useMemo(
      () =>
        model && {
          places: spread(model.places(), shown),
          near: model
            .near(word)
            .filter((i) => i < KNOWN || as >= 0)
            .slice(0, 3),
        },
      [model, word, as, shown, tick],
    ); // eslint-disable-line react-hooks/exhaustive-deps
  const read = useMemo(() => {
    const m = new Words({ as, mixed }),
      r = seeded(31);
    let all = range(40).map(() => m.say(r));
    if (as >= 0) all = [...all.filter((s) => s.includes(NEW)), ...all];
    return all.slice(0, 3).map((s) => s.join(" "));
  }, [as, mixed]);
  const tap = (i: number) => {
      setPicked(i);
      setTouched(true);
    },
    close = view?.near.map((i) => NAMES[i]).join(", ") ?? "",
    kin =
      as >= 0 && model
        ? model
            .near(KNOWN)
            .slice(0, 3)
            .filter((i) => i >> 2 === as).length
        : 0,
    label = `${shown.length} words on a ball. Closest to ${NAMES[word]}: ${close}.`;
  return (
    <>
      {device &&
        view &&
        (device.gl ? (
          <Stage
            size={[-BALL * 0.85, -BALL * 0.9, BALL * 0.6, BALL * 0.85, BALL * 0.95, -BALL * 0.6]}
            side={0.4}
            tilt={0.3}
            room={room}
            still={device.still}
            label={label}
          >
            <Sky places={view.places} shown={shown} picked={word} near={view.near} still={device.still} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-3.8, -3.6, 3.8, 3.8]}
            room={room}
            label={label}
            onTap={(x, y) => {
              const far = (i: number) => Math.hypot(view.places[i][0] * BALL - x, view.places[i][1] * BALL - y);
              tap(shown.reduce((a, b) => (far(b) < far(a) ? b : a)));
            }}
            draw={(c) => {
              for (const i of shown) {
                const [x, y] = view.places[i];
                c.fillStyle = DARK;
                c.beginPath();
                c.arc(x * BALL, y * BALL, 0.06, 0, 7);
                c.fill();
                write(c, {
                  text: NAMES[i],
                  x: x * BALL,
                  y: y * BALL + 0.25,
                  size: 0.34,
                  look: i === word ? "lit" : view.near.includes(i) ? "box" : undefined,
                });
              }
            }}
          />
        ))}
      <Card
        card={card}
        title="Words that keep the same company"
        note={COPY}
        paper={
          <>
            <Runs runs={runs} />
            <Paper kind={kind} reading={reading} here={{ width: 3 }} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                Each word is three numbers, shown as a place on a ball, nudged apart where names would overlap. The network practises one
                thing: from a word, guess the words beside it. Words with the same neighbours end up with similar numbers.
              </p>
              <p>
                We made the sentences up from a few patterns, so its world is tiny. Real word maps read billions of words and use hundreds
                of numbers each. The method is skip-gram, from <a href="https://arxiv.org/abs/1301.3781">Mikolov and others, 2013</a>.
              </p>
            </details>
          </>
        }
        tries={[
          {
            say: "It reads short sentences, and nobody tells it what a word means. Tap a word to see its closest neighbours.",
            done: touched && (done || rounds > 100),
          },
          {
            say: `Teach it a made-up word: use “${NEW}” wherever a food could go.`,
            done: as === 1 && !mixed && done,
            guess: {
              ask: `“${NEW}” is not a word. If sentences use it like a food, where will it land?`,
              options: ["Among the foods", "On its own"],
              right: kin > 1 ? 0 : 1,
            },
            result: `${kin} of its 3 closest words are foods.`,
          },
          {
            say: "Mix up the words, so that no word keeps its usual neighbours.",
            done: mixed && done,
            guess: {
              ask: "What if every sentence is random words? Will the groups still form?",
              options: ["Yes", "No"],
              right: right > 0.6 ? 0 : 1,
            },
            result: `Only ${percent(right)} of words sit next to one of their own kind.`,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          Closest to {NAMES[word]}: {close}.
        </p>
        <Progress right={right} rounds={rounds} done={done} early={early} what="of words sit next to one of their own kind" />
        <Chips
          name={`Use “${NEW}” like`}
          items={USED}
          on={(i) => i - 1 === as}
          pick={(i) => {
            setAs(i - 1);
            if (i) setPicked(KNOWN);
          }}
        />
        <Chips name="Sentences" items={["Real", "Mixed up"]} on={(i) => !!i === mixed} pick={(i) => setMixed(!!i)} />
        <div>
          <p>Some of what it reads</p>
          <ul className="heard">
            {read.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <Chips name="Look at a word" items={shown.map((i) => NAMES[i])} on={(i) => i === word} pick={tap} />
      </Card>
    </>
  );
}

// ---------- Learning by trying ----------
const T = 0.8,
  put = (s: number): [number, number] => [((s % ACROSS) - (ACROSS - 1) / 2) * T, (Math.floor(s / ACROSS) - (DOWN - 1) / 2) * T],
  LEVEL = 1.7,
  /** Compared with the best square, and steepened: neighbouring squares promise nearly the same. */ rise = (v: number, top: number) =>
    v > 0 ? 0.06 + 0.94 * Math.min(1, v / top) ** 4 : 0,
  CRUMBLE = 0.3,
  HABITS = ["Never", "Often", "Always"],
  PATIENCE = ["Patient", "Impatient"];
type Field = {
  worth: Float32Array;
  best: number[];
  path: number[];
  last: number[];
  wall: readonly boolean[];
  still: boolean;
  onTap: (s: number) => void;
};
function Yard({ worth, best, path, last, wall, still, onTap }: Field) {
  const mesh = useRef<THREE.InstancedMesh>(null!),
    pips = useRef<THREE.InstancedMesh>(null!),
    walker = useRef<THREE.Mesh>(null!),
    now = useMemo(() => new Float32Array(SQUARES).fill(0.05), []),
    o = useMemo(() => new THREE.Object3D(), []),
    step = useRef(0),
    inks = useMemo(() => range(41).map((i) => tone(i / 40)), []),
    trip = useRef(last);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.05));
    step.current += dt * 9;
    if (Math.floor(step.current) >= trip.current.length + 3) {
      step.current = 0;
      trip.current = last;
    }
    const top = Math.max(...worth, 0.01);
    for (let s = 0; s < SQUARES; s++) {
      const [x, z] = put(s),
        goal = wall[s] ? 0.62 : 0.05 + (s === FEAST ? 1 : s === CRUMB ? CRUMBLE : rise(worth[s], top)) * LEVEL;
      now[s] += (goal - now[s]) * k;
      o.position.set(x, now[s] / 2, z);
      o.rotation.set(0, 0, 0);
      o.scale.set(T * 0.93, now[s], T * 0.93);
      o.updateMatrix();
      mesh.current.setMatrixAt(s, o.matrix);
      mesh.current.setColorAt(s, inks[wall[s] ? 40 : Math.round((0.03 + ((now[s] - 0.05) / LEVEL) * 0.5) * 40)]);
    }
    // A small wedge on each square points the way it would go.
    let n = 0;
    for (let s = 0; s < SQUARES; s++) {
      if (wall[s] || best[s] < 0 || s === CRUMB || s === FEAST) continue;
      const [x, z] = put(s),
        on = path.includes(s);
      o.position.set(x, now[s] + 0.03, z);
      o.rotation.set(0, [0, Math.PI, -Math.PI / 2, Math.PI / 2][best[s]], 0);
      o.scale.setScalar(on ? 1.5 : 0.8);
      o.updateMatrix();
      pips.current.setMatrixAt(n, o.matrix);
      pips.current.setColorAt(n++, inks[on ? 40 : 22]);
    }
    pips.current.count = n;
    const at = trip.current[Math.min(trip.current.length - 1, Math.floor(step.current))],
      [x, z] = put(at);
    walker.current.position.lerp(o.position.set(x, now[at] + 0.24, z), still ? 1 : 1 - Math.exp(-22 * Math.min(dt, 0.05)));
    for (const m of [mesh.current, pips.current]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });
  const wedge = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0.17, 0, 0, -0.1, 0, -0.12, -0.1, 0, 0.12]), 3));
    return g;
  }, []);
  useEffect(() => () => wedge.dispose(), [wedge]);
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, SQUARES]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pips} args={[undefined, undefined, SQUARES]} geometry={wedge} frustumCulled={false} raycast={() => null}>
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      {range(SQUARES).map((s) => {
        const [x, z] = put(s);
        return (
          <mesh
            key={s}
            position={[x, 0.3, z]}
            onClick={(e) => {
              if (tapped(e)) {
                e.stopPropagation();
                onTap(s);
              }
            }}
            onPointerOver={hand(true)}
            onPointerOut={hand(false)}
          >
            <boxGeometry args={[T, 0.6, T]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        );
      })}
      <mesh ref={walker} raycast={() => null}>
        <sphereGeometry args={[0.2, 20, 20]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </mesh>
      {(
        [
          [FROM, "Start"],
          [CRUMB, "1 point"],
          [FEAST, "10 points"],
        ] as const
      ).map(([s, t]) => (
        <Word
          key={s}
          up
          sign={{
            text: t,
            x: put(s)[0],
            y: (s === FEAST ? LEVEL : s === CRUMB ? CRUMBLE * LEVEL : 0) + 0.75,
            size: 0.42,
            look: s === FROM ? "box" : "lit",
          }}
          z={put(s)[1]}
        />
      ))}
    </>
  );
}
const FULL = 1500,
  readWalls = (v: unknown) => {
    const w = many(SQUARES)(v);
    return w && !w.some((s) => s === FROM || s === CRUMB || s === FEAST) ? w : undefined;
  },
  BLOCK = [22, 31, 40];
const reach = (wall: readonly boolean[]) => {
  const seen = new Set([FROM]);
  for (const s of seen)
    for (const m of range(4)) {
      const to = beside(s, m);
      if (!wall[to]) seen.add(to);
    }
  return seen.has(CRUMB) && seen.has(FEAST);
};
export function Trying({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [curious, setCurious] = useKept("curious", 0, one(CURIOUS)),
    [patient, setPatient] = useKept("patient", 0.95, one(PATIENT)),
    [walls, setWalls] = useKept<number[]>("walls", [], readWalls),
    [built, setBuilt] = useState(false),
    [blocked, setBlocked] = useState(""),
    [again, setAgain] = useState(0);
  const wall = useMemo(() => range(SQUARES).map((s) => walls.includes(s)), [walls]),
    now = useRef(wall),
    [shown, setShown] = useState<{ worth: Float32Array; best: number[]; path: number[]; last: number[]; count: number; key: string }>(),
    key = `${curious},${patient},${again}`;
  now.current = wall;
  useEffect(() => {
    const t = new Tries(curious, patient);
    let stop = false,
      seen = now.current,
      most = FULL,
      timer: ReturnType<typeof setTimeout>;
    const show = () =>
      setShown({
        worth: Float32Array.from(range(SQUARES), (s) => t.top(s)),
        best: range(SQUARES).map((s) => {
          const w = [...t.worth.subarray(s * 4, s * 4 + 4)],
            top = Math.max(...w);
          return top > 0 ? w.indexOf(top) : -1;
        }),
        path: t.plan(now.current),
        last: t.last,
        count: t.count,
        key: `${curious},${patient},${again}`,
      });
    // New walls do not make it forget, but they give it more tries to find a way round.
    const go = () => {
      if (stop) return;
      if (seen !== now.current) {
        seen = now.current;
        most = t.count + FULL;
      }
      if (t.count < most) {
        const n = Math.min(most - t.count, t.count < 20 ? 1 : t.count < 200 ? 6 : 50);
        for (let i = 0; i < n; i++) t.step(now.current);
        show();
      }
      timer = setTimeout(go, t.count < 20 ? 170 : 70);
    };
    show();
    go();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [curious, patient, again]);
  const live = shown?.key === key ? shown : undefined,
    end = live?.path.at(-1),
    done = !!live && live.count >= FULL,
    says = !live
      ? "Starting."
      : end === FEAST
        ? `Its best plan reaches the 10 points in ${live.path.length - 1} steps.`
        : end === CRUMB
          ? `Its best plan stops at the 1 point, ${live.path.length - 1} steps away.`
          : "It has no plan yet.",
    label = `A yard of squares that rise where the learner expects a prize. ${says}`;
  const tap = (s: number) => {
      if (s === FROM || s === CRUMB || s === FEAST) return;
      const next = walls.includes(s) ? walls.filter((w) => w !== s) : [...walls, s];
      if (!reach(range(SQUARES).map((k) => next.includes(k)))) {
        setBlocked("A wall there would leave no way through.");
        return;
      }
      setBlocked("");
      setWalls(next);
      setBuilt(true);
    },
    w = (ACROSS * T) / 2,
    d = (DOWN * T) / 2;
  return (
    <>
      {device &&
        shown &&
        (device.gl ? (
          <Stage size={[-w, 0, d, w, 2, -d]} side={0.4} tilt={0.8} room={room} still={device.still} label={label}>
            <Yard worth={shown.worth} best={shown.best} path={shown.path} last={shown.last} wall={wall} still={device.still} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-w, -d, w, d]}
            room={room}
            label={label}
            onTap={(x, y) =>
              tap(
                Math.min(DOWN - 1, Math.max(0, Math.floor((d - y) / T))) * ACROSS +
                  Math.min(ACROSS - 1, Math.max(0, Math.floor((x + w) / T))),
              )
            }
            draw={(c) => {
              range(SQUARES).forEach((s) => {
                const [x, z] = put(s);
                c.fillStyle = shade(wall[s] ? 1 : 0.03 + rise(shown.worth[s], Math.max(...shown.worth, 0.01)) * 0.5);
                c.fillRect(x - T * 0.46, -z - T * 0.46, T * 0.92, T * 0.92);
              });
              c.strokeStyle = DARK;
              c.lineWidth = 0.07;
              c.beginPath();
              shown.path.forEach((s, i) => {
                const [x, z] = put(s);
                c[i ? "lineTo" : "moveTo"](x, -z);
              });
              c.stroke();
              for (const [s, t] of [
                [FROM, "Start"],
                [CRUMB, "1"],
                [FEAST, "10"],
              ] as const)
                write(c, { text: t, x: put(s)[0], y: -put(s)[1], size: 0.36, look: "lit" });
            }}
          />
        ))}
      <Card
        card={card}
        title="Learn from prizes alone"
        note="Learning on your device now. A small table of guesses, where large systems use a neural network"
        paper={
          <>
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                A square rises when the learner expects a prize from there. It starts knowing nothing. Each time a step goes better than
                expected, it raises its guess for the square before, so the hill grows backwards from the prize.
              </p>
              <p>
                &ldquo;New moves&rdquo; is how often it picks a step at random: never, 7 times in 10, or always. An impatient learner counts
                a prize as half as good for every extra step.
              </p>
              <p>
                The method is Q-learning, by <a href="https://doi.org/10.1007/BF00992698">Watkins and Dayan, 1992</a>. In 2013{" "}
                <a href="https://arxiv.org/abs/1312.5602">DeepMind joined it to a neural network</a> to play Atari games.
              </p>
            </details>
          </>
        }
        tries={[
          {
            say: "Watch it try. It repeats whatever worked before, and never tries anything new.",
            done: curious === 0 && done,
            guess: {
              ask: "There is 1 point close by and 10 points far away. It repeats whatever worked first. Where will it end up?",
              options: ["At the 1 point", "At the 10 points"],
              right: end === CRUMB ? 0 : 1,
            },
            result: says,
          },
          {
            say: "Let it try something new often.",
            done: curious === CURIOUS[1] && patient === 0.95 && done,
            guess: {
              ask: "What if it often tries a random step instead?",
              options: ["It finds the 10 points", "It gets lost"],
              right: end === FEAST ? 0 : 1,
            },
            result: says,
          },
          {
            say: "Tap the yard to put a wall in its way.",
            done: built && !!live && live.count > 50,
            result: "It has to change its guesses to get round.",
          },
          {
            say: "Make it impatient.",
            done: patient === 0.5 && done,
            guess: {
              ask: "Now each extra step halves what a prize is worth to it. Will it still go for the 10 points?",
              options: ["Yes", "No"],
              right: end === FEAST ? 0 : 1,
            },
            result: says,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <p>{(live?.count ?? 0).toLocaleString("en-GB")} tries so far. Higher squares promise more.</p>
        <p role="status" className="problem">
          {blocked}
        </p>
        <Chips name="New moves" items={HABITS} on={(i) => CURIOUS[i] === curious} pick={(i) => setCurious(CURIOUS[i])} />
        <Chips name="Character" items={PATIENCE} on={(i) => PATIENT[i] === patient} pick={(i) => setPatient(PATIENT[i])} />
        <div className="row">
          <button className="button" onClick={() => setAgain(again + 1)}>
            Forget and start over
          </button>
          {walls.length ? (
            <button className="link" onClick={() => setWalls([])}>
              Clear the walls
            </button>
          ) : (
            <button
              className="link"
              onClick={() => {
                setWalls(BLOCK);
                setBuilt(true);
                setBlocked("");
              }}
            >
              Add a wall
            </button>
          )}
        </div>
      </Card>
    </>
  );
}

// ---------- A memory you can damage ----------
const RULES = ["1982", "2020"],
  FEW = 6,
  first = (k: number) => scribble(k, seeded(k + 1)).map((l) => l.map(([x, y]): [number, number] => [x * 0.62, y * 0.62])),
  START = [first(0), first(2)];
const readAll = (v: unknown) => {
  if (!Array.isArray(v) || !v.length || v.length > FEW) return undefined;
  const all = v.map(readLines);
  return all.every((l) => l?.length) ? (all as Line[][]) : undefined;
};
export function Recalling({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [kept, setKept] = useKept<Line[][]>("kept", START, readAll, (v) => v.map(packLines)),
    [cue, setCue] = useKept("cue", 0, whole(FEW)),
    [hidden, setHidden] = useKept("hidden", 50, whole(91)),
    [modern, setModern] = useKept("modern", false, flag),
    [drawn, setDrawn] = useState<Line[]>([]),
    [hid, setHid] = useState(false),
    [own, setOwn] = useState(false),
    [lost, setLost] = useState<Line[]>();
  const pictures = useMemo(() => kept.map((l) => sketch(l)), [kept]),
    at = Math.min(cue, kept.length - 1),
    damaged = useMemo(
      () => pictures[at].map((v, i) => (Math.floor(i / SIDE) >= Math.round(SIDE * (1 - hidden / 100)) ? 0 : v)),
      [pictures, at, hidden],
    );
  const out = useMemo(() => recall(pictures, damaged, modern), [pictures, damaged, modern]),
    score = alike(out.picture, pictures[at]),
    each = useMemo(
      () =>
        pictures.map(
          (p) =>
            alike(
              recall(
                pictures,
                p.map((v, i) => (i >= (SIDE * SIDE) / 2 ? 0 : v)),
                modern,
              ).picture,
              p,
            ) > 0.95,
        ),
      [pictures, modern],
    ),
    good = each.filter(Boolean).length;
  const machine = useMemo((): Machine => {
    const n = kept.length,
      w = Math.min(1.7, 9.2 / n - 0.3),
      gap = w + 0.3,
      x = (i: number) => (i - (n - 1) / 2) * gap,
      top = Math.max(...out.pull, 1e-6);
    return {
      tiles: [
        ...range(n).map((i) => ({ id: i, x: x(i), y: 2.1, w, cols: SIDE, rows: SIDE, stage: 1, name: `Memory ${i + 1}` })),
        { id: 100, x: -2.6, y: -2, w: 3, cols: SIDE, rows: SIDE, stage: 0, name: "What it sees" },
        { id: 101, x: 2.6, y: -2, w: 3, cols: SIDE, rows: SIDE, stage: 4, name: "What it recalls" },
      ],
      values: [...pictures, damaged, out.picture],
      bars: [],
      links: range(n).flatMap((i) => [
        { from: [-2.6, -0.45] as [number, number], to: [x(i), 2.1 - w / 2] as [number, number], weight: out.pull[i] / top },
        { from: [x(i), 2.1 - w / 2] as [number, number], to: [2.6, -0.45] as [number, number], weight: out.pull[i] / top },
      ]),
      signs: [
        { text: "Its memories", x: 0, y: 2.1 + w / 2 + 0.45, size: 0.5, look: "faint" },
        { text: "What it sees", x: -2.6, y: -3.95, size: 0.5, look: "faint" },
        { text: "What it recalls", x: 2.6, y: -3.95, size: 0.5, look: "faint" },
      ],
    };
  }, [kept.length, pictures, damaged, out]);
  const store = (l: Line[]) => {
      if (l.length && kept.length < FEW) {
        setKept([...kept, l]);
        setCue(kept.length);
      }
    },
    tap = (id: number) => {
      if (id < 100) setCue(id);
    },
    more = SHAPES.map((_, k) => first(k)).filter((s) => !kept.some((k) => packLines(k) === packLines(s)));
  const says = score > 0.95 ? "It recalled the whole picture." : score > 0.6 ? "It recalled part of it." : "It recalled something else.",
    label = `${kept.length} remembered pictures, one with ${hidden}% hidden, and what the network recalls. ${says}`;
  return (
    <>
      {device &&
        (device.gl ? (
          <Stage size={[-4.8, -4.2, 0, 4.8, 3.6, 0]} side={0.3} tilt={0.12} room={room} still={device.still} label={label}>
            <MachineView machine={machine} beat={damaged} still={device.still} picked={at} onTap={tap} />
          </Stage>
        ) : (
          <Flat
            size={[-4.9, -4.4, 4.9, 3.9]}
            room={room}
            label={label}
            onTap={(x, y) => {
              const id = tileAt(machine, x, y);
              if (id !== undefined) tap(id);
            }}
            draw={(c) => drawMachine(c, machine, at)}
          />
        ))}
      <Card
        card={card}
        title="Remember the whole from a part"
        note="Running on your device now. It stores each picture in one go, with no practice"
        paper={
          <>
            <Paper kind={kind} reading={reading} here={{}} />
            <details className="says">
              <summary>What you are looking at</summary>
              <p>
                It compares what it sees with every memory. Thicker lines mean a closer match. Then it mixes the memories by how well they
                match, and looks again until nothing changes.
              </p>
              <p>
                The 1982 rule, by <a href="https://doi.org/10.1073/pnas.79.8.2554">John Hopfield</a>, mixes all of them, so similar pictures
                blur together. The 2020 rule, by <a href="https://arxiv.org/abs/2008.02217">Ramsauer and others</a>, lets the best match
                win. They showed it is the same sum as the attention inside a Transformer.
              </p>
              <p>&ldquo;Recalled&rdquo; means more than 95% of the ink matches the original.</p>
            </details>
          </>
        }
        tries={[
          {
            say: "It sees half a picture and recalls the rest. Hide more, and find where it breaks.",
            done: hid && (hidden >= 70 || score < 0.95),
            result: `With ${hidden}% hidden, ${says.charAt(0).toLowerCase()}${says.slice(1)}`,
          },
          {
            say: "Fill it up: add shapes until it holds five or more.",
            done: !modern && kept.length >= 5,
            guess: {
              ask: "It holds a few pictures well. What if it has to hold five?",
              options: ["Still fine", "It muddles them"],
              right: good === kept.length ? 0 : 1,
            },
            result: `From half of each picture, it now recalls ${good} of ${kept.length}.`,
          },
          {
            say: "Switch to the 2020 rule.",
            done: modern && kept.length >= 5,
            guess: {
              ask: "A newer rule lets the best match win. Can it hold all of them?",
              options: ["Yes", "No"],
              right: good === kept.length ? 0 : 1,
            },
            result: `It recalls ${good} of ${kept.length}.`,
          },
          { say: "Draw something of your own and have it remembered.", done: own },
        ]}
      >
        <div className="learned">
          <p>
            <b>
              {good} of {kept.length}
            </b>{" "}
            pictures recalled from their top half
          </p>
          <i style={{ transform: `scaleX(${good / kept.length})` }} />
          <p className="small" aria-live="polite">
            {says}
          </p>
        </div>
        <Slide
          name="Hide"
          small={`${hidden}% hidden`}
          low={0}
          high={90}
          step={5}
          value={hidden}
          on={(v) => {
            setHidden(v);
            setHid(true);
          }}
        />
        <Chips name="Rule from" items={RULES} on={(i) => !!i === modern} pick={(i) => setModern(!!i)} />
        {more.length > 0 && kept.length < FEW && (
          <Chips
            name="Add a memory"
            items={more.map((s) => SHAPES[range(5).find((k) => packLines(first(k)) === packLines(s))!])}
            on={() => false}
            pick={(i) => store(more[i])}
          />
        )}
        <Chips name="Show it" items={range(kept.length).map((i) => i + 1)} on={(i) => i === at} pick={setCue} />
        <div className="draw">
          <Pad lines={drawn} label="A picture to remember" onDraw={setDrawn} />
          <div>
            <p>{kept.length < FEW ? "Your own picture" : "Its memory is full"}</p>
            <button
              className="button"
              disabled={!drawn.length || kept.length >= FEW}
              onClick={() => {
                store(drawn);
                setDrawn([]);
                setOwn(true);
              }}
            >
              Remember it
            </button>
            {kept.length > 1 && (
              <button
                className="link"
                onClick={() => {
                  setLost(kept[at]);
                  setKept(kept.filter((_, i) => i !== at));
                  setCue(0);
                }}
              >
                Forget number {at + 1}
              </button>
            )}
            {lost && kept.length < FEW && (
              <button
                className="link"
                onClick={() => {
                  store(lost);
                  setLost(undefined);
                }}
              >
                Undo
              </button>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}
