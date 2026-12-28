"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { KEPT, TONGUES, type Tongue, choose, chosen, html, said, spoken, worded } from "../lib/tongue";

type Words = Record<string, string>;
const loaded = new Map<string, Promise<Words>>();
/** The site's words in one language. A file that did not arrive is forgotten, so choosing the language again asks for it again. */
function load(code: Tongue) {
  // The page's first script has already asked for the chosen language's words, before this code was loaded.
  const early = (window as { ui?: Record<string, Promise<Words>> }).ui;
  const asked =
    loaded.get(code) ??
    (
      early?.[code] ??
      fetch(`/ui/${code}.json`)
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
    ).then((words: Words) => {
      if (!Object.keys(words).length) {
        loaded.delete(code);
        delete early?.[code];
      }
      return words;
    });
  loaded.set(code, asked);
  return asked;
}

// The pages are written in English. In another language, the menus, buttons and headings are swapped on the page for words Sarvam 105B made
// when the site was built. What each piece of text said in English is remembered, so it can be put back, and so that a change React makes is seen.
// ponytail: the swap works on the finished page, not in each component. Text with a number that changes ("3 of 7") stays in English. Move the words into the components if that list grows.
const was = new WeakMap<Text, string>(),
  put = new WeakMap<Text, string>(),
  ATTRIBUTES = ["placeholder", "aria-label"];
const english = (n: Text) => (put.get(n) === n.nodeValue ? was.get(n)! : (n.nodeValue ?? ""));
const write = (n: Text, to: string) => {
  if (n.nodeValue === to) return;
  const from = english(n);
  was.set(n, from);
  put.set(n, to);
  n.nodeValue = to;
};
function swap(root: Element, words: Words | null, code: Tongue) {
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!(el instanceof HTMLElement) || el.closest(KEPT)) continue;
    for (const name of ATTRIBUTES) {
      const now = el.getAttribute(name);
      if (now === null) continue;
      // What it said in English is kept beside what we wrote, so a value React has since changed is read as new English.
      const en = `en${name.replace("-", "")}`,
        wrote = `put${name.replace("-", "")}`,
        from = el.dataset[wrote] === now ? el.dataset[en]! : now,
        to = (words && worded(words, said(from))) ?? from;
      if (to !== now) {
        el.dataset[en] = from;
        el.dataset[wrote] = to;
        el.setAttribute(name, to);
      }
    }
    const texts = [...el.childNodes].filter((n): n is Text => n.nodeType === 3);
    if (!texts.length) continue;
    if (!el.children.length) {
      // Text alone in its element is one piece, even when React keeps it in several.
      const to = words && worded(words, said(texts.map(english).join("")));
      if (to) {
        texts.forEach((n, i) => write(n, i ? "" : to));
        el.lang = html(code);
        el.dataset.put = to;
      } else {
        texts.forEach((n) => write(n, english(n)));
        if (el.dataset.put !== undefined) {
          el.removeAttribute("lang");
          delete el.dataset.put;
        }
      }
    } else
      for (const n of texts) {
        // Text beside a link or a bold word is swapped piece by piece, keeping the spaces around it.
        const from = english(n),
          to = words && worded(words, said(from));
        write(n, to ? from.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + to + b) : from);
      }
  }
}

/** Longer words, or a narrow phone, may not leave room for the menu beside the site's name. Then the menu takes a row of its own. */
function fit() {
  const bar = document.querySelector(".bar"),
    nav = bar?.querySelector("nav");
  if (!bar || !nav) return;
  bar.removeAttribute("data-tight");
  bar.toggleAttribute(
    "data-tight",
    nav.scrollWidth > nav.clientWidth + 1 ||
      nav.getBoundingClientRect().right > bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight) + 1,
  );
}

/** Shows the site in the visitor's language once they choose it, and offers the one their browser or their state suggests. It is never switched for them. */
export function Site() {
  // The chosen language is read at once in the browser, so the page is never shown in English first and swapped a moment later. Nothing drawn depends on it before an offer is made, so the server's page still matches.
  const [code, setCode] = useState<Tongue>(() => (typeof window === "undefined" ? "en-IN" : (chosen() ?? "en-IN"))),
    [offer, setOffer] = useState<Tongue>(),
    [busy, setBusy] = useState(false),
    [from, setFrom] = useState(""),
    path = usePathname();
  useEffect(() => {
    const on = (e: Event) => {
      setCode((e as CustomEvent<Tongue>).detail);
      setOffer(undefined);
    };
    addEventListener("tongue", on);
    const kept = chosen();
    let live = true;
    // The words of a language that is offered are fetched with the offer, so taking it up shows at once.
    // It is offered on the first page of a visit only. It used to come back on every page and lie over what was being read. The menu in the bar always has it.
    const suggest = (code: Tongue) => {
      const here = location.pathname;
      try {
        if ((sessionStorage.getItem("offered") ?? here) !== here) return;
        sessionStorage.setItem("offered", here);
      } catch {
        /* A browser may keep nothing. */
      }
      setFrom(here);
      setOffer(code);
      load(code);
    };
    if (kept) setCode(kept);
    else {
      const theirs = spoken(navigator.languages);
      if (theirs) suggest(theirs);
      else
        fetch("/api/near")
          .then((r) => r.json())
          .then((a) => {
            if (live && a.language in TONGUES) suggest(a.language);
          })
          .catch(() => {});
    }
    addEventListener("resize", fit);
    return () => {
      live = false;
      removeEventListener("tongue", on);
      removeEventListener("resize", fit);
    };
  }, []);
  useEffect(() => {
    const shown = () => document.documentElement.removeAttribute("data-wait");
    if (code === "en-IN") {
      swap(document.body, null, code);
      shown();
      setBusy(false);
      return fit();
    }
    let live = true,
      watch: MutationObserver | undefined;
    // On a slow connection the words take seconds to arrive. A tester thought the switch was broken, so it says what it is doing.
    setBusy(true);
    load(code).then((words) => {
      if (!live) return;
      swap(document.body, words, code);
      fit();
      shown();
      setBusy(false);
      // Only what changed is looked at again, so a page that redraws many times a second is not read from the top each time.
      watch = new MutationObserver((changes) => {
        const roots = new Set<Element>();
        for (const c of changes) {
          const el = c.type === "characterData" ? c.target.parentElement : (c.target as Element);
          if (el?.isConnected) roots.add(el);
        }
        watch!.disconnect();
        for (const el of roots) swap(el, words, code);
        watch!.observe(document.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ATTRIBUTES,
        });
      });
      watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    });
    return () => {
      live = false;
      watch?.disconnect();
    };
  }, [code]);
  if (busy)
    return (
      <aside className="tongue-offer" role="status" data-keep>
        <span lang={html(code)}>{TONGUES[code]} …</span>
      </aside>
    );
  if (!offer || code !== "en-IN" || path !== from) return null;
  return (
    <aside className="tongue-offer" aria-label="Language" data-keep>
      <p>
        Menus and buttons can be shown in <b lang={html(offer)}>{TONGUES[offer]}</b>. The papers stay in English, and each step can be read
        aloud.
      </p>
      <button className="button" lang={html(offer)} onClick={() => choose(offer)}>
        {TONGUES[offer]}
      </button>
      <button className="link" onClick={() => choose("en-IN")}>
        <span>Keep </span>English
      </button>
    </aside>
  );
}

/** The language a visitor chose, for parts that speak or listen in it. */
export function useTongue() {
  const [code, setCode] = useState<Tongue>("en-IN");
  useEffect(() => {
    const kept = chosen();
    if (kept) setCode(kept);
    const on = (e: Event) => setCode((e as CustomEvent<Tongue>).detail);
    addEventListener("tongue", on);
    return () => removeEventListener("tongue", on);
  }, []);
  return code;
}

/** The choice of language in the header, under each language's own name. A list of buttons and not a select, so it looks the same in every browser. */
export function Menu() {
  const code = useTongue(),
    box = useRef<HTMLDetailsElement>(null);
  /** Closes the list. A keyboard that was inside it goes back to the button that opened it. */
  const shut = () => {
    const inside = box.current!.contains(document.activeElement);
    box.current!.open = false;
    if (inside) box.current!.querySelector("summary")!.focus();
  };
  useEffect(() => {
    const away = (e: Event) => {
      if (box.current?.open && !(e instanceof KeyboardEvent ? e.key !== "Escape" : box.current.contains(e.target as Node))) shut();
    };
    addEventListener("pointerdown", away);
    addEventListener("keydown", away);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", away);
    };
  }, []);
  return (
    <>
      <details className="tongue-menu" ref={box} data-keep>
        <summary aria-label={`Language: ${TONGUES[code]}`}>
          <span lang={html(code)}>{TONGUES[code]}</span>
        </summary>
        <ul>
          {Object.entries(TONGUES).map(([c, name]) => (
            <li key={c}>
              <button
                lang={html(c)}
                aria-current={c === code || undefined}
                onClick={() => {
                  choose(c as Tongue);
                  shut();
                }}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      </details>
      {/* A phone's header has no room for the list, and its own picker is easier there. */}
      <label className="tongue-small" data-keep>
        <span aria-hidden="true">A/अ</span>
        <select aria-label="Language" value={code} onChange={(e) => choose(e.target.value as Tongue)}>
          {Object.entries(TONGUES).map(([c, name]) => (
            <option key={c} value={c} lang={html(c)}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

/** The choice of language, at the foot of every page that is read. */
export function Pick() {
  const code = useTongue();
  return (
    <div className="tongue-pick">
      <label>
        Language{" "}
        <select value={code} onChange={(e) => choose(e.target.value as Tongue)}>
          {Object.entries(TONGUES).map(([c, name]) => (
            <option key={c} value={c} lang={html(c)}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {code !== "en-IN" && (
        <p>
          Menus, buttons and headings were put into this language by Sarvam 105B, a language model, and not checked by a person. The papers
          stay in English, and each step of a walk can be read aloud.
        </p>
      )}
    </div>
  );
}
