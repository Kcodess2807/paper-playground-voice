"use client";
import { useEffect, useState } from "react";
import { walked } from "../lib/path";

/** How far a visitor has come on one path. Says nothing until they have started. */
export default function Walked({ of }: { of: string[] }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const look = () => {
      const done = walked();
      setN(of.filter((s) => done.includes(s)).length);
    };
    look();
    addEventListener("pageshow", look);
    return () => removeEventListener("pageshow", look);
  }, [of]);
  return n ? <p className="tag">{n === of.length ? "You have walked all of them." : `${n} of ${of.length} walked.`}</p> : null;
}
