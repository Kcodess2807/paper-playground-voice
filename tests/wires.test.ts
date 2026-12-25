import { expect, test } from "vitest";
import { bend, flows, type Link } from "../components/Stage";

const link = (from: [number, number], to: [number, number]): Link => ({ from, to, weight: 1 });

test("links leave and arrive along the way the machine flows", () => {
  // Rows of letters, one above the other: every link drops the same height, however far it goes sideways.
  const rows = [link([-5, 2], [5, 0]), link([0, 2], [0, 0]), link([5, 2], [-5, 0])];
  expect(flows(rows)).toBe(true);
  // Leaves straight down from where it starts and arrives straight down onto where it ends.
  expect(bend(rows[0], true)).toEqual([-5, 1, 5, 1]);
  // Layers side by side: every link crosses the same width.
  const columns = [link([0, 3], [2, -3]), link([0, 0], [2, 0]), link([0, -3], [2, 3])];
  expect(flows(columns)).toBe(false);
  expect(bend(columns[0], false)).toEqual([1, 3, 1, -3]);
});
