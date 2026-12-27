import { z } from "zod";
import { lines, points, refused, trouble, weight } from "../../../lib/ask";

export const maxDuration = 60;
const Pages = z.array(z.string().max(40_000)).min(1).max(80);
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/**
 * The main points of a paper a learner brought, each as the paper's own sentences with their pages: its problem, its idea, how it
 * works, its result and its limits, as far as the paper states them. The learner's explanation is then marked against them by /api/back.
 */
export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("This paper is too long to send at once.", 413);
  let pages: unknown;
  try { pages = JSON.parse(String((await request.formData()).get("pages"))); } catch { return sorry("The paper did not arrive whole. Open it again.", 400); }
  const read = Pages.safeParse(pages);
  if (!read.success) return sorry("We need the paper's pages to read. Open the paper again.", 400);
  const no = refused(request, undefined, weight(read.data));
  if (no) return sorry(no, 429);
  try {
    const found = await points(lines(read.data));
    // One point is nothing to explain a paper by.
    if (found.length < 2) return sorry("We could not find sentences in this paper that state its main points plainly enough to mark against. You can still ask it questions above.", 422);
    return Response.json({ points: found }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Could not find a paper's points:", e);
    return sorry(...trouble(e));
  }
}
