/** One way through the papers for a beginner: each solves what the one before left open. Every number is in that paper's own playground, and a test checks that. */
export type Step = {
  slug: string; name: string; asks: string;
  guess: { say: string; options: string[]; right: number; then: string; /** The numbers the answer rests on: settings, and what was measured. */ from: [Record<string, number>, number][] };
  idea: string; left: string; also?: { href: string; name: string };
};
export const PATH: Step[] = [
  { slug: "seq2seq", name: "Seq2seq", asks: "Can one network translate a whole sentence?",
    guess: { say: "They fed the English in backwards, last word first. What happened to the translations?", options: ["They got better", "They got worse", "Nothing changed"], right: 0, then: "Better: a score of 30.6, against 26.2 the normal way round. The first English words end up closer to the first translated ones.", from: [[{}, 30.59], [{ back: 0 }, 26.17]] },
    idea: "One network reads the sentence and squeezes it into a list of numbers. A second one writes the translation from that list.", left: "It has to go word by word, so training on long texts is slow." },
  { slug: "attention-is-all-you-need", name: "Transformer", asks: "Can it read all the words at once?",
    guess: { say: "It looks at a sentence through 8 heads at once. How much worse is it with only one?", options: ["Useless", "Much worse", "A little worse"], right: 2, then: "Only a little: 24.9 instead of 25.8. Every word can still see every other word, and that is what matters most.", from: [[{}, 25.8], [{ heads: 1 }, 24.9]] },
    idea: "Every word looks straight at every other word. Nothing has to wait its turn.", left: "It learned from translated sentences, and people have to write those. Plain text is everywhere.", also: { href: "/try/translator", name: "Break a real one" } },
  { slug: "bert", name: "BERT", asks: "Can it learn from plain text?",
    guess: { say: "BERT gets 84 of 100 answers right with 12 layers. How many with only 3?", options: ["About 78", "About 50", "About 20"], right: 0, then: "78 of 100. A small one is already surprisingly good, but each extra layer still helps.", from: [[{}, 84.4], [{ layers: 3 }, 77.9]] },
    idea: "Hide a word, let the model guess it, repeat. Any text becomes a lesson, and nobody has to prepare it.", left: "For every new job it still needs extra training, often on thousands of examples." },
  { slug: "gpt-3", name: "GPT-3", asks: "What if you just make it huge?",
    guess: { say: "GPT-3 guesses the last word of a story. You show it one solved example first. Does that help?", options: ["Yes, it gets better", "No, it gets worse"], right: 1, then: "Worse: 72.5 of 100 right, down from 76.2. But with 15 examples it jumps to 86.4, without changing a thing inside.", from: [[{ shots: 0 }, 76.2], [{ shots: 1 }, 72.5], [{}, 86.4]] },
    idea: "It only learns to guess the next word. Large enough, it picks up a new job from a few examples in the question.", left: "It carries on your text. That is not the same as doing what you ask." },
  { slug: "instructgpt", name: "InstructGPT", asks: "How do you teach it to listen?",
    guess: { say: "GPT-3 gave true and useful answers to 25 of 100 tricky questions. After lessons from people?", options: ["About 30", "About 50", "About 70"], right: 2, then: "69 of 100. It kept its old skill at finishing everyday stories too: 81 of 100 right, against 78 before.", from: [[{ taught: 0 }, 25.1], [{}, 68.9], [{}, 80.7], [{ taught: 0 }, 78.1]] },
    idea: "People write good answers for it to copy, then rank its own. It practises until it gets the kind of answer people like.", left: "Training a model this size again is out of reach for almost everyone." },
  { slug: "lora", name: "LoRA", asks: "Can you teach it something yourself?",
    guess: { say: "You leave the big model alone and train a small add-on. Is a much bigger add-on better?", options: ["Yes, much better", "No, it does not help"], right: 1, then: "It does not help. Size 4 scored 70.4 and size 1,024 scored 69.4, which is about the same. A sliver is enough.", from: [[{}, 70.38], [{ rank: 1024 }, 69.37]] },
    idea: "Freeze everything the model knows, and train only a thin strip beside each layer.", left: "" },
];
/** The same idea for pictures: from the first deep network that could see, to the design that caught up with transformers. */
const SEE: Step[] = [
  { slug: "alexnet", name: "AlexNet", asks: "Can a network learn to see from examples?",
    guess: { say: "A later study rebuilt it, then took out two middle layers and the wide layers near the end. It had named 41 photos in 100 wrong. And now?", options: ["About 45", "About 55", "About 70"], right: 2, then: "71 in 100. Taking out either group alone cost only four or five. It needs its depth.", from: [[{}, 40.5], [{ middle: 0, wide: 0 }, 71.3], [{ middle: 0 }, 45.4], [{ wide: 0 }, 44.8]] },
    idea: "Show a deep network more than a million labelled photos, and let it find its own patterns.", left: "It had eight layers. Nobody knew how much more depth would give." },
  { slug: "vgg", name: "VGG", asks: "What if we just go deeper?",
    guess: { say: "Going from 11 layers to 16 cut the mistakes from 29.6 to 27.0 in 100. What did 19 layers do?", options: ["Cut them again, to about 25", "Almost nothing", "Made it much worse"], right: 1, then: "Almost nothing: 27.3, which is about the same as 27.0. Stacking more of the same had stopped paying off.", from: [[{ depth: 11 }, 29.6], [{}, 27], [{ depth: 19 }, 27.3]] },
    idea: "Use one tiny window everywhere, and stack many more layers.", left: "Past 16 layers, more depth stopped helping. Something was getting in the way." },
  { slug: "resnet", name: "ResNet", asks: "Why did deeper networks stop getting better?",
    guess: { say: "A plain network with 34 layers named 28.5 photos in 100 wrong. Add a shortcut around every pair of layers. And now?", options: ["About 28", "About 25", "About 15"], right: 1, then: "25.0. With shortcuts the deeper network finally beats the 18-layer one, which stays at 27.9.", from: [[{ short: 0 }, 28.54], [{}, 25.03], [{ depth: 18 }, 27.88]] },
    idea: "Let every pair of layers learn only a change, and carry the rest around them on a shortcut.", left: "It still looks through small windows. Far-apart parts of a photo meet only after many layers." },
  { slug: "vision-transformer", name: "Vision Transformer", asks: "Does seeing need its own kind of network?",
    guess: { say: "It cuts the photo into pieces and reads them like words. It names 78 photos in 100 right. What happens with pieces twice as wide?", options: ["It gets better", "It gets worse", "Nothing changes"], right: 1, then: "Worse: 73.4 right, down from 77.9. Bigger pieces mean fewer of them, and less detail to look at.", from: [[{}, 77.91], [{ piece: 32 }, 73.38]] },
    idea: "Cut the photo into pieces, and let every piece look at every other, as words do in a Transformer.", left: "It needed far more photos to learn from than the older designs." },
  { slug: "convnext", name: "ConvNeXt", asks: "Was the old design really beaten?",
    guess: { say: "Its window is 7 dots wide. Make it 11 wide. What happens to the score?", options: ["Clearly better", "Clearly worse", "About the same"], right: 2, then: "About the same: 80.5 right in 100, against 80.6. Past a width of 7, a bigger window stops helping.", from: [[{}, 80.57], [{ window: 11 }, 80.47]] },
    idea: "Take the classic window design and modernise it one step at a time, measuring every step.", left: "" },
];
/** From outlining a picture to making one. */
const DRAW: Step[] = [
  { slug: "u-net", name: "U-Net", asks: "Can a network answer for every dot of a picture?",
    guess: { say: "A later study took out all four of its bridges. What happened to how well it outlines cell nuclei?", options: ["Much worse", "A little worse", "Nothing"], right: 0, then: "Much worse here: 64 instead of 76. On another test in the same study, outlining glands, it made almost no difference: 87 against 85.", from: [[{}, 76.45], [{ s1: 0, s2: 0, s3: 0, s4: 0 }, 64.18], [{}, 85.45], [{ s1: 0, s2: 0, s3: 0, s4: 0 }, 87.29]] },
    idea: "Shrink the picture to understand it, grow it back to full size, and pass the fine detail across on bridges.", left: "It marks what is in a picture. It cannot make a new one." },
  { slug: "ddpm", name: "DDPM", asks: "Can a network make a picture out of noise?",
    guess: { say: "The network learns to guess the noise that was added. Mark its guesses strictly by the maths, or by a simpler rule the authors tried?", options: ["Strict is better", "Simple is better"], right: 1, then: "Simple: its pictures land 3.2 away from real photos, against 13.5 with strict marking. Lower is closer.", from: [[{}, 3.17], [{ goal: 2 }, 13.51]] },
    idea: "Bury photos in noise a little at a time, and train a network to undo one small step. Then run it backwards from pure noise.", left: "Making one picture takes a thousand small steps." },
  { slug: "ddim", name: "DDIM", asks: "Does it need all thousand steps?",
    guess: { say: "Make a picture in only 10 steps. Add fresh noise at every step, as before, or none?", options: ["Fresh noise is better", "No noise is better"], right: 1, then: "No noise: 13.4 away from real photos, against 41.1 with it. At 100 steps the gap nearly closes: 4.2 against 5.8.", from: [[{}, 13.36], [{ luck: 1 }, 41.07], [{ steps: 100 }, 4.16], [{ steps: 100, luck: 1 }, 5.78]] },
    idea: "Take the same trained network and jump many steps at once, without adding fresh noise on the way.", left: "The network doing the work is still a U-Net." },
  { slug: "dit", name: "DiT", asks: "What if a transformer does the drawing?",
    guess: { say: "Swap the U-Net for a transformer, then grow it from its smallest size to its largest. Its pictures get…", options: ["A little closer to real photos", "Much closer", "No closer"], right: 1, then: "Much closer: from 68.4 away to 19.5. Each step also costs about twenty times the work.", from: [[{ size: 1 }, 68.4], [{}, 19.47], [{ size: 1 }, 6.06], [{}, 118.64]] },
    idea: "Swap the U-Net for a transformer that reads the picture in pieces. Then make it bigger.", left: "" },
];
/** Papers with an equation and a short program of their own. */
/** Every guided way through the papers. */
export type Way = { slug: string; title: string; short: string; lead: string; steps: Step[]; /** What the path leaves out, said plainly. */ end?: { title: string; text: string; also?: { href: string; name: string } } };
export const PATHS: Way[] = [
  { slug: "chatgpt", title: "Understand ChatGPT in six papers", short: "Understand ChatGPT", lead: "Each one solves a problem the last one left behind. Guess first, then walk inside.", steps: PATH },
  { slug: "seeing", title: "How AI learned to see, in five papers", short: "How AI learned to see", lead: "Ten years of naming what is in a photo. Guess first, then walk inside.", steps: SEE,
    end: { title: "So which design won?", text: "Neither, on this test. ConvNeXt is built from windows, and it matched the transformers it was compared with. Accuracy alone does not settle the choice between them." } },
  { slug: "drawing", title: "How AI draws a picture, in four papers", short: "How AI draws", lead: "From outlining what is in a picture to making a new one. Guess first, then walk inside.", steps: DRAW,
    end: { title: "What these four leave out", text: "All of them start from noise and make some picture. Telling a model what to draw, in words, came from other papers. One of them matches photos with captions.", also: { href: "/play/clip", name: "Walk inside CLIP" } } },
];

/** The path a paper belongs to, and its place on it. */
/** Papers with an equation-and-code page: every paper on a path. */
export const DEEPER_PAPERS = PATHS.flatMap((p) => p.steps.map((s) => s.slug));
export const onPath = (slug: string) => { for (const path of PATHS) { const i = path.steps.findIndex((s) => s.slug === slug); if (i >= 0) return { path, i }; } };

/** Which papers a visitor has walked to the end, kept only in their own browser. The name of the key is older than the other paths. */
const KEY = "path-chatgpt";
export const walked = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((s) => typeof s === "string" && /^[a-z0-9-]{1,60}$/.test(s)).slice(-200) : []; } catch { return []; } };
export const mark = (slug: string) => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...walked(), slug])])); } catch { /* A browser may keep nothing. */ } };
