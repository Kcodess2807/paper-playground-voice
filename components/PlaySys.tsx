"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  APART,
  Batches,
  CHAIN,
  COPIES,
  CRAWL,
  DESKS,
  FILES,
  find,
  FITS,
  Fleet,
  Floor,
  HANDS,
  held,
  HOLD,
  Job,
  JOBS,
  KEYS,
  LAZY,
  Lines,
  MACHINES,
  MOST,
  moved,
  NEAR,
  NOTE_AT,
  NOTES,
  OPEN,
  ORDERS,
  owners,
  PAGES,
  PEERS,
  PIECES,
  PILES,
  PLACES,
  RACKS,
  RATE,
  ROOM,
  ROW,
  SERVERS,
  Shelf,
  SPACE,
  Sums,
  Votes,
  WARM,
  WAYS,
  WIDE,
} from "../lib/live-sys";
import { flag, many, one, whole } from "../lib/share";
import { Light, outline } from "./Model";
import { Card, Chips, type Fact, Paper, percent, type Props, useDevice, useKept, useRoom, hand, range } from "./PlayParts";
import { Flat, shade, Stage, tapped, Word, write } from "./Stage";

/** Ten small systems. Each scene is made of the same two things: blocks that stand on the floor, and small blocks that fly to wherever they belong next. */
type Post = {
  x: number;
  z: number;
  w: number;
  d?: number;
  h: number;
  ink: number;
  name?: string;
  /** A reading under the name, such as how full it is. */ more?: string;
  lit?: boolean;
  tap?: () => void;
};
type Bit = { x: number; y: number; z: number; s: number; ink: number };
const POSTS = 80,
  BITS = 320,
  spot = new THREE.Object3D();
const NOTE = "Running on your device now. A small working copy of the method, not the real system";
/** Where the n-th thing in a pile sits: layers of `across` by `deep`, stacked upwards. */
const heap = (p: Post, n: number, s: number, across = 3, deep = across): [number, number, number] => [
  p.x + ((n % across) - (across - 1) / 2) * s,
  p.h + s / 2 + Math.floor(n / (across * deep)) * s,
  p.z + ((Math.floor(n / across) % deep) - (deep - 1) / 2) * s,
];
const round = (i: number, n: number, r: number): [number, number] => [
  Math.sin((i / n) * Math.PI * 2) * r,
  -Math.cos((i / n) * Math.PI * 2) * r,
];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Yard({ posts, bits, still, onFloor }: { posts: Post[]; bits: Bit[]; still: boolean; onFloor?: (x: number, z: number) => void }) {
  const a = useRef<THREE.InstancedMesh>(null!),
    b = useRef<THREE.InstancedMesh>(null!),
    at = useRef<number[][][]>([[], []]),
    tones = useMemo(() => range(41).map((i) => new THREE.Color(shade(i / 40))), []),
    /** Small readings under the names would be too small to read on a phone. */ roomy = useThree((s) => s.size.width >= 700);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-9 * Math.min(dt, 0.05));
    const ease = (kind: number, i: number, goal: number[]) => {
      const now = (at.current[kind][i] ??= [...goal]);
      goal.forEach((g, j) => {
        now[j] += (g - now[j]) * k;
      });
      return now;
    };
    const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, d: number, ink: number) => {
      spot.position.set(x, y, z);
      spot.scale.set(Math.max(w, 0.0001), Math.max(h, 0.0001), Math.max(d, 0.0001));
      spot.updateMatrix();
      m.setMatrixAt(i, spot.matrix);
      m.setColorAt(i, tones[Math.round(Math.min(1, Math.max(0, ink)) * 40)]);
    };
    posts.slice(0, POSTS).forEach((p, i) => {
      const [x, z, h, ink] = ease(0, i, [p.x, p.z, p.h, p.ink]);
      put(a.current, i, x, h / 2, z, p.w, h, p.d ?? p.w, ink);
    });
    bits.slice(0, BITS).forEach((q, i) => {
      const [x, y, z, s, ink] = ease(1, i, [q.x, q.y, q.z, q.s, q.ink]);
      put(b.current, i, x, y, z, s, s, s, ink);
    });
    a.current.count = Math.min(posts.length, POSTS);
    b.current.count = Math.min(bits.length, BITS);
    for (const m of [a.current, b.current]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });
  return (
    <>
      <Light />
      <instancedMesh ref={a} args={[undefined, undefined, POSTS]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshLambertMaterial toneMapped={false} onBeforeCompile={outline} />
      </instancedMesh>
      <instancedMesh ref={b} args={[undefined, undefined, BITS]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshLambertMaterial toneMapped={false} onBeforeCompile={outline} />
      </instancedMesh>
      {onFloor && (
        <mesh
          rotation-x={-Math.PI / 2}
          onClick={(e) => {
            if (tapped(e)) onFloor(e.point.x, e.point.z);
          }}
        >
          <planeGeometry args={[40, 40]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {posts.map(
        (p, i) =>
          p.tap && (
            <mesh
              key={i}
              position={[p.x, 0.7, p.z]}
              onClick={(e) => {
                if (tapped(e)) {
                  e.stopPropagation();
                  p.tap!();
                }
              }}
              onPointerOver={hand(true)}
              onPointerOut={hand(false)}
            >
              <boxGeometry args={[p.w * 1.15, 1.4, (p.d ?? p.w) * 1.15]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          ),
      )}
      {posts.map(
        (p, i) =>
          p.name && (
            <Word
              key={`${i} ${p.name} ${p.lit}`}
              up
              sign={{ text: p.name, x: p.x, y: -0.3, size: 0.36, look: p.lit ? "lit" : "box" }}
              z={p.z + (p.d ?? p.w) / 2 + 0.34}
            />
          ),
      )}
      {roomy &&
        posts.map(
          (p, i) =>
            p.more && (
              <Word
                key={`${i} ${p.more}`}
                up
                sign={{ text: p.more, x: p.x, y: -0.66, size: 0.2, look: "box" }}
                z={p.z + (p.d ?? p.w) / 2 + 0.5}
              />
            ),
        )}
    </>
  );
}
/** The scene in 3D, or from above where the browser has no 3D. */
function Scene({
  card,
  span,
  tall = 2.2,
  label,
  posts,
  bits,
  onFloor,
}: {
  card: RefObject<HTMLElement | null>;
  span: number;
  tall?: number;
  label: string;
  posts: Post[];
  bits: Bit[];
  onFloor?: (x: number, z: number) => void;
}) {
  const room = useRoom(card, 84),
    device = useDevice();
  if (!device) return null;
  if (device.gl)
    return (
      <Stage size={[-span, 0, span * 0.8, span, tall, -span * 0.8]} side={0.4} tilt={0.8} room={room} still={device.still} label={label}>
        <Yard posts={posts} bits={bits} still={device.still} onFloor={onFloor} />
      </Stage>
    );
  return (
    <Flat
      size={[-span, -span, span, span]}
      room={room}
      label={label}
      onTap={(x, y) => {
        const p = posts.find((q) => q.tap && Math.abs(x - q.x) < q.w / 2 + 0.2 && Math.abs(-y - q.z) < (q.d ?? q.w) / 2 + 0.2);
        if (p) p.tap!();
        else onFloor?.(x, -y);
      }}
      draw={(c) => {
        for (const p of posts) {
          c.fillStyle = shade(p.ink);
          c.fillRect(p.x - p.w / 2, -p.z - (p.d ?? p.w) / 2, p.w, p.d ?? p.w);
        }
        for (const q of bits) {
          c.fillStyle = shade(q.ink);
          c.fillRect(q.x - q.s / 2, -q.z - q.s / 2, q.s, q.s);
        }
        for (const p of posts)
          if (p.name) write(c, { text: p.name, x: p.x, y: -p.z - (p.d ?? p.w) / 2 - 0.3, size: 0.34, look: p.lit ? "lit" : "box" });
      }}
    />
  );
}
/** Calls `step` again and again, and draws after each call. */
function useTicks(step: () => void, every: number) {
  const [, draw] = useState(0),
    now = useRef(step);
  now.current = step;
  useEffect(() => {
    const t = setInterval(() => {
      now.current();
      draw((n) => n + 1);
    }, every);
    return () => clearInterval(t);
  }, [every]);
}
const About = ({ kind, reading, children }: Props & { children: ReactNode }) => (
  <>
    <Paper kind={kind} reading={reading} here={{}} />
    <details className="says">
      <summary>What you are looking at</summary>
      {children}
    </details>
  </>
);

// ---------- Keys shared between servers ----------

export function Sharing({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [ring, setRing] = useKept("ring", true, flag),
    [places, setPlaces] = useKept("places", PLACES[1], one(PLACES)),
    [off, setOff] = useKept<number[]>("off", [], many(SERVERS, SERVERS - 1)),
    [last, setLast] = useState<{ s: number; fresh: number[]; had: number; stopped: boolean; ring: boolean }>();
  const ups = (gone: number[]) => range(SERVERS).map((s) => !gone.includes(s)),
    own = useMemo(() => owners(ups(off), ring, places), [off, ring, places]),
    load = held(own),
    running = load.filter((_, s) => !off.includes(s)),
    most = Math.max(...running),
    least = Math.min(...running);
  const flip = (s: number) => {
    const stopped = !off.includes(s);
    if (stopped && running.length === 1) return;
    const next = stopped ? [...off, s] : off.filter((o) => o !== s),
      then = owners(ups(next), ring, places);
    setLast({ s, fresh: moved(own, then), had: stopped ? load[s] : held(then)[s], stopped, ring });
    setOff(next);
  };
  const posts = range(SERVERS).map((s): Post => {
      const [x, z] = round(s, SERVERS, 2.5),
        on = !off.includes(s);
      return {
        x,
        z,
        w: 0.8,
        h: on ? 0.3 : 0.05,
        ink: on ? 0.2 : 0.06,
        name: on ? `${s + 1}` : `${s + 1} stopped`,
        more: on ? plural(load[s], "key") : undefined,
        tap: () => flip(s),
      };
    }),
    n = new Array<number>(SERVERS).fill(0);
  const bits = own.map((s, k): Bit => {
    const [x, y, z] = heap(posts[s], n[s]++, 0.2);
    return { x, y, z, s: 0.17, ink: last?.fresh.includes(k) ? 1 : 0.45 };
  });
  const says = last
      ? `Server ${last.s + 1} ${last.stopped ? `stopped. It held ${plural(last.had, "key")}` : `is back and holds ${plural(last.had, "key")}`}, and ${last.fresh.length} of the ${KEYS} keys had to move.`
      : `${plural(running.length, "server")} share ${KEYS} keys.`,
    guess = ["Only the ones it held", "Most of them"],
    right = last && last.fresh.length > last.had * 2 ? 1 : 0;
  return (
    <>
      <Scene
        card={card}
        span={3.4}
        label={`Eight servers in a circle, each with a pile of the keys it holds. ${says}`}
        posts={posts}
        bits={bits}
      />
      <Card
        card={card}
        title="Share keys between servers"
        note={NOTE}
        facts={[
          ["Servers running", running.length, `of ${SERVERS}`],
          ["Fullest server", most, "keys"],
          ["Emptiest server", least, "keys"],
          ...(last ? [["Moved by the last change", last.fresh.length, `of ${KEYS} keys`] as Fact] : []),
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Each small block is a key: the name something is stored under. It sits on the server that holds it. Dark keys had to move
              after your last change, and moving is the costly part.
            </p>
            <p>
              On the ring, every server takes places round a circle of numbers, and a key belongs to the first server place after its own
              number. A server that stops frees only its own stretches. The older rule divides the key&rsquo;s number by the count of
              servers and keeps the remainder, so a new count changes nearly every answer.
            </p>
            <p>
              The ring is consistent hashing, by <a href="https://doi.org/10.1145/258533.258660">Karger and others, 1997</a>.{" "}
              <a href="https://doi.org/10.1145/1294261.1294281">Amazon&rsquo;s Dynamo, 2007</a>, gave each server many places so the piles
              even out.
            </p>
          </About>
        }
        tries={[
          {
            say: "Stop a server: tap one, or use the buttons.",
            done: !!last?.stopped && last.ring,
            guess: {
              ask: `One of the ${SERVERS} servers is about to stop. How many of the ${KEYS} keys will have to move?`,
              options: guess,
              right,
            },
            result: says,
          },
          {
            say: "Share the keys the older way, then stop another server.",
            done: !!last?.stopped && !last.ring,
            guess: { ask: "The older rule counts the servers. One of them stops. How many keys move now?", options: guess, right },
            result: says,
          },
          {
            say: "Go back to the ring and give each server a single place.",
            done: ring && places === 1,
            guess: {
              ask: `Each server now has 1 place on the ring instead of ${PLACES[1]}. Will they still hold about the same number of keys?`,
              options: ["Yes", "No"],
              right: most > 3 * Math.max(1, least) ? 1 : 0,
            },
            result: `The busiest server holds ${most} keys and the quietest ${least}.`,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <p>
          The busiest server holds {most} keys, the quietest {least}. Dark keys moved last time.
        </p>
        <Chips
          name="Rule"
          items={["Ring", "Count the servers"]}
          on={(i) => !i === ring}
          pick={(i) => {
            setRing(!i);
            setLast(undefined);
          }}
        />
        <Chips
          name="Places each"
          items={PLACES}
          on={(i) => PLACES[i] === places}
          pick={(i) => {
            setPlaces(PLACES[i]);
            setLast(undefined);
          }}
        />
        <Chips name="Stopped" items={range(SERVERS).map((s) => s + 1)} on={(s) => off.includes(s)} pick={flip} />
      </Card>
    </>
  );
}

// ---------- Servers that agree on a leader ----------

const SEAT: [number, number][] = [
    [-2.5, -1.1],
    [-2.5, 1.1],
    [0.6, -2.1],
    [2.5, 0],
    [0.6, 2.1],
  ],
  SETTLE = 45;
export function Electing({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    sim = useState(() => new Votes())[0],
    [cut, setCut] = useKept("cut", false, flag),
    [off, setOff] = useKept<number[]>("off", [], many(PEERS)),
    since = useRef(0),
    [lost, setLost] = useState(-1),
    [mended, setMended] = useState(false);
  sim.cut = cut;
  range(PEERS).forEach((i) => sim.set(i, !off.includes(i)));
  useTicks(() => {
    sim.step();
    since.current++;
  }, 240);
  const leader = sim.leader,
    calm = since.current > SETTLE,
    flip = (i: number) => {
      const stop = !off.includes(i);
      if (stop && i === leader) setLost(i);
      since.current = 0;
      setOff(stop ? [...off, i] : off.filter((o) => o !== i));
    };
  const posts = sim.peers.map((p, i): Post => ({
      x: SEAT[i][0],
      z: SEAT[i][1],
      w: 0.9,
      h: p.up ? 0.45 : 0.05,
      ink: i === leader ? 1 : p.up ? 0.3 : 0.06,
      name: !p.up ? `${i + 1} stopped` : i === leader ? `${i + 1} leads` : `${i + 1}`,
      more: p.up ? `round ${p.round}` : undefined,
      lit: i === leader,
      tap: () => flip(i),
    })),
    n = new Array<number>(PEERS).fill(0);
  // Each server has one vote. It lies on the server it backs.
  const bits = sim.peers.map((p, i): Bit => {
    const on = p.backs >= 0 && sim.peers[p.backs].up ? p.backs : i,
      [x, y, z] = heap(posts[on], n[on]++, 0.3, 2);
    return { x, y, z, s: p.up ? 0.26 : 0, ink: 0.75 };
  });
  const says =
    leader >= 0
      ? `Server ${leader + 1} leads round ${sim.peers[leader].round}. ${plural(sim.agreed, "change")} agreed so far.`
      : "No leader, so nothing can be changed.";
  return (
    <>
      <Scene
        card={card}
        span={3.4}
        label={`Five servers. A small block on a server is a vote for it. ${says}`}
        posts={[...posts, { x: -1.15, z: 0, w: cut ? 0.1 : 0, d: cut ? 5.6 : 0, h: cut ? 1.3 : 0, ink: 0.85 }]}
        bits={bits}
      />
      <Card
        card={card}
        title="Agree on one leader"
        note={NOTE}
        facts={[
          ["Leader", leader >= 0 ? `Server ${leader + 1}` : "None"],
          ["Round", Math.max(...sim.peers.map((p) => p.round))],
          ["Votes needed", Math.floor(PEERS / 2) + 1, `of ${PEERS}`],
          ["Changes agreed", sim.agreed],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Five servers keep the same record. To stay in step they follow one leader, and every change needs a yes from more than half of
              all five.
            </p>
            <p>
              The leader keeps telling the others it is there. A server that hears nothing for a while starts a new round and asks for
              votes; each server votes once a round. A small block is a vote, lying on the server it backs.
            </p>
            <p>
              This is leader election as in{" "}
              <a href="https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro">
                Raft, by Ongaro and Ousterhout, 2014
              </a>
              , without the record itself. Deciding by majority is also the heart of{" "}
              <a href="https://lamport.azurewebsites.net/pubs/pubs.html#paxos-simple">Paxos, by Lamport</a>.
            </p>
          </About>
        }
        tries={[
          {
            say: "Stop the leader: tap it, or use the buttons.",
            done: lost >= 0 && leader >= 0 && leader !== lost,
            guess: {
              ask: "The leader is about to stop. What will the other servers do?",
              options: ["Pick a new leader", "Wait for it"],
              right: 0,
            },
            result: `Server ${leader + 1} leads now.`,
          },
          {
            say: "Stop more servers, until only two still run.",
            done: off.length === PEERS - 2 && !cut && calm,
            guess: {
              ask: `Only 2 of the ${PEERS} servers run now. Can they pick a leader?`,
              options: ["Yes", "No"],
              right: leader >= 0 ? 0 : 1,
            },
            result: "A leader needs the votes of more than half of all five. Two are not enough, so nothing changes until a third returns.",
          },
          {
            say: "Start them all again, then cut the room in two.",
            done: cut && !off.length && calm && leader >= 0,
            guess: {
              ask: "Servers 1 and 2 can no longer hear servers 3, 4 and 5. Which side can still make changes?",
              options: ["The two", "The three", "Both"],
              right: leader < APART ? 0 : 1,
            },
            result: "Only a side with more than half can agree on anything, so the two sides can never decide different things.",
          },
          { say: "Mend the cut.", done: mended && !cut && calm && leader >= 0, result: "All five follow one leader again." },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <p>A small block is a vote. It lies on the server that vote backs.</p>
        <Chips name="Stopped" items={range(PEERS).map((s) => s + 1)} on={(s) => off.includes(s)} pick={flip} />
        <Chips
          name="The room"
          items={["Whole", "Cut in two"]}
          on={(i) => !!i === cut}
          pick={(i) => {
            if (cut && !i) setMended(true);
            since.current = 0;
            setCut(!!i);
          }}
        />
      </Card>
    </>
  );
}

// ---------- Visitors sent to one of several servers ----------

const SLOTS = 40;
export function Queueing({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [way, setWay] = useKept("way", 0, whole(WAYS.length)),
    [slow, setSlow] = useKept("slow", false, flag),
    sim = useState(() => new Lines(way, slow))[0],
    since = useRef(0),
    from = useRef(0);
  sim.way = way;
  sim.slow = slow;
  useTicks(() => {
    for (let i = 0; i < 3; i++) sim.step();
    since.current += 3;
  }, 110);
  const calm = since.current >= 300,
    first = sim.line[0].length,
    longest = Math.max(...sim.line.map((l) => l.length)),
    change = () => {
      since.current = 0;
      from.current = first;
    },
    grew = first - from.current > 10 ? 1 : 0;
  const posts = range(DESKS).map((d): Post => ({
    x: (d - (DESKS - 1) / 2) * 1.1,
    z: 0.3,
    w: 0.7,
    h: 0.3,
    ink: slow && !d ? 0.75 : 0.3,
    name: slow && !d ? "1 slow" : `${d + 1}`,
  }));
  const bits = range(DESKS * SLOTS).map((i): Bit => {
    const d = Math.floor(i / SLOTS),
      k = i % SLOTS,
      [x, y, z] = heap(posts[d], k, 0.22, 2);
    return { x, y, z, s: k < sim.line[d].length ? 0.19 : 0, ink: 0.55 };
  });
  const says = sim.waits.length
      ? `Half of the last ${sim.waits.length} visitors waited under ${plural(sim.wait(0.5), "step")}. The unluckiest 1 in 20 waited ${sim.wait(0.95)} or more.`
      : "The first visitors are arriving.",
    line = `Server 1's line went from ${from.current} to ${first}.`;
  return (
    <>
      <Scene
        card={card}
        span={3.6}
        tall={2.6}
        label={`Six servers in a row, each with a pile of waiting visitors. ${says}`}
        posts={posts}
        bits={bits}
      />
      <Card
        card={card}
        title="Spread the visitors"
        note={NOTE}
        facts={[
          ["Typical wait", sim.waits.length ? sim.wait(0.5) : 0, "steps"],
          ["Unluckiest 1 in 20", sim.waits.length ? sim.wait(0.95) : 0, "steps"],
          ["Longest line", longest],
          ["Shortest line", Math.min(...sim.line.map((l) => l.length))],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Visitors arrive all the time and each must be sent to one of six servers. A small block is a visitor waiting in line. A server
              takes about four steps for each one.
            </p>
            <p>
              The rule that sends them matters most when the servers are not alike. Checking only two lines and joining the shorter already
              keeps the lines short, and costs far less than checking thousands of servers.
            </p>
            <p>
              The two-lines rule is from <a href="https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf">Mitzenmacher, 2001</a>.
              Why the slowest answers decide how a big site feels is the subject of{" "}
              <a href="https://research.google/pubs/the-tail-at-scale/">The Tail at Scale, by Dean and Barroso, 2013</a>.
            </p>
          </About>
        }
        tries={[
          { say: "Watch visitors get sent to a server at random.", done: way === 0 && !slow && calm, result: says },
          {
            say: "Make server 1 slow.",
            done: way === 0 && slow && calm,
            guess: {
              ask: `Server 1 now works ${LAZY} times slower, but chance still sends it as many visitors. What happens to its line?`,
              options: ["It evens out", "It keeps growing"],
              right: grew,
            },
            result: line,
          },
          {
            say: "Let the servers take turns instead.",
            done: way === 1 && slow && calm,
            guess: { ask: "Taking turns is fairer than chance. Will that fix the line at server 1?", options: ["Yes", "No"], right: grew },
            result: line,
          },
          {
            say: "Let each visitor look at two lines and join the shorter.",
            done: way === 2 && slow && calm,
            guess: {
              ask: "Each visitor now checks just two lines, picked by chance, and joins the shorter. Is that enough?",
              options: ["Yes", "No"],
              right: grew,
            },
            result: line,
          },
          { say: "Send every visitor to the shortest line of all.", done: way === 3 && calm, result: says },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <p>The longest line has {longest} waiting.</p>
        <Chips
          name="Each visitor goes"
          items={WAYS}
          on={(i) => i === way}
          pick={(i) => {
            change();
            setWay(i);
          }}
        />
        <Chips
          name="Server 1"
          items={["Like the others", `${LAZY} times slower`]}
          on={(i) => !!i === slow}
          pick={(i) => {
            change();
            setSlow(!!i);
          }}
        />
      </Card>
    </>
  );
}

// ---------- A small memory in front of a slow store ----------

export function Caching({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [room, setRoom] = useKept("room", ROOM[1], one(ROOM)),
    [even, setEven] = useKept("even", false, flag),
    sim = useState(() => new Shelf(room, even))[0],
    since = useRef(0);
  sim.room = room;
  sim.even = even;
  useTicks(() => {
    for (let i = 0; i < 2; i++) sim.step();
    since.current += 2;
  }, 130);
  const calm = since.current >= 300,
    guess = ["About one in ten", "A good deal more"],
    right = sim.share > 0.2 ? 1 : 0;
  const posts = range(PAGES).map((p): Post => {
    const kept = sim.kept.includes(p);
    return {
      x: ((p % 10) - 4.5) * 0.62,
      z: 1.55 - Math.floor(p / 10) * 0.62,
      w: 0.5,
      h: kept ? 0.55 : 0.07,
      ink: p === sim.last ? 1 : kept ? 0.5 : 0.14,
      name: !p && !even ? "Most wanted" : undefined,
    };
  });
  const says = room
    ? `The fast memory holds ${Math.min(room, sim.kept.length)} of the ${PAGES} pages and answered ${percent(sim.share)} of the last ${sim.recent.length} visits.`
    : "With no fast memory, every visit goes to the slow store.";
  return (
    <>
      <Scene
        card={card}
        span={3.5}
        tall={1.2}
        label={`Sixty pages as tiles. A raised tile is in the fast memory. ${says}`}
        posts={posts}
        bits={[]}
      />
      <Card
        card={card}
        title="Remember the popular answers"
        note={NOTE}
        facts={[
          ["Answered from fast memory", percent(sim.share)],
          ["Pages in fast memory", Math.min(room, sim.kept.length), `of ${PAGES}`],
          ["Visits counted", sim.recent.length],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              A site keeps its pages in a store that is safe but slow. In front of it sits a small fast memory. Each tile is a page: raised
              when it is in the fast memory, dark when a visitor has just asked for it.
            </p>
            <p>
              When the memory is full, it drops the page nobody has asked for the longest. That works because visits are lopsided: here the
              second favourite is asked for half as often as the first, the third a third as often, and so on.
            </p>
            <p>
              Facebook described running such a memory for over a billion requests every second in{" "}
              <a href="https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala">
                Scaling Memcache at Facebook, 2013
              </a>
              .
            </p>
          </About>
        }
        tries={[
          {
            say: "Watch. A raised page is in the fast memory.",
            done: room === ROOM[1] && !even && calm,
            guess: {
              ask: `The memory has room for ${ROOM[1]} of the ${PAGES} pages: one in ten. What share of visits can it answer?`,
              options: guess,
              right,
            },
            result: says,
          },
          {
            say: "Now let visitors want every page equally.",
            done: room === ROOM[1] && even && calm,
            guess: { ask: "Same memory, but no page is a favourite any more. What share of visits now?", options: guess, right },
            result: says,
          },
          { say: "Bring the favourites back and give it room for 20 pages.", done: room === ROOM[2] && !even && calm, result: says },
          { say: "Take the fast memory away.", done: !room, result: says },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips
          name="Room"
          items={["None", ...ROOM.slice(1).map((r) => `${r} pages`)]}
          on={(i) => ROOM[i] === room}
          pick={(i) => {
            since.current = 0;
            setRoom(ROOM[i]);
          }}
        />
        <Chips
          name="Visitors want"
          items={["A few favourites", "Every page equally"]}
          on={(i) => !!i === even}
          pick={(i) => {
            since.current = 0;
            setEven(!!i);
          }}
        />
      </Card>
    </>
  );
}

// ---------- Jobs placed on machines ----------

const UNIT = 0.36,
  NEED = JOBS.reduce((a, b) => a + b),
  TONES = [0.35, 0.6, 0.85];
export function Packing({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [rule, setRule] = useKept("fit", 0, whole(FITS.length)),
    floor = useMemo(() => new Floor(rule), [rule]),
    [, redraw] = useState(0),
    [broke, setBroke] = useState(false);
  const flip = (m: number) => {
      floor.flip(m);
      setBroke(true);
      redraw((n) => n + 1);
    },
    free = range(MACHINES).map((m) => floor.free(m)),
    waiting = floor.waiting,
    room = Math.max(...free),
    spare = free.reduce((a, b) => a + b),
    up = floor.down.filter((d) => !d).length;
  const posts = range(MACHINES).flatMap((m): Post[] => {
    const x = (m - (MACHINES - 1) / 2) * 1.1,
      down = floor.down[m];
    return [
      {
        x,
        z: -0.5,
        w: 0.8,
        d: 0.5,
        h: 0.12,
        ink: down ? 0.05 : 0.3,
        name: down ? `${m + 1} broken` : `${m + 1}`,
        more: down ? undefined : `${SPACE - free[m]} of ${SPACE} used`,
        tap: () => flip(m),
      },
      { x, z: -0.8, w: 0.8, d: 0.04, h: down ? 0 : 0.12 + (SPACE / 2) * UNIT, ink: 0.1 },
    ];
  });
  const wait: Post = { x: 0, z: 1.7, w: 3.6, d: 0.7, h: 0.06, ink: 0.14, name: "Waiting" },
    filled = new Array<number>(MACHINES + 1).fill(0),
    order = new Array<number>(MACHINES + 1).fill(0);
  const bits = JOBS.flatMap((size, j): Bit[] => {
    const m = floor.on[j],
      at = m < 0 ? MACHINES : m,
      ink = TONES[order[at]++ % 3];
    return range(size).map(() => {
      const k = filled[at]++;
      if (m < 0) return { x: wait.x - 1.6 + k * 0.25, y: wait.h + 0.11, z: wait.z, s: 0.22, ink };
      const [x, y, z] = heap(posts[m * 2], k, UNIT, 2, 1);
      return { x, y, z, s: UNIT * 0.9, ink };
    });
  });
  const says = waiting.length
    ? `${JOBS.length - waiting.length} of the ${JOBS.length} jobs run. ${waiting.length === 1 ? `A job of size ${JOBS[waiting[0]]} waits` : `${waiting.length} jobs wait, the smallest of size ${Math.min(...waiting.map((j) => JOBS[j]))}`}: ${plural(
        free.reduce((a, b) => a + b),
        "unit",
      )} are free in all, but no machine has more than ${room}.`
    : `All ${JOBS.length} jobs run.`;
  return (
    <>
      <Scene
        card={card}
        span={3.6}
        tall={2.4}
        label={`Six machines in a row with jobs stacked on them. ${says}`}
        posts={[...posts, wait]}
        bits={bits}
      />
      <Card
        card={card}
        title="Fit jobs onto machines"
        note={NOTE}
        facts={[
          ["Jobs running", JOBS.length - waiting.length, `of ${JOBS.length}`],
          ["Room in use", percent(up ? 1 - spare / (up * SPACE) : 0)],
          ["Largest free gap", room, "units"],
          ["Free in all", spare, "units"],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              {JOBS.length} jobs arrive one after another. Each needs between 1 and 6 units of room, and each of the six machines has{" "}
              {SPACE}. A job is a stack of blocks in one shade, and the thin board behind a machine shows how much room it has.
            </p>
            <p>
              The rule decides which machine a job gets. Spreading the jobs evenly leaves a little room everywhere and enough for a big job
              nowhere. When a machine breaks, its jobs go looking for room on the others.
            </p>
            <p>
              Google described the system that does this for its whole fleet in{" "}
              <a href="https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/">
                Large-scale cluster management at Google with Borg, 2015
              </a>
              . Its lessons went into Kubernetes.
            </p>
          </About>
        }
        tries={[
          {
            say: "Spread the jobs: always pick the emptiest machine.",
            done: rule === 2 && !broke,
            guess: {
              ask: `The ${JOBS.length} jobs need ${NEED} units in all, and the six machines have ${MACHINES * SPACE}. Spread evenly, will every job find room?`,
              options: ["Yes", "No"],
              right: waiting.length ? 1 : 0,
            },
            result: says,
          },
          { say: "Now pack them tightly: pick the machine with the least room that still fits.", done: rule === 1 && !broke, result: says },
          {
            say: "Break a machine: tap one, or use the buttons.",
            done: broke,
            guess: {
              ask: "A machine is about to break. What happens to the jobs on it?",
              options: ["They are lost", "They move elsewhere"],
              right: 1,
            },
            result: says,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips
          name="A job goes to"
          items={FITS}
          on={(i) => i === rule}
          pick={(i) => {
            setBroke(false);
            setRule(i);
          }}
        />
        <Chips name="Broken" items={range(MACHINES).map((m) => m + 1)} on={(m) => floor.down[m]} pick={flip} />
      </Card>
    </>
  );
}

// ---------- One big job split between workers ----------

export function Splitting({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [hands, setHands] = useKept("hands", 1, one(HANDS)),
    [slow, setSlow] = useKept("crawl", false, flag),
    [spare, setSpare] = useKept("spare", false, flag),
    [chain, setChain] = useKept("chain", CHAIN[0], one(CHAIN)),
    [again, setAgain] = useState(0),
    job = useMemo(() => new Job(hands, slow, spare, chain), [hands, slow, spare, chain, again]),
    [took, setTook] = useState<Record<string, number>>({});
  useTicks(
    () => {
      if (job.finished) return;
      job.step();
      if (job.finished && job.up.every(Boolean)) if (!chain) setTook((t) => ({ ...t, [`${hands},${slow},${spare}`]: job.t }));
    },
    hands === 1 ? 50 : 110,
  );
  const stop = (w: number) => {
      if (job.up.filter(Boolean).length > 1) job.stop(w);
    },
    alone = took["1,false,false"] ?? PIECES * 4,
    waited = took[`${hands},true,false`];
  const todo: Post = { x: -3.1, z: 0, w: 0.9, h: 0.08, ink: 0.14, name: "To do" },
    done: Post = { x: 3.1, z: 0, w: 0.9, h: 0.08, ink: 0.14, name: "Done" };
  const workers = range(hands).map((w): Post => ({
    x: (w - (hands - 1) / 2) * 0.6,
    z: 0,
    w: 0.46,
    h: job.up[w] ? 0.3 : 0.05,
    ink: !job.up[w] ? 0.06 : slow && !w ? 0.75 : 0.3,
    name: !job.up[w] ? "stopped" : slow && !w ? "slow" : hands > 4 ? undefined : `${w + 1}`,
    tap: () => stop(w),
  }));
  const on = (w: number, ink: number): Bit => ({ x: workers[w].x, y: workers[w].h + 0.14, z: 0, s: 0.24, ink });
  const bits = [
    ...range(PIECES).map((p): Bit => {
      const d = job.done.indexOf(p),
        w = job.has.indexOf(p),
        [x, y, z] = heap(d >= 0 ? done : todo, d >= 0 ? d : Math.max(0, job.todo.indexOf(p)), 0.2);
      return w >= 0 ? on(w, 0.6) : { x, y, z, s: 0.17, ink: d >= 0 ? 0.9 : p < chain ? 0.75 : 0.4 };
    }),
    // A second copy of a piece that someone else is still working on.
    ...range(HANDS.at(-1)!).map((w): Bit =>
      w < hands && job.has[w] >= 0 && job.has.indexOf(job.has[w]) !== w ? on(w, 0.6) : { x: done.x, y: 0.1, z: 0, s: 0, ink: 0.6 },
    ),
  ];
  const says = `${job.finished ? `All ${PIECES} pieces done in ${job.t} steps.` : `${job.done.length} of the ${PIECES} pieces done after ${plural(job.t, "step")}.`}${job.again ? ` ${plural(job.again, "piece")} had to be given out again.` : ""}`;
  return (
    <>
      <Scene
        card={card}
        span={3.8}
        tall={1.8}
        label={`A pile of work on the left, workers in the middle and finished work on the right. ${says}`}
        posts={[todo, done, ...workers]}
        bits={bits}
      />
      <Card
        card={card}
        title="Split one big job"
        note={NOTE}
        facts={[
          ["Steps", job.t],
          ["Pieces done", job.done.length, `of ${PIECES}`],
          ["Given out again", job.again],
          ...(job.finished && hands > 1 ? [["Against one worker", `${(alone / job.t).toFixed(1)}×`, "as fast"] as Fact] : []),
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              One job is cut into {PIECES} pieces. Unless you say otherwise, they do not depend on each other. Every worker takes a piece
              from the pile, works on it for four steps and puts it on the finished pile.
            </p>
            <p>
              With thousands of workers, some always stop or crawl. So a piece whose worker stops goes back on the pile, and a piece that
              takes too long can be given to a second worker too: whichever copy ends first counts.
            </p>
            <p>
              This is how <a href="https://www.usenix.org/legacy/event/osdi04/tech/dean.html">MapReduce, by Dean and Ghemawat, 2004</a>, ran
              jobs on thousands of ordinary machines.
            </p>
            <p>
              Not all work can be shared out. When a quarter of the pieces must go one at a time, more workers only speed up the rest. That
              limit is known as Amdahl&rsquo;s law, after{" "}
              <a href="https://doi.org/10.1145/1465482.1465560">a short paper by Gene Amdahl, 1967</a>.
            </p>
          </About>
        }
        tries={[
          { say: "Watch one worker do all the pieces.", done: hands === 1 && job.finished, result: says },
          {
            say: "Give the job to 8 workers.",
            done: hands === 8 && !slow && job.finished && job.up.every(Boolean),
            guess: {
              ask: `One worker needed ${alone} steps. How long will 8 workers need?`,
              options: ["About an eighth", "About half"],
              right: job.t <= alone / 6 ? 0 : 1,
            },
            result: says,
          },
          {
            say: "Make a quarter of the pieces go one at a time, and keep 8 workers.",
            done: hands === 8 && chain > 0 && !slow && job.finished && job.up.every(Boolean),
            guess: {
              ask: `The first ${CHAIN[1]} pieces must now be done one after another before the rest can start. One worker needs ${alone} steps. How much faster are 8 workers?`,
              options: ["Nearly 8 times", "Under 3 times"],
              right: alone / job.t > 5 ? 0 : 1,
            },
            result: `${says} That is ${(alone / job.t).toFixed(1)} times faster than one worker.`,
          },
          {
            say: "Let every piece be shared out again. Then run it and stop a worker while it works: tap one, or use the buttons.",
            done: !chain && job.finished && job.up.includes(false),
            guess: {
              ask: "A worker is about to stop in the middle of a piece. What happens to the job?",
              options: ["It fails", "The piece is redone"],
              right: 1,
            },
            result: says,
          },
          {
            say: "Make worker 1 ten times slower.",
            done: hands > 1 && slow && !spare && job.finished,
            result: `${says} Everyone waited for the slow one.`,
          },
          {
            say: "Now let idle workers do slow pieces a second time.",
            done: hands > 1 && slow && spare && job.finished,
            guess: {
              ask: "A worker with nothing left now starts a second copy of a piece that is still running. Does the job end sooner?",
              options: ["Yes", "No"],
              right: job.t < (waited ?? Infinity) ? 0 : 1,
            },
            result: says,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips name="Workers" items={HANDS} on={(i) => HANDS[i] === hands} pick={(i) => setHands(HANDS[i])} />
        <Chips name="Must go one at a time" items={["None", "A quarter"]} on={(i) => CHAIN[i] === chain} pick={(i) => setChain(CHAIN[i])} />
        <Chips name="Worker 1" items={["Like the others", `${CRAWL} times slower`]} on={(i) => !!i === slow} pick={(i) => setSlow(!!i)} />
        <Chips
          name="A piece that takes long"
          items={["Wait for it", "Do it twice"]}
          on={(i) => !!i === spare}
          pick={(i) => setSpare(!!i)}
        />
        <Chips name="Stopped" items={range(hands).map((w) => w + 1)} on={(w) => !job.up[w]} pick={stop} />
        <div className="row">
          <button className="button" onClick={() => setAgain(again + 1)}>
            Run it again
          </button>
        </div>
      </Card>
    </>
  );
}

// ---------- The notes nearest to a question ----------

const HALF = 3,
  readSpot = (v: unknown) =>
    Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Math.abs(n) <= 1) ? (v as [number, number]) : undefined,
  SPOTS: [number, number][] = [
    [-0.45, 0.3],
    [0.5, -0.4],
    [0.15, 0.55],
    [-0.6, -0.5],
    [0.7, 0.2],
    [-0.1, -0.15],
  ];
export function Finding({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [open, setOpen] = useKept("open", OPEN[0], one(OPEN)),
    [q, setQ] = useKept<[number, number]>("q", [0.05, -0.1], readSpot),
    [asked, setAsked] = useState(0);
  const r = useMemo(() => find(q[0], q[1], open), [q, open]),
    quick = useMemo(() => find(q[0], q[1], 1), [q]),
    ask = (x: number, z: number) => {
      setQ([Math.max(-1, Math.min(1, x / HALF)), Math.max(-1, Math.min(1, z / HALF))]);
      setAsked(asked + 1);
    };
  const posts: Post[] = [
    { x: 0, z: 0, w: HALF * 2.15, h: 0.02, ink: 0.04 },
    { x: q[0] * HALF, z: q[1] * HALF, w: 0.1, h: 1, ink: 1, name: "Your question", lit: true },
  ];
  const bits = NOTE_AT.map(([x, z], i): Bit =>
    r.found.includes(i)
      ? { x: x * HALF, y: 0.32, z: z * HALF, s: 0.2, ink: 1 }
      : r.looked.includes(i)
        ? { x: x * HALF, y: 0.1, z: z * HALF, s: 0.13, ink: 0.55 }
        : { x: x * HALF, y: 0.07, z: z * HALF, s: 0.1, ink: 0.3 },
  );
  const says = `It compared your question with ${r.looked.length} of the ${NOTES} notes and found ${r.right} of the ${NEAR} closest.`;
  return (
    <>
      <Scene
        card={card}
        span={3.4}
        tall={1.4}
        label={`A floor of ${NOTES} notes. The raised dark ones are the answer. ${says}`}
        posts={posts}
        bits={bits}
        onFloor={ask}
      />
      <Card
        card={card}
        title="Find the closest notes"
        note={NOTE}
        facts={[
          ["Notes compared", r.looked.length, `of ${NOTES}`],
          ["Closest found", r.right, `of ${NEAR}`],
          ["Piles opened", open, `of ${PILES}`],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              An assistant that remembers keeps its notes as places on a map, where notes about the same thing lie close together. To
              answer, it turns your question into a place too and fetches the notes around it.
            </p>
            <p>
              Comparing a question with every note is exact but slow when there are millions. So the notes are sorted into {PILES} piles
              ahead of time, and a question only opens the piles whose middles are nearest. Grey notes were compared, pale ones were
              skipped, and the raised dark ones are the answer.
            </p>
            <p>
              Sorting into piles is the idea behind{" "}
              <a href="https://arxiv.org/abs/1702.08734">Billion-scale similarity search with GPUs, by Johnson and two others, 2017</a>.
            </p>
          </About>
        }
        tries={[
          { say: "Tap the floor to ask a question there, or use the button.", done: asked > 0, result: says },
          {
            say: "It opens only the nearest pile. Keep asking until it misses one.",
            done: open === 1 && r.right < NEAR,
            result: "A close note lay in a pile it never opened.",
          },
          {
            say: "Let it open every pile.",
            done: open === PILES,
            guess: {
              ask: `Opening every pile always finds all ${NEAR}. How much more work is that than opening one?`,
              options: ["About twice", "About twelve times"],
              right: r.looked.length > quick.looked.length * 6 ? 1 : 0,
            },
            result: says,
          },
          { say: "Try three piles.", done: open === 3, result: says },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips
          name="Piles it opens"
          items={["The nearest", "The nearest 3", `All ${PILES}`]}
          on={(i) => OPEN[i] === open}
          pick={(i) => setOpen(OPEN[i])}
        />
        <div className="row">
          <button
            className="button"
            onClick={() => {
              const [x, z] = SPOTS[asked % SPOTS.length];
              ask(x * HALF, z * HALF);
            }}
          >
            Ask another question
          </button>
        </div>
      </Card>
    </>
  );
}

// ---------- Copies of files on machines that break ----------

export function Keeping({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [copies, setCopies] = useKept("copies", COPIES[0], one(COPIES)),
    [repair, setRepair] = useKept("repair", true, flag),
    [again, setAgain] = useState(0),
    fleet = useMemo(() => new Fleet(copies, repair), [copies, repair, again]),
    [broke, setBroke] = useState(false),
    [, redraw] = useState(0);
  useTicks(() => {
    fleet.step();
    fleet.step();
  }, 150);
  const smash = (m: number) => {
      fleet.break(m);
      setBroke(true);
      redraw((n) => n + 1);
    },
    lost = fleet.lost.length;
  const posts = range(RACKS).map((m): Post => ({
      x: ((m % 5) - 2) * 1.25,
      z: m < 5 ? -1.4 : 0.4,
      w: 0.85,
      h: fleet.down[m] ? 0.04 : 0.3,
      ink: fleet.down[m] ? 0.06 : 0.22,
      name: fleet.down[m] ? "broken" : `${m + 1}`,
      tap: () => smash(m),
    })),
    gone: Post = { x: 0, z: 2.3, w: 2.6, d: 0.6, h: 0.05, ink: 0.14, name: "Lost for good" },
    n = new Array<number>(RACKS).fill(0);
  // Every file has room for three copies. A file down to its last copy turns dark.
  const bits = range(FILES).flatMap((f): Bit[] => {
    const on = fleet.at[f],
      out = fleet.lost.indexOf(f);
    return range(COPIES.at(-1)!).map((c): Bit => {
      if (c < on.length) {
        const [x, y, z] = heap(posts[on[c]], n[on[c]]++, 0.2);
        return { x, y, z, s: 0.17, ink: on.length === 1 && copies > 1 ? 1 : 0.45 };
      }
      return {
        x: gone.x - 1.15 + (Math.max(0, out) % 10) * 0.25,
        y: gone.h + 0.1 + Math.floor(Math.max(0, out) / 10) * 0.2,
        z: gone.z,
        s: out >= 0 && !c ? 0.17 : 0,
        ink: 0.9,
      };
    });
  });
  const says = `${FILES - lost} of the ${FILES} files are safe after ${plural(fleet.t, "step")}${lost ? `, and ${lost} ${lost === 1 ? "is" : "are"} lost for good` : ""}.`;
  return (
    <>
      <Scene
        card={card}
        span={3.5}
        tall={1.6}
        label={`Ten machines holding copies of twenty files. ${says}`}
        posts={[...posts, gone]}
        bits={bits}
      />
      <Card
        card={card}
        title="Keep files safe on machines that break"
        note={NOTE}
        facts={[
          ["Files safe", FILES - lost, `of ${FILES}`],
          ["On their last copy", copies > 1 ? fleet.at.filter((on) => on.length === 1).length : 0],
          ["Machines broken", fleet.down.filter(Boolean).length, `of ${RACKS}`],
          ["Steps", fleet.t],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Ten ordinary machines hold twenty files. A small block is one copy of a file. Now and then a machine breaks, and when it comes
              back it is empty.
            </p>
            <p>
              With one copy, every breakdown costs files. With three copies on three machines, a file is only lost if all three break before
              a new copy can be made. A dark block is a file down to its last copy.
            </p>
            <p>
              Keeping three copies and making lost ones again is how{" "}
              <a href="https://doi.org/10.1145/945445.945450">The Google File System, by Ghemawat and two others, 2003</a>, stored huge
              files on cheap machines.
            </p>
          </About>
        }
        tries={[
          {
            say: "Watch. Every file has one copy, and machines break now and then.",
            done: copies === 1 && fleet.t >= 150,
            guess: {
              ask: `Each file lives on one machine, and a broken machine comes back empty. After 150 steps, how many of the ${FILES} files will be left?`,
              options: ["Most of them", "Few of them"],
              right: lost > FILES / 2 ? 1 : 0,
            },
            result: says,
          },
          {
            say: "Start again with three copies of every file.",
            done: copies === 3 && repair && fleet.t >= 150,
            guess: {
              ask: "Each file now has three copies on three machines, and a lost copy is made again. How many files will be lost this time?",
              options: ["None, or nearly none", "About half as many"],
              right: lost <= 2 ? 0 : 1,
            },
            result: says,
          },
          {
            say: "Keep three copies, but stop making lost copies again.",
            done: copies === 3 && !repair && fleet.t >= 300,
            guess: {
              ask: "Three copies, but nobody replaces a copy that is lost. Is that still safe?",
              options: ["Yes", "No"],
              right: lost > 2 ? 1 : 0,
            },
            result: says,
          },
          {
            say: "Break a machine yourself: tap one, or use the buttons.",
            done: broke,
            result: "Everything on it is gone. Dark blocks are files down to their last copy.",
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips name="Copies of each file" items={COPIES} on={(i) => COPIES[i] === copies} pick={(i) => setCopies(COPIES[i])} />
        <Chips name="A lost copy is" items={["Made again", "Left missing"]} on={(i) => !i === repair} pick={(i) => setRepair(!i)} />
        <Chips name="Break" items={range(RACKS).map((m) => m + 1)} on={(m) => !!fleet.down[m]} pick={smash} />
        <div className="row">
          <button className="button" onClick={() => setAgain(again + 1)}>
            Start again
          </button>
        </div>
      </Card>
    </>
  );
}

// ---------- Two grids multiplied in different orders ----------

const GRIDS = ["First grid", "Second grid", "Answer"];
export function Multiplying({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [order, setOrder] = useKept("order", 0, whole(ORDERS.length)),
    [hold, setHold] = useKept("hold", HOLD[1], one(HOLD)),
    [again, setAgain] = useState(0),
    sum = useMemo(() => new Sums(order, hold), [order, hold, again]),
    [took, setTook] = useState<Record<string, number>>({});
  useTicks(() => {
    if (sum.finished) return;
    for (let i = 0; i < 4; i++) sum.step();
    if (sum.finished) setTook((t) => ({ ...t, [`${order},${hold}`]: sum.waits }));
  }, 70);
  const plates = GRIDS.map((name, g): Post => ({ x: (g - 1) * 2.45, z: 0, w: 2.25, h: 0.04, ink: 0.1, name }));
  const bits = range(3).flatMap((g) =>
    range(WIDE * WIDE).map((c): Bit => {
      const near = sum.has(g, c),
        hot = !sum.finished && sum.now[g] === c;
      return {
        x: plates[g].x + ((c % WIDE) - (WIDE - 1) / 2) * 0.26,
        y: near ? 0.3 : 0.12,
        z: (Math.floor(c / WIDE) - (WIDE - 1) / 2) * 0.26,
        s: 0.2,
        ink: hot ? 1 : near ? 0.5 : 0.2,
      };
    }),
  );
  const says = `${sum.finished ? "It" : "So far it has"} had to wait for the slow memory ${plural(sum.waits, "time")} in ${sum.looks.toLocaleString("en-GB")} looks.`,
    school = took[`0,${HOLD[1]}`],
    rows = took[`1,${HOLD[1]}`];
  return (
    <>
      <Scene
        card={card}
        span={3.9}
        tall={1.2}
        label={`Three grids of numbers side by side: two to multiply and the answer. A raised number is in the fast memory. ${says}`}
        posts={plates}
        bits={bits}
      />
      <Card
        card={card}
        title="Same sums, different order"
        note={NOTE}
        facts={[
          ["Looks", sum.looks],
          ["Waits for slow memory", sum.waits],
          ["Share that waited", percent(sum.looks ? sum.waits / sum.looks : 0)],
          ["Fast memory", hold * ROW, "numbers"],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Each small block is a number. Multiplying two grids means taking a row of the first and a column of the second, multiplying
              them pair by pair and adding up, once for every number of the answer. That is {WIDE ** 3} small multiplications, in whatever
              order they are done.
            </p>
            <p>
              A chip keeps only a few numbers in a small fast memory, and fetches them in lines of {ROW} neighbours. A raised block is in
              the fast memory now, and the dark ones are being used. Going down a column needs a new line at every step. Going along a row,
              or staying inside a small tile, mostly uses lines that are already there.
            </p>
            <p>
              Choosing blocks of numbers that fit in the fast memory is the heart of{" "}
              <a href="https://doi.org/10.1145/1356052.1356053">
                Anatomy of High-Performance Matrix Multiplication, by Goto and van de Geijn, 2008
              </a>
              , which describes how a widely used library does this multiplication.
            </p>
          </About>
        }
        tries={[
          {
            say: "Watch the way taught at school: one row times one column.",
            done: order === 0 && hold === HOLD[1] && sum.finished,
            result: says,
          },
          {
            say: "Now go row by row.",
            done: order === 1 && hold === HOLD[1] && sum.finished,
            guess: {
              ask: "The same numbers are multiplied and added, only in another order. Will it wait for the slow memory less often?",
              options: ["About as often", "Far less often"],
              right: sum.waits < (school ?? Infinity) / 2 ? 1 : 0,
            },
            result: says,
          },
          { say: "Now in small tiles.", done: order === 2 && hold === HOLD[1] && sum.finished, result: says },
          {
            say: `Back to the school way, with a fast memory of ${HOLD[2] * ROW} numbers.`,
            done: order === 0 && hold === HOLD[2] && sum.finished,
            guess: {
              ask: "Can a fast memory twice as large make the school way as good as row by row was?",
              options: ["Yes", "No"],
              right: sum.waits <= (rows ?? 0) ? 0 : 1,
            },
            result: says,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips name="Order" items={ORDERS} on={(i) => i === order} pick={setOrder} />
        <Chips name="Numbers in fast memory" items={HOLD.map((h) => h * ROW)} on={(i) => HOLD[i] === hold} pick={(i) => setHold(HOLD[i])} />
        <div className="row">
          <button className="button" onClick={() => setAgain(again + 1)}>
            Run it again
          </button>
        </div>
      </Card>
    </>
  );
}

// ---------- Requests answered in batches ----------

const SHOWN = 60,
  LONG_ENOUGH = 200;
export function Serving({ kind, reading }: Props) {
  const card = useRef<HTMLElement>(null),
    [most, setMost] = useKept("most", MOST[0], one(MOST)),
    [busy, setBusy] = useKept("busy", true, flag),
    [fill, setFill] = useKept("fill", false, flag),
    [again, setAgain] = useState(0),
    sim = useMemo(() => new Batches(most, fill, RATE[+busy]), [most, fill, busy, again]),
    [took, setTook] = useState<Record<string, number>>({});
  useTicks(() => {
    sim.step();
    if (sim.t === LONG_ENOUGH) setTook((t) => ({ ...t, [`${most},${busy},${fill}`]: sim.wait }));
  }, 90);
  const line: Post = { x: -2.6, z: 0, w: 1.5, h: 0.05, ink: 0.12, name: `${sim.line.length} waiting` },
    chip: Post = { x: 0, z: 0, w: 1.2, d: 0.8, h: 0.3, ink: sim.on.length ? 0.55 : 0.22, name: "Chip" },
    out: Post = { x: 2.6, z: 0, w: 1.5, h: 0.05, ink: 0.12, name: "Answered" };
  // Every place a request can be has its own block, shown only while a request is there.
  const pile = (p: Post, n: number, most: number, ink: number, across: number, deep = across) =>
    range(most).map((i): Bit => {
      const [x, y, z] = heap(p, i, 0.24, across, deep);
      return { x, y, z, s: i < n ? 0.19 : 0, ink };
    });
  const bits = [
    ...pile(line, sim.line.length, SHOWN, 0.45, 5),
    ...pile(chip, sim.on.length, MOST.at(-1)!, 0.95, 4, 2),
    ...pile(out, sim.out.length, 24, 0.3, 5),
  ];
  const calm = sim.t >= LONG_ENOUGH,
    steps = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-GB"),
    says = sim.waits.length
      ? `${plural(sim.line.length, "request")} waiting after ${plural(sim.t, "step")}. The last ${sim.waits.length} each took ${steps(sim.wait)} steps from arriving to being answered.`
      : `${plural(sim.line.length, "request")} waiting. None answered yet.`,
    eager = took[`${MOST.at(-1)},false,false`];
  return (
    <>
      <Scene
        card={card}
        span={3.9}
        tall={1.8}
        label={`Requests waiting on the left, a chip in the middle and answered requests on the right. ${says}`}
        posts={[line, chip, out]}
        bits={bits}
      />
      <Card
        card={card}
        title="Answer requests in batches"
        note={NOTE}
        facts={[
          ["Waiting", sim.line.length],
          ["Arrival to answer", sim.waits.length ? steps(sim.wait) : "0", "steps"],
          ["On the chip", sim.on.length, `of ${most}`],
          ["Steps", sim.t],
        ]}
        paper={
          <About kind={kind} reading={reading}>
            <p>
              Each small block is a request, such as one question to a language model. The chip in the middle answers them. Here it needs{" "}
              {WARM} steps to get going and one more for each request it answers together, so eight at once take {Batches.takes(8)} steps
              where eight in turn would take {8 * Batches.takes(1)}. Those step counts are ours, chosen to show the shape. Real chips have
              their own.
            </p>
            <p>
              That is why a service gathers requests into batches. The price is that a request may wait for the others in its batch, and
              when requests are rare, waiting for a full batch costs more than it saves.
            </p>
            <p>
              <a href="https://arxiv.org/abs/1612.03079">Clipper, by Crankshaw and five others, 2016</a>, gathers requests into batches to
              answer more of them in the same time, and caps the batch size so the first request in a batch is not kept waiting too long.
            </p>
          </About>
        }
        tries={[
          {
            say: "Watch. Requests arrive faster than the chip answers them one at a time.",
            done: most === 1 && busy && calm,
            guess: {
              ask: `The chip needs ${Batches.takes(1)} steps for one request, and a new one arrives about every 2 steps. What happens to the line?`,
              options: ["It stays short", "It keeps growing"],
              right: sim.line.length > 20 ? 1 : 0,
            },
            result: says,
          },
          {
            say: "Let it answer up to 8 at once.",
            done: most === 8 && busy && !fill && calm,
            guess: {
              ask: `Eight together take ${Batches.takes(8)} steps, where one alone takes ${Batches.takes(1)}. Will the line stop growing?`,
              options: ["Yes", "No"],
              right: sim.line.length < 20 ? 0 : 1,
            },
            result: says,
          },
          { say: "Now make requests rare.", done: most === 8 && !busy && !fill && calm, result: says },
          {
            say: "Make the chip wait until 8 have arrived.",
            done: most === 8 && !busy && fill && calm,
            guess: {
              ask: "Requests are rare, and the chip now waits for a full batch of 8 before it starts. Is a request answered sooner or later than before?",
              options: ["Sooner", "Later"],
              right: sim.wait > (eager ?? 0) ? 1 : 0,
            },
            result: says,
          },
        ]}
      >
        <p className="walk-result" aria-live="polite">
          {says}
        </p>
        <Chips name="Most it answers at once" items={MOST} on={(i) => MOST[i] === most} pick={(i) => setMost(MOST[i])} />
        <Chips name="Requests arrive" items={["Now and then", "All the time"]} on={(i) => !!i === busy} pick={(i) => setBusy(!!i)} />
        <Chips name="Starts when" items={["Anything waits", "A batch is full"]} on={(i) => !!i === fill} pick={(i) => setFill(!!i)} />
        <div className="row">
          <button className="button" onClick={() => setAgain(again + 1)}>
            Start again
          </button>
        </div>
      </Card>
    </>
  );
}
