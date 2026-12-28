/** What the voice routes share: how they refuse, wake up and send an answer in parts. */

export const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** Answers the empty request a page makes when a talk button is first pressed, so the server is awake by the time the speaker lets go. */
export const awake = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** More than a paper's text and a minute of speech need. */
export const tooBig = (request: Request) => +(request.headers.get("content-length") ?? 0) > 3_000_000;

/**
 * Sends an answer as one JSON object a line, each as soon as it is known, so the page can show the first without waiting for the rest.
 * `work` hands over early lines with `tell` and returns the last one.
 * Nothing is sent before the first line, so a fault until then is thrown here and can be answered with its own status.
 * After that the status has gone out, and `late` turns the fault into the last line.
 */
export async function inLines(work: (tell: (line: object) => void) => Promise<object>, late: (e: unknown) => object) {
  const early: object[] = [];
  let send = (line: object) => {
    early.push(line);
  };
  let wake = () => {};
  const first = new Promise<void>((r) => (wake = r));
  const last = work((line) => {
    send(line);
    wake();
  });
  await Promise.race([first, last]);

  // Someone may close the page halfway. The work still finishes, so that an answer already paid for can be kept for the next person who asks.
  let left = false;
  const body = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      send = (line) => {
        if (!left) controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
      };
      early.forEach((line) => send(line));
      send(await last.catch(late));
      if (!left) controller.close();
    },
    cancel() {
      left = true;
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
