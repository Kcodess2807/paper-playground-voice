import type { ReactNode } from "react";
import type { Kind } from "./read-paper";

/** What a researcher would want to know about each paper. Every number and author's claim carries the place it comes from. */
type Fact = [name: string, value: string, at: string];
type Claim = [text: string, at: string];
type Link = { url?: string; title: string; by: string; why: string };
export type Study = {
  slug: string;
  /** The live model on the playground page that goes with it. */ kind?: Kind;
  /** The page's own name, in plain words. */ plain: string;
  title: string;
  authors: string;
  year: number;
  url: string;
  cite?: string;
  walk?: string;
  claim: string;
  stuck: string[];
  idea: string[];
  equation: ReactNode;
  equationAt: string;
  reads: string;
  symbols: [symbol: string, text: string][];
  made: Fact[];
  found: Claim[];
  limits: Claim[];
  careful: Claim[];
  before: Link[];
  after: Link[];
  route: [where: string, why: string][];
  ask: [question: string, answer: string][];
};
const arxiv = (id: string, title: string, by: string, why: string): Link => ({ url: `https://arxiv.org/abs/${id}`, title, by, why });

const sub = (a: ReactNode, b: ReactNode) => (
    <msub>
      {a}
      {b}
    </msub>
  ),
  i = (s: string) => <mi>{s}</mi>,
  o = (s: string) => <mo>{s}</mo>,
  t = (s: string) => <mtext>{s}</mtext>;
const wave = (s: string) => (
  <mover accent="true">
    <mi>{s}</mi>
    <mo>~</mo>
  </mover>
);
const level = (name: string, l: ReactNode) => (
  <msup>
    <mi>{name}</mi>
    <mrow>
      <mo stretchy="false">(</mo>
      {l}
      <mo stretchy="false">)</mo>
    </mrow>
  </msup>
);
const scale = (
  <msup>
    {wave("D")}
    <mrow>
      <mo>−</mo>
      <mfrac>
        <mn>1</mn>
        <mn>2</mn>
      </mfrac>
    </mrow>
  </msup>
);

export const STUDIES: Study[] = [
  {
    slug: "deep-residual-learning",
    plain: "How AI got deep",
    kind: "convolutional",
    title: "Deep Residual Learning for Image Recognition",
    authors: "Kaiming He and 3 others",
    year: 2015,
    url: "https://arxiv.org/abs/1512.03385",
    cite: "1512.03385",
    walk: "/inside/residual-network",
    claim:
      "Networks with over 100 layers become trainable when each block only has to learn a change to its input, not a whole new version of it.",
    stuck: [
      "Deeper networks had been winning, so the obvious next step was to add layers. Past a point, accuracy got worse. And the network wasn't memorising: it also did worse on the very images it practised on.",
      "That shouldn't happen. A deeper network could always copy the shallower one and let the extra layers pass things through untouched. So a good answer exists, and training fails to find it.",
    ],
    idea: [
      "Add a shortcut that carries a block's input around its layers and adds it to their output. The layers no longer have to rebuild the picture. They only learn what to change.",
      "If nothing needs changing, the block can push its weights towards zero. The authors suggest this is easier than learning to copy. Most shortcuts have no weights and cost almost nothing.",
    ],
    equation: (
      <>
        {i("y")}
        {o("=")}
        {i("ℱ")}
        {o("(")}
        {i("x")}
        {o(",")}
        {o("{")}
        {sub(i("W"), i("i"))}
        {o("}")}
        {o(")")}
        {o("+")}
        {i("x")}
      </>
    ),
    equationAt: "Equation 1, Section 3.2",
    reads: "What leaves a block is what arrived, plus a learned change.",
    symbols: [
      ["x", "is what arrives at the block."],
      ["ℱ", "is the work of its two or three layers: the change, or residual."],
      ["{Wᵢ}", "are the weights in those layers."],
      ["+ x", "is the shortcut."],
      ["y", "is what leaves, and becomes the next block's x."],
    ],
    made: [
      ["Data", "ImageNet: 1.28 million training images in 1,000 classes", "Section 4.1"],
      ["Depth", "18 to 152 layers", "Table 1"],
      ["Work per image", "3.6 billion multiply-adds for 34 layers, 11.3 billion for 152", "Table 1"],
      ["Training", "Up to 600,000 rounds of 256 images", "Section 3.4"],
      ["Learning rate", "0.1, divided by 10 each time progress stalls", "Section 3.4"],
      ["Dropout", "None", "Section 3.4"],
    ],
    found: [
      [
        "At 18 layers the shortcut hardly matters. At 34 it turns a loss from extra depth into a gain. That comparison is the heart of the paper.",
        "Table 2",
      ],
      ["The 152-layer network still does less work than the older VGG networks.", "Section 4.1"],
    ],
    limits: [
      [
        "Why plain deep networks train badly is left open. One suspect is the learning signal fading on its way back through the layers (vanishing gradients). They checked that it stays healthy, and leave the question for later.",
        "Section 4.1",
      ],
      [
        "Depth still has a limit. With 1,202 layers, error on small photos was 7.93%, against 6.43% with 110. They suspect the network was too large for the data.",
        "Section 4.2",
      ],
    ],
    careful: [
      [
        "The famous 3.57% is not one network. It is six voting together, and it counts an answer as right if it is among five guesses. The best single network got 4.49%, on a different set of photos.",
        "Tables 4 and 5",
      ],
      [
        "Don't compare across tables. The 152-layer network scores 21.43% in one and 19.38% in another, because the photos were cropped and resized differently for the test.",
        "Tables 3 and 4",
      ],
      ["Shortcuts are often said to fix vanishing gradients. This paper does not say that.", "Section 4.1"],
    ],
    before: [
      arxiv(
        "1409.1556",
        "Very Deep Convolutional Networks for Large-Scale Image Recognition",
        "Simonyan and Zisserman, 2014",
        "Showed that 16 to 19 layers beat fewer.",
      ),
      arxiv(
        "1505.00387",
        "Highway Networks",
        "Srivastava and 2 others, 2015",
        "Shortcuts with gates that must be learned. Here they are always open.",
      ),
      arxiv(
        "1502.03167",
        "Batch Normalization",
        "Ioffe and Szegedy, 2015",
        "Keeps signals at a steady size between layers. Used after every convolution here.",
      ),
    ],
    after: [
      arxiv(
        "1603.05027",
        "Identity Mappings in Deep Residual Networks",
        "He and 3 others, 2016",
        "The same team works out why a clean shortcut matters.",
      ),
      arxiv(
        "1608.06993",
        "Densely Connected Convolutional Networks",
        "Huang and 3 others, 2016",
        "Connects every layer to every later one in the same block.",
      ),
      arxiv(
        "1706.03762",
        "Attention Is All You Need",
        "Vaswani and 7 others, 2017",
        "Puts the same shortcut around every part of a Transformer.",
      ),
      arxiv(
        "2201.03545",
        "A ConvNet for the 2020s",
        "Liu and 5 others, 2022",
        "Asks how good a convolutional network can be after Transformers.",
      ),
    ],
    route: [
      ["Figure 1 and Section 1", "The puzzle: more layers, worse results."],
      ["Section 3.1 and Figure 2", "The idea, in one diagram."],
      ["Table 2 and Figure 4", "The key comparison. Look at 34 layers, with and without."],
      ["Section 4.1, on optimisation", "What the authors rule out."],
      ["Table 6", "Where depth stops helping."],
    ],
    ask: [
      [
        "How do we know the deeper plain network wasn't just memorising?",
        "A network that memorises does well on its practice images and badly on new ones. This one did worse on both.",
      ],
      [
        "Why add the input instead of learning to copy it?",
        "The authors' guess is that copying exactly through several layers is hard to learn, while adding almost nothing is easy: push the weights towards zero. The block then only learns small changes.",
      ],
    ],
  },
  {
    slug: "attention-is-all-you-need",
    plain: "How AI reads a sentence",
    kind: "transformer",
    title: "Attention Is All You Need",
    authors: "Ashish Vaswani and 7 others",
    year: 2017,
    url: "https://arxiv.org/abs/1706.03762",
    cite: "1706.03762",
    walk: "/inside/transformer",
    claim:
      "A translator doesn't have to read word by word. Let words look straight at each other, all at once, and it trains faster and translates better.",
    stuck: [
      "The best translators read a sentence one word at a time. Each step waits for the one before, so a chip that can do thousands of things at once can't speed up a single sentence much.",
      "Distance hurt too. Inside each half of the translator, news from the first word had to pass through every word in between to reach the last. Convolutional models ran in parallel, but the further apart two words were, the more steps it took to connect them.",
    ],
    idea: [
      "Use attention for everything. Each word sends out a question (its query), a label it can be found by (its key) and what it has to say (its value). Words whose keys match a query get heard.",
      "Eight of these run side by side in each layer, each free to look for something different.",
      "Attention alone can't tell first from last, so a pattern of waves is added to each word to mark its place.",
    ],
    equation: (
      <>
        {t("Attention")}
        {o("(")}
        {i("Q")}
        {o(",")}
        {i("K")}
        {o(",")}
        {i("V")}
        {o(")")}
        {o("=")}
        {t("softmax")}
        {o("(")}
        <mfrac>
          <mrow>
            {i("Q")}
            <msup>
              {i("K")}
              {i("T")}
            </msup>
          </mrow>
          <msqrt>{sub(i("d"), i("k"))}</msqrt>
        </mfrac>
        {o(")")}
        {i("V")}
      </>
    ),
    equationAt: "Equation 1, Section 3.2.1",
    reads: "Compare every question with every label, turn the matches into shares, and collect that much of each answer.",
    symbols: [
      ["Q", "holds the queries: what each word is looking for."],
      ["K", "holds the keys: what each word can be found by."],
      ["V", "holds the values: what each word passes on."],
      ["QKᵀ", "scores every query against every key."],
      ["√dₖ", "shrinks the scores. Long lists of numbers give large scores, and those make softmax listen to one word only."],
      ["softmax", "turns scores into shares that add up to 1."],
    ],
    made: [
      ["Data", "About 4.5 million English and German sentence pairs", "Section 5.1"],
      ["Network", "6 layers to read and 6 to write, 512 numbers per word, 8 heads", "Section 3"],
      ["Size", "65 million weights", "Table 3, base"],
      ["Hardware", "One machine with 8 NVIDIA P100 chips", "Section 5.2"],
      ["Time", "12 hours for the base model, 3.5 days for the big one", "Section 5.2"],
      ["Learning rate", "Rises for 4,000 steps, then slowly falls", "Section 5.3"],
    ],
    found: [
      [
        "BLEU counts how many short runs of words match a human translation. In German, the base model beat every earlier one, including groups of models working together. In French, only the big model did well.",
        "Table 2",
      ],
      ["It also handled a different job, working out sentence structure, with little adjustment.", "Section 6.3"],
    ],
    limits: [
      [
        "The work in each layer grows with the square of the sentence length. For very long texts they suggest looking only at nearby words.",
        "Section 4 and Table 1",
      ],
      ["Writing the translation is still one word at a time. Changing that is listed as a goal.", "Section 7"],
      ["Only text was tested. Images, sound and video are left for later.", "Section 7"],
    ],
    careful: [
      ["The French score is 41.8 in the abstract and Table 2, but 41.0 in the text of Section 6.1.", "Section 6.1"],
      [
        "Training costs are estimates: time, times number of chips, times an assumed speed for each kind of chip. They compare papers that used different hardware.",
        "Section 6.1, footnote 5",
      ],
      [
        "The paper says many heads seem tied to grammar or meaning. But it shows only a few examples, all from one layer.",
        "Section 4 and appendix",
      ],
    ],
    before: [
      arxiv(
        "1409.0473",
        "Neural Machine Translation by Jointly Learning to Align and Translate",
        "Bahdanau and 2 others, 2014",
        "Attention as a helper: a word-by-word translator may look back at the source.",
      ),
      arxiv(
        "1409.3215",
        "Sequence to Sequence Learning with Neural Networks",
        "Sutskever and 2 others, 2014",
        "The read-then-write design, built from LSTMs.",
      ),
      arxiv(
        "1705.03122",
        "Convolutional Sequence to Sequence Learning",
        "Gehring and 4 others, 2017",
        "Also gave up reading word by word, but used convolutions.",
      ),
    ],
    after: [
      arxiv(
        "1810.04805",
        "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
        "Devlin and 3 others, 2018",
        "Keeps the reading half, and trains it by reading in both directions.",
      ),
      arxiv(
        "2005.14165",
        "Language Models are Few-Shot Learners",
        "Brown and 30 others, 2020",
        "GPT-3. A very large one that can do new tasks from a few examples.",
      ),
      arxiv(
        "2010.11929",
        "An Image is Worth 16x16 Words",
        "Dosovitskiy and 11 others, 2020",
        "Cuts a photo into squares and reads them like words.",
      ),
    ],
    route: [
      ["Abstract and Figure 1", "The claim and the machine."],
      ["Section 3.2", "Attention, with Equation 1. Take your time here."],
      ["Table 1 and Section 4", "Why it beats reading word by word."],
      ["Table 3", "What happens when each part is changed. The most useful table in the paper."],
      ["Section 3.5", "How it knows word order."],
    ],
    ask: [
      [
        "Isn't comparing every pair of words a lot of work?",
        "Less than you would think. While a sentence has fewer words than the 512 numbers describing each word, it is less work than a recurrent layer. It can also all be done at once, where a recurrent layer must go in order. Only very long texts become a problem.",
      ],
      [
        "What breaks if you remove the position pattern?",
        "To the reading half, “dog bites man” and “man bites dog” become the same bag of words. Turn off “Knows the order” in the playground and it can no longer write a word backwards.",
      ],
    ],
  },
  {
    slug: "graph-networks",
    plain: "How AI understands a molecule",
    kind: "graph",
    title: "A Gentle Introduction to Graph Neural Networks",
    authors: "Benjamin Sanchez-Lengeling and 3 others",
    year: 2021,
    url: "https://distill.pub/2021/gnn-intro/",
    walk: "/inside/graph",
    claim:
      "Many things are made of parts and links. Let the parts pass messages along the links, and a network can learn from the shape itself.",
    stuck: [
      "Photos come as a neat grid and sentences come as a line. A molecule, a road map or a group of friends is neither. The parts have no fixed order, and some have many links while others have one.",
      "You could ignore who is joined to whom and just pool the parts. That is the first setting in the experiment above. It scores about 0.63, where 0.5 is guessing.",
    ],
    idea: [
      "Give every atom a short list of numbers that describes it. In each layer, every atom collects the lists of the atoms it is joined to, adds them up, and uses the total to update its own. This is called message passing.",
      "Bonds can keep a list too, and so can the molecule as a whole. That last one is a shortcut: news can cross the whole molecule in two rounds, however big it is.",
      "Every atom uses the same learned rule, so one network works for molecules of any size.",
    ],
    equation: (
      <>
        {level(
          "H",
          <>
            <mi>l</mi>
            <mo>+</mo>
            <mn>1</mn>
          </>,
        )}
        {o("=")}
        {i("σ")}
        {o("(")}
        {scale}
        {wave("A")}
        {scale}
        {level("H", i("l"))}
        {level("W", i("l"))}
        {o(")")}
      </>
    ),
    equationAt: "Equation 2 of Kipf and Welling, 2016, the best-known version. The article itself explains the idea in pictures and code.",
    reads: "Everyone's new information is a weighted sum of their neighbourhood, passed through shared weights.",
    symbols: [
      ["H⁽ˡ⁾", "is what every atom knows before the layer."],
      ["Ã", "is the table of who is linked to whom, with everyone also linked to themselves."],
      ["D̃", "counts each one's links. Dividing by it stops well-linked ones from shouting."],
      ["W⁽ˡ⁾", "are the learned weights, shared by all."],
      ["σ", "keeps positive numbers and drops the rest."],
    ],
    made: [
      ["Data", "Molecules labelled with smells: the Leffingwell odour data set", "GNN playground"],
      ["Question", "Does it smell pungent? A professional perfumer decided", "GNN playground"],
      ["What it is told", "The kind of each atom (carbon, nitrogen, oxygen, fluorine) and the kind of each bond", "GNN playground"],
      ["Update rule", "One small layer, with ReLU and layer normalisation", "GNN playground"],
      ["Designs trained", "864, from 448 to 115,191 weights", "Data file, counted by us"],
      ["Score", "AUC: how often it ranks a pungent molecule above one that isn't", "Data file"],
    ],
    found: [
      ["The more kinds of parts that talk to each other, the better the average design.", "Some empirical GNN design lessons"],
      ["The best single design has two layers, not three or four.", "Some empirical GNN design lessons"],
      ["Small ones do well. A network with about 3,000 weights can already score high.", "Some empirical GNN design lessons"],
    ],
    limits: [
      [
        "These lessons depend on the data and on how each graph was built. Another task can give other answers.",
        "Some empirical GNN design lessons",
      ],
      ["More layers reach further, but after many rounds the parts can start to look alike.", "Some empirical GNN design lessons"],
      [
        "Longer patterns, such as a path of several atoms in a row, are hard to express with neighbour messages.",
        "Some empirical GNN design lessons",
      ],
    ],
    careful: [
      [
        "The data file has 3,000 lines but only 864 designs. Each is listed under three ways of combining, and 749 have exactly the same score under all three. The 44 trained networks we could open all take an average, whatever their label says. So the file can't show which way is best.",
        "Data file and released networks, checked by us",
      ],
      ["The highest of 864 scores is partly luck. Look at where the pile sits, not at its best member.", "Our reading"],
      ["It is one question about one set of molecules, with no error bars.", "Our reading"],
    ],
    before: [
      arxiv(
        "1609.02907",
        "Semi-Supervised Classification with Graph Convolutional Networks",
        "Kipf and Welling, 2016",
        "Cut the maths down to one simple rule: add up your neighbours, scaled by how many links each has. The equation above is theirs.",
      ),
      arxiv(
        "1704.01212",
        "Neural Message Passing for Quantum Chemistry",
        "Gilmer and 4 others, 2017",
        "Put many earlier designs under one name, message passing, and used it on molecules.",
      ),
      arxiv(
        "1806.01261",
        "Relational inductive biases, deep learning, and graph networks",
        "Battaglia and 26 others, 2018",
        "Lets parts, links and the whole all keep and update information, as in the experiment above.",
      ),
    ],
    after: [
      arxiv(
        "2212.12794",
        "GraphCast: Learning skillful medium-range global weather forecasting",
        "Lam and 17 others, 2022",
        "The parts are places on the globe. It forecasts the weather by passing messages between them.",
      ),
    ],
    route: [
      ["The opening pictures", "How photos, sentences and molecules all become graphs."],
      ["Passing messages between parts of the graph", "The main idea, drawn step by step."],
      ["GNN playground", "Edit a molecule and watch the prediction. It runs in your browser."],
      ["Some empirical GNN design lessons", "The charts behind the experiment on this page."],
    ],
    ask: [
      [
        "Why does ignoring the bonds score so low?",
        "Two molecules can have the same atoms joined in different ways, and smell different. If you only pool the parts, they can look the same.",
      ],
      [
        "Why does the whole-molecule summary help so much?",
        "The question is about the whole molecule. The summary also lets far-apart atoms hear from each other in two rounds.",
      ],
    ],
  },
  {
    slug: "react",
    plain: "How AI looks things up",
    kind: "agent",
    title: "ReAct: Synergizing Reasoning and Acting in Language Models",
    authors: "Shunyu Yao and 6 others",
    year: 2022,
    url: "https://arxiv.org/abs/2210.03629",
    cite: "2210.03629",
    claim:
      "Let a language model write a thought before it acts, and read what happened before it thinks again. It acts far better than without the thoughts.",
    stuck: [
      "Language models had learned two separate habits. Some reasoned step by step, but only in their own heads: with nothing to check against, they made up facts and built on them.",
      "Others took actions, such as searching or clicking, but without saying why. They lost track of the goal and couldn't recover when something failed.",
    ],
    idea: [
      "Mix the two. The model writes a thought, takes an action, reads the result, then writes the next thought. Thoughts plan and correct. Actions bring back facts.",
      "Nothing is trained for the main results. The model is shown a few worked examples of the pattern and continues in the same way.",
    ],
    equation: (
      <>
        <mover accent="true">
          <mi>𝒜</mi>
          <mo>^</mo>
        </mover>
        {o("=")}
        {i("𝒜")}
        {o("∪")}
        {i("ℒ")}
      </>
    ),
    equationAt: "Section 2",
    reads: "What the agent may do is everything it could do before, plus say something to itself.",
    symbols: [
      ["𝒜", "is the list of real actions, such as search or click. They change what the agent sees."],
      ["ℒ", "is all of language: any thought it can write. A thought changes nothing outside, but stays in view for the next step."],
      ["𝒜̂", "is the two together."],
    ],
    made: [
      ["Model", "PaLM with 540 billion weights, used as it is", "Section 2"],
      ["Examples shown", "6 for questions, 3 for fact checks, 1 or 2 for games and shopping", "Section 3.2 and abstract"],
      ["Tools for questions", "Three: search Wikipedia, look up a word on the page, finish", "Section 3.1"],
      ["Training test", "3,000 examples for two smaller models, 8 and 62 billion weights", "Section 3.2"],
    ],
    found: [
      [
        "For acting, thoughts help a lot. For answering questions, ReAct alone was slightly worse than reasoning alone. For checking facts, it was better. The best result used both.",
        "Tables 1 and 3",
      ],
      ["They read 200 attempts by hand. Among failures, made-up facts caused 56% for reasoning alone and none for ReAct.", "Table 2"],
    ],
    limits: [
      [
        "It can get stuck repeating the same thought and action. Reasoning mistakes, including these, were 47% of its failures.",
        "Section 3.3, Table 2",
      ],
      ["A search that finds nothing useful throws it off. That was 23% of failures.", "Table 2"],
      ["Hard tasks can need more examples than fit in the model's input.", "Section 6"],
      ["People still do much better. In online shopping, experts succeeded 59.6% of the time and ReAct 40.0%.", "Table 4"],
    ],
    careful: [
      [
        "The 71% often quoted for the household game is the best of six prompts. The average is 57%, which is still above the best run without thoughts.",
        "Table 3",
      ],
      ["On HotpotQA, systems trained for the task reached 67.5%, about twice the best score here.", "Table 1"],
      [
        "A written thought is not proof of how the model decided. The paper values thoughts because people can read and correct them.",
        "Our reading",
      ],
    ],
    before: [
      arxiv(
        "2201.11903",
        "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models",
        "Wei and 8 others, 2022",
        "The reasoning half: show worked steps and the model writes its own.",
      ),
      arxiv(
        "2112.09332",
        "WebGPT: Browser-assisted question-answering with human feedback",
        "Nakano and 17 others, 2021",
        "The acting half: a model that uses a browser, trained with human feedback.",
      ),
      arxiv(
        "2204.01691",
        "Do As I Can, Not As I Say: Grounding Language in Robotic Affordances",
        "Ahn and 44 others, 2022",
        "A language model picks actions for a robot.",
      ),
    ],
    after: [
      arxiv(
        "2303.11366",
        "Reflexion: Language Agents with Verbal Reinforcement Learning",
        "Shinn and 5 others, 2023",
        "The agent writes down what went wrong, and tries again.",
      ),
      arxiv(
        "2302.04761",
        "Toolformer: Language Models Can Teach Themselves to Use Tools",
        "Schick and 7 others, 2023",
        "Learns when to call a tool, from its own practice.",
      ),
      arxiv(
        "2305.16291",
        "Voyager: An Open-Ended Embodied Agent with Large Language Models",
        "Wang and 7 others, 2023",
        "Explores Minecraft and keeps a library of skills.",
      ),
    ],
    route: [
      ["Figure 1", "Four ways to answer the same question, side by side."],
      ["Section 2", "The idea in one page."],
      ["Table 2", "How each method fails. Read it before Table 1."],
      ["Tables 3 and 4", "Check “best of” against “average”."],
      ["Appendix C", "The actual prompts. Copy one and try it."],
    ],
    ask: [
      [
        "If a thought changes nothing in the world, how can it help?",
        "It stays in the text the model reads next. Writing “I still need the key” makes the next action more likely to be about the key.",
      ],
      [
        "Why was ReAct slightly worse than reasoning alone on questions?",
        "It depends on its searches. A poor result derails it, and the fixed pattern leaves less room to reason freely. Switching method when one gets stuck scored best.",
      ],
    ],
  },
  {
    slug: "proximal-policy-optimization",
    plain: "How AI learns by trying",
    title: "Proximal Policy Optimization Algorithms",
    authors: "John Schulman and 4 others",
    year: 2017,
    url: "https://arxiv.org/abs/1707.06347",
    cite: "1707.06347",
    claim:
      "Learn from what you just tried, but stop rewarding big changes. This made a steady way of learning by trial and error much simpler to build.",
    stuck: [
      "In trial and error, a player makes its own practice material. If one lesson goes wrong, the player gets worse, collects worse experience, and learns even worse lessons from it.",
      "So the simple method used each batch of experience once and threw it away. A safer method, TRPO, kept every change small, but it was complicated and didn't fit some kinds of network.",
    ],
    idea: [
      "After a round of play, look at each action and ask: did it turn out better than expected? If so, make it more likely. If not, less likely.",
      "Then add a limit. Once an action has become about 20% more likely than it was, this batch gives no more credit for pushing it further. Now the same batch can safely be used several times.",
      "The limit is one line in the formula, so ordinary training code needs only a few changed lines.",
    ],
    equation: (
      <>
        {sub(i("L"), t("clip"))}
        {o("=")}
        {t("average of\u00a0")}
        {t("min")}
        {o("(")}
        {i("r")}
        {i("A")}
        {o(",")}
        {t("\u00a0clip")}
        {o("(")}
        {i("r")}
        {o(",")}
        <mn>1</mn>
        {o("−")}
        {i("ε")}
        {o(",")}
        <mn>1</mn>
        {o("+")}
        {i("ε")}
        {o(")")}
        {i("A")}
        {o(")")}
      </>
    ),
    equationAt: "Equation 7, Section 3, with the indexes left out",
    reads: "Take the plain gain or the limited gain, whichever is smaller, and average over every action tried.",
    symbols: [
      ["r", "is how much likelier the action is now than when it was tried. It starts at 1."],
      ["A", "is the advantage: how much better the action went than expected."],
      ["ε", "is the limit. The paper found 0.2 best."],
      ["clip", "cuts r off at the limit."],
      ["min", "takes the smaller gain. A mistake that went too far can still be corrected."],
    ],
    made: [
      ["Robot tasks", "7 simulated ones, 1 million steps each, 3 runs", "Section 6.1"],
      ["Practice per round", "2,048 steps, used 10 times", "Table 3"],
      ["Network for robots", "Two hidden layers of 64 units", "Section 6.1"],
      ["Atari", "49 games, 8 copies playing side by side", "Section 6.4, Table 5"],
      ["Limit", "0.2 for robots. For Atari, 0.1, shrinking to 0", "Section 6.2, Table 5"],
      ["Machine and time", "Not given", ""],
    ],
    found: [
      [
        "A limit of 0.2 scored 0.82, the best of all eleven versions. With no limit, the average was −0.39, below moving at random.",
        "Table 1",
      ],
      ["On 49 Atari games it learned fastest in 30. But over the last 100 games an older method, ACER, ended higher in 28.", "Table 2"],
    ],
    limits: [
      [
        "The limit doesn't hold the player still. It only stops rewarding further change, so an action can still move past it.",
        "Section 3",
      ],
      ["They also tried charging for change in place of the limit. It worked less well.", "Section 4 and Table 1"],
    ],
    careful: [
      ["The very low score with no limit comes mostly from one robot, HalfCheetah.", "Section 6.1"],
      [
        "The authors' program does things the paper doesn't mention, such as rescaling what the robot sees. A later study found that such extras often matter as much as the limit, or more.",
        "Engstrom and others, 2020",
      ],
      [
        "Our small agent plays an easy game. The order of its four limits matches the paper's, but it is a toy, not evidence.",
        "Our own 48 runs",
      ],
    ],
    before: [
      arxiv(
        "1502.05477",
        "Trust Region Policy Optimization",
        "Schulman and 4 others, 2015",
        "TRPO, the safe but complicated method that this one simplifies.",
      ),
      arxiv(
        "1506.02438",
        "High-Dimensional Continuous Control Using Generalized Advantage Estimation",
        "Schulman and 4 others, 2015",
        "How to judge whether an action went better than expected.",
      ),
      arxiv(
        "1602.01783",
        "Asynchronous Methods for Deep Reinforcement Learning",
        "Mnih and 7 others, 2016",
        "Many players practising side by side.",
      ),
    ],
    after: [
      arxiv(
        "1912.06680",
        "Dota 2 with Large Scale Deep Reinforcement Learning",
        "OpenAI and others, 2019",
        "The same method at enormous scale. It beat the world champions at Dota 2.",
      ),
      arxiv(
        "2203.02155",
        "Training language models to follow instructions with human feedback",
        "Ouyang and 19 others, 2022",
        "InstructGPT. The game is writing an answer, and people's preferences give the score.",
      ),
      arxiv(
        "2005.12729",
        "Implementation Matters in Deep Policy Gradients",
        "Engstrom and 6 others, 2020",
        "Tries every mix of four of the unmentioned extras, on and off.",
      ),
      arxiv("2402.03300", "DeepSeekMath", "Shao and 10 others, 2024", "Introduces GRPO, a relative that drops one of the two networks."),
    ],
    route: [
      ["Section 1", "What was wrong with the older methods, in one page."],
      ["Section 3 and Figure 1", "The limit, with two small drawings. Work out one example by hand."],
      ["Table 1", "The main test: with a limit, with a penalty, and with neither."],
      ["Section 5", "The whole loop in six lines."],
      ["Table 3", "The settings, if you want to run it."],
    ],
    ask: [
      [
        "A good action is now 1.3 times as likely, and the limit is 0.2. How much credit does it get?",
        "1.2 times its advantage. Going further earns nothing more, so the push stops.",
      ],
      [
        "Why not just take smaller steps?",
        "Small steps are safe but waste experience. The limit makes it safer to use the same batch ten times, because an action that has moved enough earns nothing more.",
      ],
    ],
  },
];
