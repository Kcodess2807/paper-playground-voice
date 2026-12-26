"use client";
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";

/** Seconds of speech in one go. Saaras takes up to 30. */
export const LONGEST = 20;
/** A press shorter than this many milliseconds is a tap, not speech. */
const SHORTEST = 500;
export const NO_MIC = "Your browser did not let us use the microphone.";
const HOLD = "Hold the button while you speak, and let go to send.";

/**
 * Hold to talk. The button is held while speaking and let go to send, as on a walkie-talkie, so nothing is sent by a pause or a noisy room.
 * Gives back what to spread on the button, whether it is listening, and how loud the microphone hears.
 */
const woken: Record<string, number> = {};
export function useTalk(heard: (audio: Blob) => void, free: boolean, tell: (problem: string) => void, /** The address the recording will be sent to. It is asked for when the button goes down, so a sleeping server wakes while the speaker is still talking. */ wake?: string, /** The Space key works as the button from anywhere on the page, for a laptop where holding a trackpad down is awkward. */ space = false) {
  const [listening, setListening] = useState(false), [mic, setMic] = useState({ level: 0, seconds: 0 });
  const recorder = useRef<MediaRecorder>(undefined), limit = useRef(0), deaf = useRef<() => void>(undefined), held = useRef(false);
  useEffect(() => () => { clearTimeout(limit.current); deaf.current?.(); recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  const release = () => { held.current = false; if (recorder.current?.state === "recording") recorder.current.stop(); };
  const press = async () => {
    if (held.current || !free || listening) return;
    held.current = true; tell("");
    if (wake && Date.now() - (woken[wake] ?? 0) > 60_000) { woken[wake] = Date.now(); fetch(wake, { cache: "no-store" }).catch(() => {}); }
    // Whatever is being read aloud stops, so the microphone does not hear it and the speaker is not talked over.
    document.querySelectorAll("audio").forEach((a) => a.pause());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), /* A voice needs far less than the browser's usual sound quality, and a smaller file reaches the server sooner on a slow phone. */ rec = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 }), parts: Blob[] = [];
      // The first time, the browser asks for the microphone and the finger comes up to answer it. A quick tap ends the same way.
      if (!held.current) { stream.getTracks().forEach((t) => t.stop()); tell(HOLD); return; }
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => { clearTimeout(limit.current); deaf.current?.(); stream.getTracks().forEach((t) => t.stop()); held.current = false; setListening(false); if (Date.now() - began < SHORTEST) tell(HOLD); else heard(new Blob(parts, { type: rec.mimeType })); };
      const began = Date.now();
      recorder.current = rec; rec.start(); setMic({ level: 0, seconds: 0 }); setListening(true);
      limit.current = window.setTimeout(() => { if (rec.state === "recording") rec.stop(); }, LONGEST * 1000);
      // The speaker sees that they are heard. If the browser will not measure the sound, it is still recorded.
      try {
        const sound = new AudioContext(), ear = sound.createAnalyser(), wave = new Uint8Array(ear.fftSize);
        sound.createMediaStreamSource(stream).connect(ear);
        const tick = window.setInterval(() => {
          ear.getByteTimeDomainData(wave);
          setMic({ level: Math.sqrt(wave.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / wave.length), seconds: Math.floor((Date.now() - began) / 1000) });
        }, 100);
        deaf.current = () => { clearInterval(tick); sound.close(); deaf.current = undefined; };
      } catch { /* No meter. */ }
    } catch { held.current = false; tell(NO_MIC); }
  };
  const go = useRef(press); useEffect(() => { go.current = press; });
  useEffect(() => {
    if (!space) return;
    let wait = 0, down = false;
    // Space inside a box for typing, or on a button or link, keeps its own meaning. So does Space with another key.
    const ours = (e: globalThis.KeyboardEvent) => e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !(e.target as Element | null)?.closest?.("input, textarea, select, button, a, summary, [contenteditable], [role=button]");
    // ponytail: recording starts a fifth of a second into the hold, so that a tap can still move the page down as Space always does. Start at once if first words are ever lost.
    const on = (e: globalThis.KeyboardEvent) => { if (!ours(e)) return; e.preventDefault(); if (e.repeat || down) return; down = true; wait = window.setTimeout(() => { wait = 0; go.current(); }, 200); };
    const off = (e: Event) => { if (!down || ("key" in e && e.key !== " ")) return; down = false; if (wait) { clearTimeout(wait); wait = 0; if (e.type === "keyup") scrollBy({ top: innerHeight * 0.85 }); } else release(); };
    addEventListener("keydown", on); addEventListener("keyup", off); addEventListener("blur", off);
    return () => { clearTimeout(wait); removeEventListener("keydown", on); removeEventListener("keyup", off); removeEventListener("blur", off); };
  }, [space]);
  const key = (e: KeyboardEvent) => e.key === " " || e.key === "Enter";
  const hold = {
    "aria-pressed": listening, "aria-keyshortcuts": space ? "Space" : undefined, onPointerUp: release, onPointerCancel: release, onBlur: release, onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); press(); },
    onKeyDown: (e: KeyboardEvent) => { if (key(e)) { e.preventDefault(); if (!e.repeat) press(); } }, onKeyUp: (e: KeyboardEvent) => { if (key(e)) release(); },
  };
  return { listening, mic, hold };
}

/** How loud the microphone hears, and how long is left. */
export const Heard = ({ mic }: { mic: { level: number; seconds: number } }) => <p className="mic"><meter min={0} max={0.25} value={Math.min(mic.level, 0.25)} aria-label="How loud the microphone hears you" /><span>0:{String(mic.seconds).padStart(2, "0")} of 0:{LONGEST}</span></p>;
/** Shown where a keyboard is likely: the Space key does what the button does. */
export const Keyed = () => <p className="tag keyed">On a keyboard, hold the Space key instead.</p>;
