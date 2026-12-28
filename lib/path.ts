/** One way through the papers for a beginner: each solves what the one before left open. Every number is in that paper's own playground, and a test checks that. */
export type Step = {
  slug: string;
  name: string;
  asks: string;
  guess: {
    say: string;
    options: string[];
    right: number;
    then: string;
    /** The numbers the answer rests on: settings, and what was measured. */ from: [Record<string, number>, number][];
  };
  idea: string;
  left: string;
  also?: { href: string; name: string };
};
export const PATH: Step[] = [
  {
    slug: "seq2seq",
    name: "Seq2seq",
    asks: "Can one network translate a whole sentence?",
    guess: {
      say: "They fed the English in backwards, last word first. What happened to the translations?",
      options: ["They got better", "They got worse", "Nothing changed"],
      right: 0,
      then: "Better: a score of 30.6, against 26.2 the normal way round. The first English words end up closer to the first translated ones.",
      from: [
        [{}, 30.59],
        [{ back: 0 }, 26.17],
      ],
    },
    idea: "One network reads the sentence and squeezes it into a list of numbers. A second one writes the translation from that list.",
    left: "It has to go word by word, so training on long texts is slow.",
  },
  {
    slug: "attention-is-all-you-need",
    name: "Transformer",
    asks: "Can it read all the words at once?",
    guess: {
      say: "It looks at a sentence through 8 heads at once. How much worse is it with only one?",
      options: ["Useless", "Much worse", "A little worse"],
      right: 2,
      then: "Only a little: 24.9 instead of 25.8. Every word can still see every other word, and that is what matters most.",
      from: [
        [{}, 25.8],
        [{ heads: 1 }, 24.9],
      ],
    },
    idea: "Every word looks straight at every other word. Nothing has to wait its turn.",
    left: "It learned from translated sentences, and people have to write those. Plain text is everywhere.",
    also: { href: "/try/translator", name: "Break a real one" },
  },
  {
    slug: "bert",
    name: "BERT",
    asks: "Can it learn from plain text?",
    guess: {
      say: "BERT gets 84 of 100 answers right with 12 layers. How many with only 3?",
      options: ["About 78", "About 50", "About 20"],
      right: 0,
      then: "78 of 100. A small one is already surprisingly good, but each extra layer still helps.",
      from: [
        [{}, 84.4],
        [{ layers: 3 }, 77.9],
      ],
    },
    idea: "Hide a word, let the model guess it, repeat. Any text becomes a lesson, and nobody has to prepare it.",
    left: "For every new job it still needs extra training, often on thousands of examples.",
  },
  {
    slug: "gpt-3",
    name: "GPT-3",
    asks: "What if you just make it huge?",
    guess: {
      say: "GPT-3 guesses the last word of a story. You show it one solved example first. Does that help?",
      options: ["Yes, it gets better", "No, it gets worse"],
      right: 1,
      then: "Worse: 72.5 of 100 right, down from 76.2. But with 15 examples it jumps to 86.4, without changing a thing inside.",
      from: [
        [{ shots: 0 }, 76.2],
        [{ shots: 1 }, 72.5],
        [{}, 86.4],
      ],
    },
    idea: "It only learns to guess the next word. Large enough, it picks up a new job from a few examples in the question.",
    left: "It carries on your text. That is not the same as doing what you ask.",
  },
  {
    slug: "instructgpt",
    name: "InstructGPT",
    asks: "How do you teach it to listen?",
    guess: {
      say: "GPT-3 gave true and useful answers to 25 of 100 tricky questions. After lessons from people?",
      options: ["About 30", "About 50", "About 70"],
      right: 2,
      then: "69 of 100. It kept its old skill at finishing everyday stories too: 81 of 100 right, against 78 before.",
      from: [
        [{ taught: 0 }, 25.1],
        [{}, 68.9],
        [{}, 80.7],
        [{ taught: 0 }, 78.1],
      ],
    },
    idea: "People write good answers for it to copy, then rank its own. It practises until it gets the kind of answer people like.",
    left: "Training a model this size again is out of reach for almost everyone.",
  },
  {
    slug: "lora",
    name: "LoRA",
    asks: "Can you teach it something yourself?",
    guess: {
      say: "You leave the big model alone and train a small add-on. Is a much bigger add-on better?",
      options: ["Yes, much better", "No, it does not help"],
      right: 1,
      then: "It does not help. Size 4 scored 70.4 and size 1,024 scored 69.4, which is about the same. A sliver is enough.",
      from: [
        [{}, 70.38],
        [{ rank: 1024 }, 69.37],
      ],
    },
    idea: "Freeze everything the model knows, and train only a thin strip beside each layer.",
    left: "",
  },
];
/** The same idea for pictures: from the first deep network that could see, to the design that caught up with transformers. */
const SEE: Step[] = [
  {
    slug: "alexnet",
    name: "AlexNet",
    asks: "Can a network learn to see from examples?",
    guess: {
      say: "A later study rebuilt it, then took out two middle layers and the wide layers near the end. It had named 41 photos in 100 wrong. And now?",
      options: ["About 45", "About 55", "About 70"],
      right: 2,
      then: "71 in 100. Taking out either group alone cost only four or five. It needs its depth.",
      from: [
        [{}, 40.5],
        [{ middle: 0, wide: 0 }, 71.3],
        [{ middle: 0 }, 45.4],
        [{ wide: 0 }, 44.8],
      ],
    },
    idea: "Show a deep network more than a million labelled photos, and let it find its own patterns.",
    left: "It had eight layers. Nobody knew how much more depth would give.",
  },
  {
    slug: "vgg",
    name: "VGG",
    asks: "What if we just go deeper?",
    guess: {
      say: "Going from 11 layers to 16 cut the mistakes from 29.6 to 27.0 in 100. What did 19 layers do?",
      options: ["Cut them again, to about 25", "Almost nothing", "Made it much worse"],
      right: 1,
      then: "Almost nothing: 27.3, which is about the same as 27.0. Stacking more of the same had stopped paying off.",
      from: [
        [{ depth: 11 }, 29.6],
        [{}, 27],
        [{ depth: 19 }, 27.3],
      ],
    },
    idea: "Use one tiny window everywhere, and stack many more layers.",
    left: "Past 16 layers, more depth stopped helping. Something was getting in the way.",
  },
  {
    slug: "resnet",
    name: "ResNet",
    asks: "Why did deeper networks stop getting better?",
    guess: {
      say: "A plain network with 34 layers named 28.5 photos in 100 wrong. Add a shortcut around every pair of layers. And now?",
      options: ["About 28", "About 25", "About 15"],
      right: 1,
      then: "25.0. With shortcuts the deeper network finally beats the 18-layer one, which stays at 27.9.",
      from: [
        [{ short: 0 }, 28.54],
        [{}, 25.03],
        [{ depth: 18 }, 27.88],
      ],
    },
    idea: "Let every pair of layers learn only a change, and carry the rest around them on a shortcut.",
    left: "It still looks through small windows. Far-apart parts of a photo meet only after many layers.",
  },
  {
    slug: "vision-transformer",
    name: "Vision Transformer",
    asks: "Does seeing need its own kind of network?",
    guess: {
      say: "It cuts the photo into pieces and reads them like words. It names 78 photos in 100 right. What happens with pieces twice as wide?",
      options: ["It gets better", "It gets worse", "Nothing changes"],
      right: 1,
      then: "Worse: 73.4 right, down from 77.9. Bigger pieces mean fewer of them, and less detail to look at.",
      from: [
        [{}, 77.91],
        [{ piece: 32 }, 73.38],
      ],
    },
    idea: "Cut the photo into pieces, and let every piece look at every other, as words do in a Transformer.",
    left: "It needed far more photos to learn from than the older designs.",
  },
  {
    slug: "convnext",
    name: "ConvNeXt",
    asks: "Was the old design really beaten?",
    guess: {
      say: "Its window is 7 dots wide. Make it 11 wide. What happens to the score?",
      options: ["Clearly better", "Clearly worse", "About the same"],
      right: 2,
      then: "About the same: 80.5 right in 100, against 80.6. Past a width of 7, a bigger window stops helping.",
      from: [
        [{}, 80.57],
        [{ window: 11 }, 80.47],
      ],
    },
    idea: "Take the classic window design and modernise it one step at a time, measuring every step.",
    left: "",
  },
];
/** From outlining a picture to making one. */
const DRAW: Step[] = [
  {
    slug: "u-net",
    name: "U-Net",
    asks: "Can a network answer for every dot of a picture?",
    guess: {
      say: "A later study took out all four of its bridges. What happened to how well it outlines cell nuclei?",
      options: ["Much worse", "A little worse", "Nothing"],
      right: 0,
      then: "Much worse here: 64 instead of 76. On another test in the same study, outlining glands, it made almost no difference: 87 against 85.",
      from: [
        [{}, 76.45],
        [{ s1: 0, s2: 0, s3: 0, s4: 0 }, 64.18],
        [{}, 85.45],
        [{ s1: 0, s2: 0, s3: 0, s4: 0 }, 87.29],
      ],
    },
    idea: "Shrink the picture to understand it, grow it back to full size, and pass the fine detail across on bridges.",
    left: "It marks what is in a picture. It cannot make a new one.",
  },
  {
    slug: "ddpm",
    name: "DDPM",
    asks: "Can a network make a picture out of noise?",
    guess: {
      say: "The network learns to guess the noise that was added. Mark its guesses strictly by the maths, or by a simpler rule the authors tried?",
      options: ["Strict is better", "Simple is better"],
      right: 1,
      then: "Simple: its pictures land 3.2 away from real photos, against 13.5 with strict marking. Lower is closer.",
      from: [
        [{}, 3.17],
        [{ goal: 2 }, 13.51],
      ],
    },
    idea: "Bury photos in noise a little at a time, and train a network to undo one small step. Then run it backwards from pure noise.",
    left: "Making one picture takes a thousand small steps.",
  },
  {
    slug: "ddim",
    name: "DDIM",
    asks: "Does it need all thousand steps?",
    guess: {
      say: "Make a picture in only 10 steps. Add fresh noise at every step, as before, or none?",
      options: ["Fresh noise is better", "No noise is better"],
      right: 1,
      then: "No noise: 13.4 away from real photos, against 41.1 with it. At 100 steps the gap nearly closes: 4.2 against 5.8.",
      from: [
        [{}, 13.36],
        [{ luck: 1 }, 41.07],
        [{ steps: 100 }, 4.16],
        [{ steps: 100, luck: 1 }, 5.78],
      ],
    },
    idea: "Take the same trained network and jump many steps at once, without adding fresh noise on the way.",
    left: "The network doing the work is still a U-Net.",
  },
  {
    slug: "dit",
    name: "DiT",
    asks: "What if a transformer does the drawing?",
    guess: {
      say: "Swap the U-Net for a transformer, then grow it from its smallest size to its largest. Its pictures get…",
      options: ["A little closer to real photos", "Much closer", "No closer"],
      right: 1,
      then: "Much closer: from 68.4 away to 19.5. Each step also costs about twenty times the work.",
      from: [
        [{ size: 1 }, 68.4],
        [{}, 19.47],
        [{ size: 1 }, 6.06],
        [{}, 118.64],
      ],
    },
    idea: "Swap the U-Net for a transformer that reads the picture in pieces. Then make it bigger.",
    left: "",
  },
];
/** The other papers, said once. A path adds what each one leaves open on that path. */
const MORE: Omit<Step, "left">[] = [
  {
    slug: "luong-attention",
    name: "Luong attention",
    asks: "Must the whole sentence fit in one list of numbers?",
    guess: {
      say: "While it translates, it looks back at the English. At every word, or only through a small window it picks for itself?",
      options: ["Every word is better", "The window is better", "No difference"],
      right: 1,
      then: "The window: a score of 19.0, against 17.3 for every word with the same way of scoring a match. With another way of scoring, every word reached 18.6.",
      from: [
        [{}, 19],
        [{ where: 1 }, 17.3],
        [{ where: 1, score: 1 }, 18.6],
      ],
    },
    idea: "While it writes each word of the translation, it looks back at the English words that matter for that word.",
  },
  {
    slug: "gpt-1",
    name: "GPT-1",
    asks: "Can reading books help with every language task?",
    guess: {
      say: "It first practises guessing the next word in books, then learns each task. Its average on eight language tests is 74.7. Skip the practice. And now?",
      options: ["About 72", "About 60", "About 40"],
      right: 1,
      then: "59.9. Almost fifteen points come from reading first. Swapping in an older word-by-word network cost less: 69.1.",
      from: [
        [{}, 74.7],
        [{ training: 3 }, 59.9],
        [{ net: 2 }, 69.1],
      ],
    },
    idea: "Let a Transformer practise guessing the next word in books. Then train it a little more on each task.",
  },
  {
    slug: "electra",
    name: "ELECTRA",
    asks: "Is filling gaps the best practice game?",
    guess: {
      say: "Some words in a text are swapped for likely ones, and it has to say for every word whether it is the original. Same size, same tests. Which practice game scores higher?",
      options: ["Fill the gap", "Spot the swap", "No difference"],
      right: 1,
      then: "Spot the swap: 85.1 against 82.2. In the smallest model the gap is wider, 79.9 against 75.1.",
      from: [
        [{}, 85.1],
        [{ task: 0 }, 82.2],
        [{ size: 1 }, 79.9],
        [{ size: 1, task: 0 }, 75.1],
      ],
    },
    idea: "A small network swaps some words for likely ones. The main network says, for every word, whether it is the original.",
  },
  {
    slug: "bart",
    name: "BART",
    asks: "What if it has to repair the whole text?",
    guess: {
      say: "It learns by repairing spoiled text. With its best kind of damage it scores 90.8 out of 100 at finding answers in a text. Spoil the text only by shuffling its sentences. And now?",
      options: ["About 90", "About 85", "About 60"],
      right: 1,
      then: "85.4. Shuffling alone teaches less. The three kinds that hide or remove words all score above 90.",
      from: [
        [{}, 90.8],
        [{ noise: 4 }, 85.4],
        [{ noise: 1 }, 90.4],
        [{ noise: 2 }, 90.4],
        [{ noise: 3 }, 90.8],
      ],
    },
    idea: "Spoil a text, by hiding stretches of it and shuffling its sentences, and train the model to write the original back.",
  },
  {
    slug: "albert",
    name: "ALBERT",
    asks: "Does every layer need its own numbers?",
    guess: {
      say: "With its own numbers in every layer, this model holds 89 million of them and scores 81.6 on five language tests. Make all layers share one set: 12 million. And now?",
      options: ["About 80", "About 70", "About 55"],
      right: 0,
      then: "80.1. A model more than seven times smaller loses a point and a half.",
      from: [
        [{ share: 0 }, 81.6],
        [{ share: 0 }, 89],
        [{}, 80.1],
        [{}, 12],
      ],
    },
    idea: "Use the same layer again and again, and keep each word's own list of numbers short.",
  },
  {
    slug: "wanda",
    name: "Wanda",
    asks: "Can you cut half of it away?",
    guess: {
      say: "Cut away half the weights of a language model and train nothing again. Whole, it answers 60 questions in 100 right. Cutting the smallest weights leaves 47. Wanda also looks at what flows into each weight. And then?",
      options: ["About 48", "About 54", "About 60"],
      right: 1,
      then: "54.2. In the biggest model the cut costs almost nothing: 66.7 against 67.0 whole.",
      from: [
        [{ cut: 0 }, 59.99],
        [{ cut: 1 }, 46.94],
        [{}, 54.21],
        [{ size: 65 }, 66.67],
        [{ cut: 0, size: 65 }, 66.97],
      ],
    },
    idea: "Score each weight by its size times the size of the number flowing into it. Cut the lowest half, and train nothing again.",
  },
  {
    slug: "bitnet",
    name: "BitNet",
    asks: "Do the weights need to be fractions at all?",
    guess: {
      say: "Every weight may only be −1, 0 or +1. Against the same model with ordinary weights, how well does it guess the next word?",
      options: ["Much worse", "A little worse", "About as well"],
      right: 2,
      then: "About as well: 9.91 against 10.04, where lower is better. It needs 2.2 gigabytes of memory in place of 7.9.",
      from: [
        [{}, 9.91],
        [{ w: 16 }, 10.04],
        [{}, 2.22],
        [{ w: 16 }, 7.89],
      ],
    },
    idea: "Train a language model whose weights can only be −1, 0 or +1.",
  },
  {
    slug: "deep-compression",
    name: "Deep Compression",
    asks: "How small can a trained network get?",
    guess: {
      say: "AlexNet takes 240 megabytes and names 42.78 photos in 100 wrong. Cut its weakest connections, let the rest share a few values, and store those cleverly: 6.9 megabytes. And now?",
      options: ["The same", "About 45", "About 55"],
      right: 0,
      then: "The same, 42.78, at about a thirty-fifth of the size. Squeezed harder, to 4 and 2 bits for each weight, it slips to 44.77.",
      from: [
        [{ bits: 0 }, 42.78],
        [{ bits: 0 }, 240],
        [{}, 42.78],
        [{}, 6.9],
        [{ bits: 42 }, 44.77],
      ],
    },
    idea: "Cut the connections that matter least, make the rest share a small set of values, and give the commonest values the shortest codes.",
  },
  {
    slug: "mobilenet",
    name: "MobileNet",
    asks: "Can a network this good run on a phone?",
    guess: {
      say: "It looks in two light steps where others use one heavy one. That cuts the work for a photo from 4,866 million sums to 569 million. The heavy way names 71.7 photos in 100 right. And the light way?",
      options: ["About 70", "About 60", "About 45"],
      right: 0,
      then: "70.6. One point lost, for under an eighth of the work.",
      from: [
        [{ block: 1 }, 71.7],
        [{ block: 1 }, 4866],
        [{}, 70.6],
        [{}, 569],
      ],
    },
    idea: "Split each heavy step in two: first filter every layer of the picture by itself, then mix the results.",
  },
  {
    slug: "mobilenetv2",
    name: "MobileNetV2",
    asks: "Can the phone network be built better?",
    guess: {
      say: "It names 72.0 photos in 100 right. Make every layer 1.4 times as wide, which nearly doubles the work. And now?",
      options: ["About 73", "About 75", "About 80"],
      right: 1,
      then: "74.7. Almost three points, but a photo now takes 143 thousandths of a second on a phone in place of 75.",
      from: [
        [{}, 72],
        [{ width: 1.4 }, 74.7],
        [{ width: 1.4 }, 143],
        [{}, 75],
        [{}, 300],
        [{ width: 1.4 }, 585],
      ],
    },
    idea: "Build each block thin, wide, then thin again, and add a shortcut between the thin ends.",
  },
  {
    slug: "efficientnet",
    name: "EfficientNet",
    asks: "What is the best way to grow a network?",
    guess: {
      say: "You may spend about four times the work to grow a network. Deeper, wider, or a sharper photo: each alone gives about 79 right in 100. What does a little of all three give?",
      options: ["About 79 too", "About 81", "About 90"],
      right: 1,
      then: "81.1, for the same work. Deeper alone gave 79.0, wider 78.9 and sharper 79.1. All started from 77.3.",
      from: [
        [{ grow: 1 }, 79],
        [{ grow: 2 }, 78.9],
        [{ grow: 3 }, 79.1],
        [{ grow: 4 }, 81.1],
        [{}, 77.3],
      ],
    },
    idea: "Grow depth, width and photo size together, in a fixed ratio.",
  },
  {
    slug: "faster-r-cnn",
    name: "Faster R-CNN",
    asks: "Where in the photo are the things?",
    guess: {
      say: "To find things, it first needs suggestions for where to look. An older program made those by fixed rules, and it scored 68.1 out of 100 for objects found. Let the network suggest the boxes itself. And now?",
      options: ["About 60", "About 70", "About 85"],
      right: 1,
      then: "69.9. But only when it starts from trial boxes of several sizes and shapes. With small squares alone it scores 65.8.",
      from: [
        [{ props: 0 }, 68.1],
        [{}, 69.9],
        [{ sizes: 1, shapes: 1 }, 65.8],
      ],
    },
    idea: "One network looks at the photo once. It suggests boxes that may hold something, then names what is in each.",
  },
  {
    slug: "mask-r-cnn",
    name: "Mask R-CNN",
    asks: "Can it trace the outline, not just a box?",
    guess: {
      say: "To outline an object, it lifts a box out of the patterns the network made. Cut roughly, snapped to a coarse grid, it scores 26.9 out of 100. Cut exactly?",
      options: ["About 27", "About 30", "About 45"],
      right: 1,
      then: "30.3. A small slip matters when the outline has to fit dot for dot. A deeper network that keeps several sizes reaches 35.4.",
      from: [
        [{ align: 0 }, 26.9],
        [{}, 30.3],
        [{ depth: 101, fpn: 1 }, 35.4],
      ],
    },
    idea: "Add a small branch to the box finder that paints, for every box, which dots belong to the object.",
  },
  {
    slug: "detr",
    name: "DETR",
    asks: "Can a transformer find things without trial boxes?",
    guess: {
      say: "One half of it looks across the whole photo, the other half lists the things it sees. It scores 40.6 for objects found. Take out the half that looks across the photo. And now?",
      options: ["About 40", "About 37", "About 20"],
      right: 1,
      then: "36.7. Large objects lose the most: 54.2, down from 60.2.",
      from: [
        [{}, 40.6],
        [{ enc: 0 }, 36.7],
        [{ enc: 0 }, 54.2],
        [{}, 60.2],
      ],
    },
    idea: "Hand the photo to a transformer and let it write the list of objects directly: what each is, and where.",
  },
  {
    slug: "swin",
    name: "Swin",
    asks: "Can a transformer look through windows?",
    guess: {
      say: "Its pieces look only at others in the same small window, which keeps the work low. With the windows in the same place in every layer it names 80.2 photos in 100 right. Shift them from one layer to the next?",
      options: ["About 80, no change", "About 81", "About 90"],
      right: 1,
      then: "81.3. Finding objects gains more: 50.5 against 47.7. Shifting links each window to its neighbours.",
      from: [
        [{ shift: 0 }, 80.2],
        [{}, 81.3],
        [{}, 50.5],
        [{ shift: 0 }, 47.7],
      ],
    },
    idea: "Let pieces of the photo look only at others in the same small window, and move the windows from one layer to the next.",
  },
  {
    slug: "deit",
    name: "DeiT",
    asks: "Does it really need that many photos?",
    guess: {
      say: "A photo-reading transformer learns with an older trained network as its teacher. Alone it names 81.8 photos in 100 right. Show it all of the teacher's scores for every photo. And now?",
      options: ["About 84", "81.8 again", "About 79"],
      right: 1,
      then: "81.8 again. Marked against only the teacher's first choice it reaches 83.0, and 83.4 with an extra piece that holds the teacher's answer.",
      from: [
        [{ teach: 0 }, 81.8],
        [{ teach: 1 }, 81.8],
        [{ teach: 2 }, 83],
        [{}, 83.4],
      ],
    },
    idea: "Train the transformer on the usual set of photos, with an older trained network as its teacher.",
  },
  {
    slug: "mae",
    name: "MAE",
    asks: "Can it learn to see without labels?",
    guess: {
      say: "It hides most of a photo and learns to paint the missing parts back. A second network does the painting. Shrink that one from 8 layers to 1. After more training it named 84.9 photos in 100 right. And now?",
      options: ["About 85", "About 75", "About 60"],
      right: 0,
      then: "84.8, about the same. But used as it is, without more training, it drops from 73.5 to 65.5.",
      from: [
        [{}, 84.9],
        [{ depth: 1 }, 84.8],
        [{}, 73.5],
        [{ depth: 1 }, 65.5],
      ],
    },
    idea: "Hide most of a photo and train the network to paint the missing pieces back. Nobody has to label anything.",
  },
  {
    slug: "dropout",
    name: "Dropout",
    asks: "How do you stop a network memorising?",
    guess: {
      say: "It reads handwritten digits and gets 1.35 in 100 wrong. Now switch off units at random while it learns, different ones each time. And now?",
      options: ["More wrong, about 2", "About the same", "Fewer wrong, about 1"],
      right: 2,
      then: "1.05. A much bigger network, trained the same way, gets down to 0.95.",
      from: [
        [{ drop: 0 }, 1.35],
        [{}, 1.05],
        [{ size: 5 }, 0.95],
      ],
    },
    idea: "In training, switch off units at random. No unit can count on another, so each has to be useful by itself.",
  },
  {
    slug: "densenet",
    name: "DenseNet",
    asks: "What if every layer could see all the ones before?",
    guess: {
      say: "Every layer is handed what all the layers before it made. With 121 layers it names 25.0 photos in 100 wrong. More than double that, to 264 layers. Does going deeper still pay off?",
      options: ["Yes, about 22", "No, still about 25", "It gets worse"],
      right: 0,
      then: "Yes: 22.15. The first 80 extra layers did most of it: 22.58 at 201 layers.",
      from: [
        [{}, 25.02],
        [{ layers: 264 }, 22.15],
        [{ layers: 201 }, 22.58],
      ],
    },
    idea: "Hand every layer the output of all the layers before it, not just the last one.",
  },
  {
    slug: "groupnorm",
    name: "Group Norm",
    asks: "What if only two photos fit at a time?",
    guess: {
      say: "Networks even out their numbers over the whole batch of photos they see together. With 32 at a time, this one names 23.6 in 100 wrong. Some jobs only fit 2 at a time. And then?",
      options: ["About 24", "About 28", "About 35"],
      right: 2,
      then: "34.7. Evening out within groups inside each photo stays at 24.1, whether it sees 32 at a time or 2.",
      from: [
        [{ norm: 0 }, 23.6],
        [{ norm: 0, batch: 2 }, 34.7],
        [{}, 24.1],
        [{ batch: 2 }, 24.1],
      ],
    },
    idea: "Even out the numbers within small groups inside each photo, so nothing depends on the other photos.",
  },
  {
    slug: "transformer-xl",
    name: "Transformer-XL",
    asks: "What about texts longer than it can hold?",
    guess: {
      say: "It reads a long text one stretch at a time, and starts each stretch knowing nothing. Its surprise at the next word is 29.59, where lower is better. Let it keep notes from the stretch before. And now?",
      options: ["About 29.5, no change", "About 27", "About 15"],
      right: 1,
      then: "27.02. With an older rule for telling how far apart two words are, it scores 27.94.",
      from: [
        [{ mem: 0 }, 29.59],
        [{}, 27.02],
        [{ pos: 2 }, 27.94],
      ],
    },
    idea: "Keep notes from the stretch of text before, and tell words apart by how far away they are, not by where they stand.",
  },
  {
    slug: "longformer",
    name: "Longformer",
    asks: "Does every word have to look at every other?",
    guess: {
      say: "To read long texts, each word looks only through a window around it. Small windows in the first layers and bigger ones higher up, or the other way round?",
      options: ["Growing is better", "Shrinking is better", "No difference"],
      right: 0,
      then: "Growing, by a little: 1.21 against 1.24, where lower is better. The same window everywhere scored 1.23. Gaps this small can be chance.",
      from: [
        [{}, 1.21],
        [{ win: 3 }, 1.24],
        [{ win: 2 }, 1.23],
      ],
    },
    idea: "Let each word look only through a small window around it, with small windows low down and bigger ones higher up.",
  },
  {
    slug: "clip",
    name: "CLIP",
    asks: "Can it name things nobody labelled for it?",
    guess: {
      say: "It learned only by matching photos with the words written about them. It never trained on this test. How many photos in 100 does its largest model name right?",
      options: ["About 25", "About 50", "About 76"],
      right: 2,
      then: "76.2. The smallest got 63.2, and reading the photo in smaller pieces took that to 68.6.",
      from: [
        [{ model: 4 }, 76.2],
        [{ model: 1 }, 63.2],
        [{}, 68.6],
      ],
    },
    idea: "Train one network on photos and one on words, until each photo lands closest to the words written about it.",
  },
  {
    slug: "biggan",
    name: "BigGAN",
    asks: "What happens if you scale up a forger?",
    guess: {
      say: "A forger makes pictures and a judge tries to tell them from real photos. Its pictures are 18.65 away from real ones, where lower is closer. Show the two 2,048 pictures in every training step in place of 256. And now?",
      options: ["About 18, no change", "About 12", "About 2"],
      right: 1,
      then: "12.39. Wider layers and three smaller additions bring it to 8.51.",
      from: [
        [{ batch: 256, ch: 64, extras: 0 }, 18.65],
        [{ ch: 64, extras: 0 }, 12.39],
        [{}, 8.51],
      ],
    },
    idea: "Two networks train against each other, one making pictures and one judging them. Then make everything bigger.",
  },
  {
    slug: "gcn",
    name: "GCN",
    asks: "What can you learn from who is linked to whom?",
    guess: {
      say: "It sorts research papers by topic. It reads each paper's words, and also which papers cite each other. It sorts 81.5 in 100 right. Take the links away. And now?",
      options: ["About 78", "About 55", "About 20"],
      right: 1,
      then: "55.1. On another set of papers the links mattered less: 79.0 with them, 71.4 without.",
      from: [
        [{}, 81.5],
        [{ links: 0 }, 55.1],
        [{}, 79],
        [{ links: 0 }, 71.4],
      ],
    },
    idea: "Let every point take in what its neighbours know, layer after layer.",
  },
  {
    slug: "gin",
    name: "GIN",
    asks: "Does it matter how a point hears its neighbours?",
    guess: {
      say: "Each point hears its neighbours by adding up what they say. It sorts 92.4 online discussions in 100 right, into two kinds. Switch adding up to taking the average. And now?",
      options: ["About 90", "About 70", "50, a coin toss"],
      right: 2,
      then: "50, no better than guessing. Here the points all start out the same, and the average of identical neighbours is the same again. A sum shows how many there are.",
      from: [
        [{}, 92.4],
        [{ gather: 2 }, 50],
      ],
    },
    idea: "Add up what the neighbours say, not the average, and think it over in two layers.",
  },
  {
    slug: "sentence-bert",
    name: "Sentence-BERT",
    asks: "How do you find sentences that mean the same?",
    guess: {
      say: "Two copies of BERT each boil a sentence down to one list of numbers, and a judge learns from pairs. Shown only the two lists, it agrees with people's ratings at 66 out of 100. Show the judge the gap between the lists as well?",
      options: ["About 67", "About 81", "About 99"],
      right: 1,
      then: "80.78, up from 66.04. Training with the gap pulls sentences that mean the same close together.",
      from: [
        [{ join: 1 }, 66.04],
        [{}, 80.78],
      ],
    },
    idea: "Turn every sentence into one list of numbers, so that sentences that mean the same land close together.",
  },
  {
    slug: "nerf",
    name: "NeRF",
    asks: "Can a network hold a whole 3D scene?",
    guess: {
      say: "A small network learns one scene from 100 photos, then paints it from new sides. Its pictures match the real ones at 31.0, where higher is closer. Stop telling it which way the viewer is looking. And now?",
      options: ["About 31, no change", "About 27.7", "About 10"],
      right: 1,
      then: "27.66. Shiny highlights change with where you stand. Taking away the fast waves that carry fine detail costs less: 28.77.",
      from: [
        [{}, 31.01],
        [{ view: 0 }, 27.66],
        [{ pe: 0 }, 28.77],
      ],
    },
    idea: "Ask a small network one question over and over: at this spot, seen from this side, what colour is it and how solid? Then add up the answers along each line of sight.",
  },
  {
    slug: "senet",
    name: "SENet",
    asks: "Are all patterns equally useful for every photo?",
    guess: {
      say: "After every block, a small step scores the patterns for this photo: useful ones up, the rest down. It makes the network about a tenth bigger. Without it, 23.30 photos in 100 are named wrong. With it?",
      options: ["About 23.3, no change", "About 22.3", "About 15"],
      right: 1,
      then: "22.28: one photo in 100 fewer wrong, for 28.1 million numbers to learn in place of 25.6 million.",
      from: [
        [{ se: 0 }, 23.3],
        [{}, 22.28],
        [{}, 28.1],
        [{ se: 0 }, 25.6],
      ],
    },
    idea: "After each block, sum up the whole photo and use that to turn the useful patterns up and the others down.",
  },
];
const BY = Object.fromEntries([...PATH, ...SEE, ...DRAW, ...MORE].map((s) => [s.slug, s]));
/** A path's steps: each paper, what it leaves open here, and a question of its own when the usual one does not fit this path. */
const walk = (steps: [slug: string, left: string, asks?: string][]): Step[] =>
  steps.map(([slug, left, asks]) => ({ ...BY[slug], left, ...(asks ? { asks } : {}) }));

/** The kinds of path, in the order the list shows them. */
/** Hearing, reading and translating the languages of India. */
const INDIA: Step[] = [
  {
    slug: "indicwav2vec",
    name: "IndicWav2Vec",
    asks: "Can a computer learn to hear 40 languages with almost nothing written down?",
    guess: {
      say: "Taught only from written-down Hindi speech, a model got 48 words in 100 wrong. Then it first listened to 17,000 hours nobody wrote down, and got help from a model of written Hindi. And now?",
      options: ["About 30", "About 20", "About 10"],
      right: 2,
      then: "9.5 in 100. Listening alone took it to 16. Knowing which words exist in written Hindi did the rest.",
      from: [
        [{ size: 0, help: 0 }, 48.1],
        [{}, 9.5],
        [{ help: 0 }, 16],
      ],
    },
    idea: "Let the model listen to thousands of hours nobody wrote down. After that, a few dozen written-down hours are enough.",
    left: "It turns speech into text. It does not know what the words mean.",
  },
  {
    slug: "indicbert",
    name: "IndicBERT v2",
    asks: "Can one model understand 24 languages it was never taught a task in?",
    guess: {
      say: "The model learned to judge sentence pairs from English examples only, and was tested in Indian languages. It got 73 in 100 right. Then machine-made English translations of all its reading were added to its practice. And now?",
      options: ["About 78", "About 73", "About 70"],
      right: 2,
      then: "69.7 in 100. Rough machine translations taught it their mistakes. A smaller set of good translations lifted it to 74.3.",
      from: [
        [{}, 73],
        [{ pairs: 2 }, 69.7],
        [{ pairs: 1 }, 74.3],
      ],
    },
    idea: "Train on Indian languages only, so they need not share the model with a hundred others.",
    left: "It understands text. It cannot turn one language into another.",
  },
  {
    slug: "indictrans2",
    name: "IndicTrans2",
    asks: "Can one model translate all 22 scheduled languages?",
    guess: {
      say: "The full model has 1.1 billion numbers and scores 56.7 out of 100 from English into Hindi. A copy with 211 million numbers was trained to imitate it. What did the small one score?",
      options: ["About 45", "About 51", "About 57"],
      right: 2,
      then: "56.7, the same. From Hindi into English it lost 1.6 points. A fifth of the size, for places with little computing power.",
      from: [
        [{}, 56.7],
        [{ small: 1 }, 56.7],
        [{ small: 1 }, 63.8],
        [{}, 65.4],
      ],
    },
    idea: "Gather sentence pairs at huge scale, then finish on a small set that people translated with care.",
    left: "It writes the translation. It cannot say it aloud.",
  },
  {
    slug: "indic-tts",
    name: "AI4Bharat TTS",
    asks: "Can a computer speak Hindi and Tamil clearly?",
    guess: {
      say: "A listening program checks each voice, and a lower error rate means clearer speech. The paper's chosen design scored 0.095 in Hindi. A newer design goes from text straight to sound in one model. What did that one score?",
      options: ["Clearer: about 0.05", "The same: about 0.10", "Less clear: about 0.18"],
      right: 2,
      then: "0.176. Its sound was closest to the real recording, 7.32 against 7.59, but its words were harder to make out.",
      from: [
        [{}, 0.095],
        [{ model: 3 }, 0.176],
        [{ model: 3 }, 7.32],
        [{}, 7.59],
      ],
    },
    idea: "Draw a picture of the sound first, with pitch and length worked out, then turn the picture into a wave.",
    left: "",
  },
];
export const GROUPS = [
  { id: "language", name: "Language", say: "From translating one sentence to an assistant that does what you ask." },
  { id: "seeing", name: "Seeing", say: "Naming what is in a photo, from the first deep network to transformers." },
  { id: "pictures", name: "Finding and drawing", say: "Saying where things are in a picture, and making a new one." },
  { id: "smaller", name: "Smaller and faster", say: "Getting the same work out of far less." },
  { id: "learning", name: "How networks learn", say: "What makes training work, and where the lessons come from." },
  { id: "across", name: "Across fields", say: "One idea, followed through text, photos and graphs." },
] as const;
/** Every guided way through the papers. */
export type Way = {
  slug: string;
  group: (typeof GROUPS)[number]["id"];
  title: string;
  short: string;
  lead: string;
  steps: Step[];
  /** What stands before a step's last line, when it is a bridge to the next paper and not something missing. */ bridge?: string;
  /** What the path leaves out, said plainly. */ end?: { title: string; text: string; also?: { href: string; name: string } };
};
export const PATHS: Way[] = [
  {
    slug: "chatgpt",
    group: "language",
    title: "Understand ChatGPT in six papers",
    short: "Understand ChatGPT",
    lead: "Each one solves a problem the last one left behind. Guess first, then walk inside.",
    steps: PATH,
  },
  {
    slug: "india",
    group: "language",
    title: "AI for India's languages, in four papers",
    short: "AI for India's languages",
    lead: "Hearing, reading, translating and speaking the languages a billion people speak. Guess first, then walk inside.",
    steps: INDIA,
    end: {
      title: "What this path leaves out",
      text: "All four papers have authors at AI4Bharat and IIT Madras. Voices that carry feeling, or that copy one particular speaker, are things the last paper leaves for later.",
    },
  },
  {
    slug: "seeing",
    group: "seeing",
    title: "How AI learned to see, in five papers",
    short: "How AI learned to see",
    lead: "Ten years of naming what is in a photo. Guess first, then walk inside.",
    steps: SEE,
    end: {
      title: "So which design won?",
      text: "Neither, on this test. ConvNeXt is built from windows, and it matched the transformers it was compared with. Accuracy alone does not settle the choice between them.",
    },
  },
  {
    slug: "drawing",
    group: "pictures",
    title: "How AI draws a picture, in four papers",
    short: "How AI draws",
    lead: "From outlining what is in a picture to making a new one. Guess first, then walk inside.",
    steps: DRAW,
    end: {
      title: "What these four leave out",
      text: "All of them start from noise and make some picture. Telling a model what to draw, in words, came from other papers. One of them matches photos with captions.",
      also: { href: "/play/clip", name: "Walk inside CLIP" },
    },
  },

  {
    slug: "translating",
    group: "language",
    title: "How machines learned to translate, in three papers",
    short: "How machines translate",
    lead: "From one squeezed list of numbers to every word looking at every other. Guess first, then walk inside.",
    steps: walk([
      ["seq2seq", "The whole sentence has to fit into one list of numbers, however long it is."],
      ["luong-attention", "It still reads and writes one word at a time, so training is slow."],
      ["attention-is-all-you-need", "", "What if looking is all it does?"],
    ]),
  },
  {
    slug: "practice-games",
    group: "language",
    title: "Four practice games that teach language",
    short: "Practice games for language",
    lead: "Nobody labels the text. The model plays a game with it, and each paper picks a different game.",
    steps: walk([
      ["gpt-1", "It only ever looks back at the words before. To understand a sentence, the words after matter too."],
      ["bert", "It learns only from the few words that were hidden.", "What if it could see both sides of a word?"],
      ["electra", "Spotting and filling teach it to understand a text. Writing one is another skill."],
      ["bart", ""],
    ]),
  },
  {
    slug: "gpt",
    group: "language",
    title: "From GPT-1 to an assistant, in three papers",
    short: "The GPT line",
    lead: "One simple game, guess the next word, at three stages.",
    steps: walk([
      ["gpt-1", "It still needs extra training, with examples, for every new task."],
      ["gpt-3", "It carries on your text. That is not the same as doing what you ask."],
      ["instructgpt", ""],
    ]),
  },
  {
    slug: "long-texts",
    group: "language",
    title: "Reading long texts, in three papers",
    short: "Reading long texts",
    lead: "A Transformer lets every word look at every other. That gets costly as the text grows.",
    steps: walk([
      [
        "attention-is-all-you-need",
        "It reads one stretch of text at a time, and carries nothing over to the next.",
        "Can every word look at every other?",
      ],
      ["transformer-xl", "Inside a stretch, every word still looks at every other. Twice the text means four times the looks."],
      ["longformer", ""],
    ]),
  },
  {
    slug: "meaning",
    group: "language",
    title: "How AI tells that two things mean the same, in three papers",
    short: "Meaning as numbers",
    lead: "Search rests on one trick: turn things into lists of numbers, then compare the lists.",
    steps: walk([
      [
        "bert",
        "It has to read both sentences together. Finding the closest of many sentences means reading every pair.",
        "Can a model judge a pair of sentences?",
      ],
      ["sentence-bert", "That works for sentences. A photo is not made of words."],
      ["clip", ""],
    ]),
  },

  {
    slug: "transformers-see",
    group: "seeing",
    title: "Transformers learn to see, in four papers",
    short: "Transformers learn to see",
    lead: "A design made for sentences, pointed at photos. It worked, with three catches.",
    steps: walk([
      ["vision-transformer", "It needed far more photos to learn from than the older designs."],
      ["deit", "Every piece still looks at every other, so a sharper photo costs far more work."],
      ["swin", "All of these learn from photos that people labelled."],
      ["mae", ""],
    ]),
  },
  {
    slug: "finding-things",
    group: "pictures",
    title: "Finding things in a photo, in four papers",
    short: "Finding things in a photo",
    lead: "Naming a photo is one answer. Finding every thing in it is many, each with a place.",
    steps: walk([
      ["faster-r-cnn", "A box is a rough answer. It says nothing about the object's shape."],
      ["mask-r-cnn", "It still starts from trial boxes, set by hand in size and shape."],
      ["detr", "It finds small objects far less well than large ones."],
      ["swin", "", "Can one network both name and find?"],
    ]),
  },
  {
    slug: "more-than-a-name",
    group: "pictures",
    title: "From naming a photo to rebuilding the scene, in four papers",
    short: "More than a name",
    lead: "Each paper asks a network to say more about what it sees.",
    steps: walk([
      ["resnet", "One name for the whole photo. It does not say where anything is.", "What is in this photo?"],
      ["u-net", "It answers for every dot, but it does not tell one object from the next."],
      ["mask-r-cnn", "Boxes and outlines are flat. They say nothing about the far side of a thing."],
      ["nerf", ""],
    ]),
  },
  {
    slug: "after-resnet",
    group: "seeing",
    title: "The window design after ResNet, in five papers",
    short: "After ResNet",
    lead: "ResNet made deep networks trainable. These papers kept improving the same design.",
    steps: walk([
      ["resnet", "A shortcut skips one pair of layers. What earlier layers made is only passed along."],
      ["densenet", "It treats every pattern as equally useful, whatever the photo."],
      ["senet", "Deeper, wider or sharper: nobody had a rule for which to grow."],
      ["efficientnet", "Then transformers arrived, and windows began to look old."],
      ["convnext", ""],
    ]),
  },

  {
    slug: "smaller-language-models",
    group: "smaller",
    title: "Shrinking a language model, in four papers",
    short: "Smaller language models",
    lead: "Four ways to need less: share, cut, round, or leave the big model alone.",
    steps: walk([
      ["albert", "It stores fewer numbers, but it still runs every layer."],
      ["wanda", "The weights that are left are still fractions, and fractions take room."],
      ["bitnet", "It has to be trained that way from the start. What if you only want to teach a finished model something new?"],
      ["lora", ""],
    ]),
  },
  {
    slug: "on-a-phone",
    group: "smaller",
    title: "Fitting AI on a phone, in four papers",
    short: "AI on a phone",
    lead: "The best networks were too big and too slow for a phone. Four papers on doing more with less.",
    steps: walk([
      ["deep-compression", "It takes less room, but it started as a heavy network. Could one be built light from the start?"],
      ["mobilenet", "Thin it much further and the right answers fall away fast."],
      ["mobilenetv2", "Width, depth and photo size are still set by hand, one at a time."],
      ["efficientnet", ""],
    ]),
  },
  {
    slug: "take-it-away",
    group: "smaller",
    title: "How much of a network can you take away?",
    short: "What can you take away",
    lead: "A good way to learn what a part does is to remove it and measure again.",
    steps: walk([
      ["alexnet", "Those were whole layers. What about the bridges between them?", "Which of its layers does it need?"],
      ["u-net", "Layers and bridges are big pieces. What about single weights?", "Does it need its bridges?"],
      ["deep-compression", "It trims a network that was built heavy. Can the work be designed out before training?"],
      ["mobilenet", "", "Can the heavy step be split in two?"],
    ]),
  },

  {
    slug: "training-deep",
    group: "learning",
    title: "Why deep networks train at all, in four papers",
    short: "Making deep networks train",
    lead: "A deep network is easy to draw and hard to train. Four fixes that later networks kept.",
    steps: walk([
      ["dropout", "It stops the memorising. But stack many more layers and training itself stalls."],
      ["resnet", "The shortcut carries the input around one pair of layers only."],
      ["densenet", "All of these even out their numbers over a batch of photos. That fails when the batch is small."],
      ["groupnorm", ""],
    ]),
  },
  {
    slug: "no-labels",
    group: "learning",
    title: "Learning without labels, in four papers",
    short: "Learning without labels",
    lead: "Labels are written by people, and people are slow. These four learn from raw text and raw photos.",
    steps: walk([
      ["gpt-1", "It only ever looks back at the words before."],
      ["bert", "That is text. Can a network learn to see the same way?"],
      ["mae", "It learns what photos look like, not what anything in them is called."],
      ["clip", ""],
    ]),
  },
  {
    slug: "teachers",
    group: "learning",
    title: "Networks that teach networks, in three papers",
    short: "Networks teaching networks",
    lead: "The lesson does not have to come from a person. Here it comes from a second network.",
    steps: walk([
      ["biggan", "The judge only says real or fake. Could a second network set a finer test?"],
      ["electra", "Here the helper sets the questions. It could also give the answers."],
      ["deit", ""],
    ]),
  },
  {
    slug: "small-changes",
    group: "learning",
    title: "Small changes, big effects, in five papers",
    short: "Small changes, big effects",
    lead: "Five times that a detail which looks like nothing moved the result a lot.",
    bridge: "Next:",
    steps: walk([
      ["seq2seq", "One word in a formula: add, or average.", "Does the reading order matter?"],
      ["gin", "How strictly training marks each guess.", "Add up, or average?"],
      ["ddpm", "How exactly a box is cut out.", "Strict marking, or simple?"],
      ["mask-r-cnn", "Whether the network is told where you stand.", "Cut roughly, or exactly?"],
      ["nerf", "", "Does it need to know where you stand?"],
    ]),
  },

  {
    slug: "attention",
    group: "across",
    title: "Attention spreads everywhere, in five papers",
    short: "Attention everywhere",
    lead: "It began as a helper for translation. Later papers pointed it at photos, and then at drawing.",
    steps: walk([
      [
        "luong-attention",
        "Attention is only a helper here. A word-by-word network still does the reading.",
        "Can it look back while it translates?",
      ],
      [
        "attention-is-all-you-need",
        "It was built for sentences. A photo is a grid of dots, not a row of words.",
        "What if looking is all it does?",
      ],
      ["vision-transformer", "It gives one name for the whole photo. It does not say where things are."],
      ["detr", "All of this is looking. Can the same design make a picture?"],
      ["dit", ""],
    ]),
  },
  {
    slug: "who-looks-at-whom",
    group: "across",
    title: "Who looks at whom, in five papers",
    short: "Who looks at whom",
    lead: "One question sorts many networks: which parts may share what they know?",
    steps: walk([
      ["gcn", "It takes in its neighbours one way. Is that the best way to listen?"],
      ["gin", "A point hears only from its neighbours. Far-apart points meet only after many layers."],
      [
        "attention-is-all-you-need",
        "Everyone looking at everyone gets costly as the text grows.",
        "What if everyone may look at everyone?",
      ],
      ["longformer", "That was text. A photo cut into pieces has the same problem."],
      ["swin", ""],
    ]),
  },
  {
    slug: "bigger",
    group: "across",
    title: "Is bigger always better?",
    short: "Is bigger always better?",
    lead: "Sometimes clearly yes, sometimes no, and once it depended on how you grow.",
    bridge: "Next:",
    steps: walk([
      ["vgg", "The same question for a language model.", "Do more layers keep helping?"],
      ["gpt-3", "And for two networks that train against each other.", "What does a huge language model gain?"],
      ["biggan", "What to grow first, when you can only afford so much."],
      ["efficientnet", "Growing a small add-on in place of the whole model."],
      ["lora", "", "Does a bigger add-on help?"],
    ]),
  },
];

/** Papers with an equation-and-code page: the ones on the first three paths. */
export const DEEPER_PAPERS = [...PATH, ...SEE, ...DRAW].map((s) => s.slug);
/** A path a paper is on, and its place there: the path the visitor came by when they came by one, or else the first. */
export const onPath = (slug: string, by?: string | null) => {
  for (const path of [...PATHS.filter((p) => p.slug === by), ...PATHS]) {
    const i = path.steps.findIndex((s) => s.slug === slug);
    if (i >= 0) return { path, i };
  }
};

/** Which papers a visitor has walked to the end, kept only in their own browser. The name of the key is older than the other paths. */
const KEY = "path-chatgpt";
export const walked = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string" && /^[a-z0-9-]{1,60}$/.test(s)).slice(-200) : [];
  } catch {
    return [];
  }
};
/** Papers a visitor saved for later, newest first. Kept in the same browser. */
const SAVED = "saved";
export const saved = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string" && /^[a-z0-9-]{1,60}$/.test(s)).slice(0, 200) : [];
  } catch {
    return [];
  }
};
/** Saves a paper, or takes it off the list if it is there. Says whether it is saved now. */
export const save = (slug: string) => {
  const was = saved(),
    on = !was.includes(slug);
  try {
    localStorage.setItem(SAVED, JSON.stringify(on ? [slug, ...was] : was.filter((s) => s !== slug)));
    return on;
  } catch {
    /* A browser may keep nothing. */ return !on;
  }
};
/** The best try at explaining each paper back: steps covered, and steps in all. Kept in the same browser. */
export const BACKS = "backs";
export const backs = (): Record<string, [number, number]> => {
  try {
    const v = JSON.parse(localStorage.getItem(BACKS) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v)
      ? (Object.fromEntries(
          Object.entries(v).filter(
            ([, b]) => Array.isArray(b) && b.length === 2 && b.every((n) => Number.isInteger(n) && n >= 0 && n <= 99),
          ),
        ) as Record<string, [number, number]>)
      : {};
  } catch {
    return {};
  }
};
/** How many things a visitor finished on each day, by their own clock: a paper walked for the first time, or a try at explaining one back. Nothing was dated before 26 December 2026. */
const DAYS = "days";
export const day = (at = new Date()) =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
export const days = (): Record<string, number> => {
  try {
    const v = JSON.parse(localStorage.getItem(DAYS) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v)
      ? (Object.fromEntries(
          Object.entries(v)
            .filter(([d, n]) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isInteger(n) && (n as number) > 0 && (n as number) < 1000)
            .slice(-400),
        ) as Record<string, number>)
      : {};
  } catch {
    return {};
  }
};
export const studied = () => {
  try {
    const all = days(),
      d = day();
    localStorage.setItem(DAYS, JSON.stringify({ ...all, [d]: (all[d] ?? 0) + 1 }));
  } catch {
    /* A browser may keep nothing. */
  }
};
/** A plan a visitor sets for themselves: a path, how many of its papers a week, the day it began, and the papers that were still to walk that day. Kept in the same browser. */
const PLAN = "plan";
export type Plan = { path: string; pace: number; from: string; todo: string[] };
export const plan = (): Plan | undefined => {
  try {
    const v = JSON.parse(localStorage.getItem(PLAN) ?? "null"),
      way = PATHS.find((p) => p.slug === v?.path);
    return way &&
      [1, 2, 3].includes(v.pace) &&
      /^\d{4}-\d\d-\d\d$/.test(v.from) &&
      Array.isArray(v.todo) &&
      v.todo.length > 0 &&
      v.todo.every((s: unknown) => way.steps.some((step) => step.slug === s))
      ? { path: v.path, pace: v.pace, from: v.from, todo: v.todo }
      : undefined;
  } catch {
    return undefined;
  }
};
export const setPlan = (p?: Plan) => {
  try {
    if (p) localStorage.setItem(PLAN, JSON.stringify(p));
    else localStorage.removeItem(PLAN);
  } catch {
    /* A browser may keep nothing. */
  }
};
/** The day each paper of a plan falls due: so many a week, counted from the day it began and spread evenly through the week. */
export const due = (count: number, pace: number, from: string) => {
  const [y, m, d] = from.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(y, m - 1, d + Math.ceil(((i + 1) * 7) / pace)));
};
/** A calendar file with one whole-day entry for each paper, which any calendar can open. */
export function calendar(items: { slug: string; name: string; asks: string; on: Date }[], site: string, path: string, now = new Date()) {
  const date = (at: Date) => day(at).replace(/-/g, ""),
    text = (s: string) => s.replace(/([\\,;])/g, "\\$1"),
    stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Paper Playground//Plan//EN",
    ...items.flatMap((it) => {
      const link = `${site}/play/${it.slug}?path=${path}`,
        next = new Date(it.on.getFullYear(), it.on.getMonth(), it.on.getDate() + 1);
      return [
        "BEGIN:VEVENT",
        `UID:${path}-${it.slug}-${date(it.on)}@paper-playground`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${date(it.on)}`,
        `DTEND;VALUE=DATE:${date(next)}`,
        `SUMMARY:${text(`Walk inside ${it.name}`)}`,
        `DESCRIPTION:${text(`${it.asks} ${link}`)}`,
        `URL:${link}`,
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  // ponytail: a line is broken every 60 characters, which stays under the format's 75 bytes for our mostly plain text. Count bytes if names in other scripts are ever written here.
  return lines.map((l) => l.replace(/(.{60})(?=.)/g, "$1\r\n ")).join("\r\n") + "\r\n";
}
/** When each paper was last explained back, and how many times. It comes up again after a wait that grows each time. */
const AGAIN = "again",
  WAITS = [1, 3, 7, 14, 30];
export const agains = (): Record<string, [string, number]> => {
  try {
    const v = JSON.parse(localStorage.getItem(AGAIN) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v)
      ? (Object.fromEntries(
          Object.entries(v)
            .filter(
              ([s, b]) =>
                /^[a-z0-9-]{1,60}$/.test(s) &&
                Array.isArray(b) &&
                b.length === 2 &&
                /^\d{4}-\d\d-\d\d$/.test(b[0]) &&
                Number.isInteger(b[1]) &&
                b[1] > 0 &&
                b[1] < 1000,
            )
            .slice(-200),
        ) as Record<string, [string, number]>)
      : {};
  } catch {
    return {};
  }
};
/** Notes that a paper was explained back today. A second try on the same day does not lengthen the wait. */
export const said = (slug: string) => {
  try {
    const all = agains(),
      was = all[slug];
    if (was?.[0] !== day()) localStorage.setItem(AGAIN, JSON.stringify({ ...all, [slug]: [day(), (was?.[1] ?? 0) + 1] }));
  } catch {
    /* A browser may keep nothing. */
  }
};
/** The day a paper comes up again. */
export const again = ([last, times]: [string, number]) => {
  const [y, m, d] = last.split("-").map(Number);
  return new Date(y, m - 1, d + WAITS[Math.min(times, WAITS.length) - 1]);
};
/** Wipes all six lists, and hands back a way to put them back. */
export const forget = () => {
  try {
    const was = [KEY, SAVED, BACKS, DAYS, PLAN, AGAIN].map((k) => [k, localStorage.getItem(k)] as const);
    for (const [k] of was) localStorage.removeItem(k);
    return () => {
      try {
        for (const [k, v] of was) if (v) localStorage.setItem(k, v);
      } catch {
        /* A browser may keep nothing. */
      }
    };
  } catch {
    return () => {};
  }
};
export const mark = (slug: string) => {
  try {
    const was = walked();
    if (was.includes(slug)) return;
    localStorage.setItem(KEY, JSON.stringify([...was, slug]));
    studied();
  } catch {
    /* A browser may keep nothing. */
  }
};
