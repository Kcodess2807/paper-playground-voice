"use client";
import { useEffect, useState } from "react";

const NOTE = "Built for the Sarvam Year-End Hackathon, December 2026. सुनो, सोचो, बोलो।";

/** Two small surprises: a line in the browser console, and a note that shows when someone types "sarvam" anywhere, the search box included. */
export function Egg() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    console.log(`%cPaper Playground Voice\n%c${NOTE}\nType "sarvam" anywhere on the page.`, "font: 600 18px serif", "font: 14px sans-serif");
    let typed = "";
    let timer = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1) return; // Shift, Enter and the like are not letters
      typed = (typed + e.key.toLowerCase()).slice(-6);
      if (typed !== "sarvam") return;
      setShow(true);
      clearTimeout(timer);
      timer = window.setTimeout(() => setShow(false), 7000);
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(timer); };
  }, []);
  return <p className="egg" role="status">{show && NOTE}</p>;
}
