import { Foot } from "../components/Bar";
import Story from "../components/Story";
import { LABELS } from "../lib/site";

/** What this site looked like on the way, photographed from its own earlier versions. */
const PAST = [
  ["dots", "First, drawings made of dots", "They looked good, and it was hard to tell what they showed."],
  ["inside", "Then we went inside", "A cat walks into the network and you follow it. That idea stayed. The dark rooms did not."],
  [
    "globe",
    "Then a map of papers",
    "It began with 71 papers, linked where one builds on another. That first globe was hard to read, so we drew it again. It holds 758 now.",
  ],
  ["real", "Now, a real one to break", "Type a sentence, switch parts off, and watch the translation change. It runs on your own device."],
];
const SHARED = [
  ["The arXiv community", "Papers, free for anyone to read. Almost every paper here comes from there.", "https://arxiv.org"],
  [
    "PyTorch",
    "The trained networks inside AlexNet, VGG, ResNet, DenseNet, MobileNetV2, EfficientNet, Swin and ConvNeXt.",
    "https://pytorch.org",
  ],
  [
    "timm",
    "The trained MobileNet and Vision Transformer, by Ross Wightman and many others.",
    "https://github.com/huggingface/pytorch-image-models",
  ],
  ["scikit-image", "The photo of Chelsea the cat, by Stefan van der Walt (CC0).", "https://scikit-image.org"],
  ["OpenAI's CLIP", "The released model that matches the photo of the cat with the right caption.", "https://github.com/openai/CLIP"],
  ["Meta's MAE", "The released model that paints back the hidden parts of the photo.", "https://github.com/facebookresearch/mae"],
  [
    "Google's BERT",
    "The released model whose attention you see while it fills a gap.",
    "https://huggingface.co/google-bert/bert-base-uncased",
  ],
  [
    "Helsinki-NLP",
    "The open translator you can break, and the attention pictures in the Transformer.",
    "https://huggingface.co/Helsinki-NLP/opus-mt-en-de",
  ],
  ["Google, on Hugging Face", "The diffusion authors' own model, which draws the new cats.", "https://huggingface.co/google/ddpm-cat-256"],
  [
    "Network scientists",
    "Wayne Zachary's 1977 karate club and the Cora papers, which teach our small graph network.",
    "https://en.wikipedia.org/wiki/Zachary%27s_karate_club",
  ],
];

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Story>
        <section className="story" id="story" aria-labelledby="story-title">
          <div className="lab-head">
            <div>
              <p className="label">Our story</p>
              <h2 id="story-title">We wanted papers you can touch</h2>
            </div>
            <p>
              You open a paper out of curiosity and meet pages of dense text and symbols. So we are building what we wanted instead: one you
              can walk into, take apart and play with. It took a few tries.
            </p>
          </div>
          <ol className="past" tabIndex={0} aria-label="Earlier versions">
            {PAST.map(([id, title, text]) => (
              <li key={id}>
                <img src={`/story/${id}.webp`} alt="" width={960} height={600} loading="lazy" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <p className="open">
            <b>What is still missing.</b>{" "}
            <span>
              Nobody outside has checked our explanations yet. The numbers come from the papers, and our own runs are labelled. Until
              someone checks the wording, every paper says so.
            </span>
          </p>
          <div className="thanks">
            <div>
              <h3>Built on what others share</h3>
              <p>None of them, nor the authors of these papers, are affiliated with us. This site is an early preview.</p>
            </div>
            <ul>
              {SHARED.map(([who, what, url]) => (
                <li key={who}>
                  <a href={url}>{who}</a>
                  <p>{what}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <details className="fold">
          <summary>
            <h2>If it wasn't measured, we say so</h2>
          </summary>
          <div className="method">
            <p>
              A figure you can change is only useful if you can trust what it tells you. Every value carries one of six labels, and a
              missing result stays missing.
            </p>
            <dl>
              {LABELS.map(([term, text]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
        <Foot path="/" />
      </Story>
    </>
  );
}
