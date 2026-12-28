"use client";
import { useState } from "react";

/** Puts a piece of text on the clipboard, and says so. */
export default function Copy({ text, name = "Copy the program" }: { text: string; name?: string }) {
  const [said, setSaid] = useState("");
  return (
    <button
      className="link copy"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setSaid("Copied");
        } catch {
          setSaid("Select it and copy by hand");
        }
        setTimeout(() => setSaid(""), 2600);
      }}
    >
      {said || name}
    </button>
  );
}
