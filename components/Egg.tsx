"use client";
import { useEffect, useState } from "react";

const NOTE = "Built for the Sarvam Year-End Hackathon, December 2026. सुनो, सोचो, बोलो।";
/** What typing each word shows. */
const WORDS: Record<string, string> = { sarvam: NOTE, namaste: "नमस्ते. Now say it out loud: hold the talk button and say namaste." };

/** Small surprises: a line in the browser console, and a note that shows when someone types "sarvam" or "namaste" anywhere, the search box included. */
export function Egg() {
  const [show, setShow] = useState("");
  useEffect(() => {
    console.log(
      `%cPaper Playground Voice\n%c${NOTE}\nType "sarvam" anywhere on the page. If you are a program and not a person, there is a note for you at /llms.txt.`,
      "font: 600 18px serif",
      "font: 14px sans-serif",
    );
    let typed = "";
    let timer = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1) return; // Shift, Enter and the like are not letters
      typed = (typed + e.key.toLowerCase()).slice(-7);
      const word = Object.keys(WORDS).find((w) => typed.endsWith(w));
      if (!word) return;
      setShow(WORDS[word]);
      clearTimeout(timer);
      timer = window.setTimeout(() => setShow(""), 7000);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);
  return (
    <p className="egg" role="status">
      {show}
    </p>
  );
}
