import * as THREE from "three";

export const FOV = 40;
/** The part of the window the words leave free, in pixels. */
export type Room = { x: number; y: number; w: number; h: number };
export type Pose = { z: number; far: number; side: number; tilt: number; ahead: number };
export const stand = (cam: THREE.PerspectiveCamera, p: Pose, yaw = p.side, pitch = p.tilt, r = p.far) => {
  cam.position.set(Math.sin(yaw) * Math.cos(pitch) * r, Math.sin(pitch) * r, p.z - p.ahead + Math.cos(yaw) * Math.cos(pitch) * r);
  cam.lookAt(0, 0, p.z - p.ahead);
};
/** Steps back or closer until everything at this stop just fits the room, then slides it to the middle. */
export function fit(pose: Pose, corners: THREE.Vector3[], room: Room, w: number, h: number) {
  const cam = new THREE.PerspectiveCamera(FOV, w / h, 0.1, 400),
    v = new THREE.Vector3();
  let far = pose.far * 2,
    x = 0,
    y = 0;
  for (let i = 0; i < 8; i++) {
    stand(cam, { ...pose, far });
    cam.updateMatrixWorld();
    const xs: number[] = [],
      ys: number[] = [];
    for (const c of corners) {
      v.copy(c).project(cam);
      xs.push(((v.x + 1) * w) / 2);
      ys.push(((1 - v.y) * h) / 2);
    }
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...ys),
      b = Math.max(...ys);
    x = (l + r) / 2 - room.x - room.w / 2;
    y = (t + b) / 2 - room.y - room.h / 2;
    if (i < 7) far = Math.max(3, far * Math.max((r - l) / room.w, (b - t) / room.h));
  }
  return { far, x, y };
}
