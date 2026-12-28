"use client";
import { type ComponentProps, useEffect, useRef } from "react";

/**
 * A spoken reply that starts while it is still arriving. Given only the address, the browser waited for nearly the whole MP3
 * before the first word: 1.0 to 1.2 s for a two-sentence reply on 27 December 2026, against 0.2 s when fed piece by piece.
 */
export function Sound({
  src,
  lazy,
  ref,
  ...rest
}: Omit<ComponentProps<"audio">, "src"> & { src: string; /** Ask for nothing until play is pressed. */ lazy?: boolean }) {
  const own = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = own.current!;
    const stop = new AbortController();
    // One voice at a time.
    el.addEventListener("play", () => document.querySelectorAll("audio").forEach((other) => other !== el && other.pause()), {
      signal: stop.signal,
    });
    // ponytail: an iPhone has no MediaSource (it has ManagedMediaSource), so it is given the address as before. Feed that one too if iPhone learners report a slow voice.
    if (!window.MediaSource?.isTypeSupported("audio/mpeg")) {
      el.preload = lazy ? "none" : "auto";
      el.src = src;
      return () => stop.abort();
    }
    const source = new MediaSource(),
      link = URL.createObjectURL(source);
    let wanted = !lazy || el.autoplay,
      begun = false;
    const fill = async () => {
      if (begun || !wanted || source.readyState !== "open") return;
      begun = true;
      try {
        const r = await fetch(src, { signal: stop.signal });
        if (!r.ok || !r.body) throw new Error(`The voice answered ${r.status}`);
        const into = source.addSourceBuffer("audio/mpeg"),
          from = r.body.getReader();
        for (;;) {
          const { done, value } = await from.read();
          if (done) break;
          into.appendBuffer(value);
          await new Promise((next) => into.addEventListener("updateend", next, { once: true }));
        }
        source.endOfStream();
      } catch {
        if (!stop.signal.aborted) el.dispatchEvent(new Event("error"));
      }
    };
    source.addEventListener(
      "sourceopen",
      () => {
        fill();
        if (el.autoplay) el.play().catch(() => {});
      },
      { signal: stop.signal },
    );
    el.addEventListener(
      "play",
      () => {
        wanted = true;
        fill();
      },
      { signal: stop.signal },
    );
    el.src = link;
    return () => {
      stop.abort();
      URL.revokeObjectURL(link);
    };
  }, [src, lazy]);
  return (
    <audio
      ref={(el) => {
        own.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      {...rest}
    />
  );
}
