"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import * as THREE from "three";
import type { Vec } from "../lib/layouts";

/** A short name pinned to something in the scene. The most important comes first: a later one that would cover it is left out. */
export type Tag = {
  key: string;
  name: string;
  more?: string;
  at: Vec;
  below?: boolean;
  strong?: boolean;
  /** Sits on a ball around the middle of its group, and hides behind it. */ round?: boolean;
  /** Names a region, not a thing. */ topic?: boolean;
};
const LINE = 26,
  point = new THREE.Vector3(),
  middle = new THREE.Vector3(),
  eye = new THREE.Vector3();
/** The words themselves are ordinary page text, so they stay sharp at any distance. */
export const TagWords = ({ tags, box }: { tags: Tag[]; box: RefObject<HTMLDivElement | null> }) => (
  <div className="tags" ref={box} aria-hidden="true">
    {tags.map((t) => (
      <p key={t.key} data-below={t.below || undefined} data-strong={t.strong || undefined} data-topic={t.topic || undefined}>
        <b>{t.name}</b>
        {t.more && <span>{t.more}</span>}
      </p>
    ))}
  </div>
);
/** Keeps every name next to its part. Goes inside whatever group the parts are in. */
export function TagPins({
  tags,
  box,
  top = 60,
  left: edge = 8,
}: {
  tags: Tag[];
  box: RefObject<HTMLDivElement | null>;
  top?: number;
  /** Where the words beside the scene end, so that no name covers them. */ left?: number;
}) {
  const group = useRef<THREE.Group>(null!),
    { camera, size } = useThree();
  useFrame(() => {
    const taken: number[][] = [],
      els = box.current?.children;
    tags.forEach((t, i) => {
      const el = els?.[i] as HTMLElement | undefined;
      if (!el) return;
      point.set(...t.at);
      group.current.localToWorld(point);
      let behind = false;
      if (t.round) {
        group.current.getWorldPosition(middle);
        eye.copy(camera.position).sub(point);
        behind = middle.negate().add(point).dot(eye) < 0.22 * middle.length() * eye.length();
      }
      point.project(camera);
      const x = ((point.x + 1) / 2) * size.width,
        y = ((1 - point.y) / 2) * size.height,
        w = el.offsetWidth,
        h = el.offsetHeight,
        left = Math.min(size.width - w - 8, Math.max(edge, x - w / 2)),
        up = t.below ? y + LINE : y - LINE - h,
        r = [left - 6, up - 4, left + w + 6, up + h + 4];
      const hide =
        behind ||
        x < edge - 8 ||
        x > size.width ||
        up < top ||
        up + h > size.height ||
        point.z > 1 ||
        taken.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
      if (!hide) taken.push(r);
      el.style.opacity = hide ? "0" : "1";
      el.style.transform = `translate(${left.toFixed(1)}px, ${up.toFixed(1)}px)`;
      el.style.setProperty("--x", `${(x - left).toFixed(1)}px`);
    });
  });
  return <group ref={group} />;
}
