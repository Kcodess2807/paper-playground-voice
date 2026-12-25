# Paper Playground

Research papers you can take apart. Four AI papers as working figures: change a setting and the figure rebuilds itself.

The landing page is built. The full plan is in `docs/plan.md`.

## Run

Needs Node 22.13 or later.

    npm install
    npm run dev      # http://localhost:3000
    npm test
    npm run build

## Deploy

A standard Next.js site: every page is static, and it needs no database, keys or environment variables. Import the repository in any host that supports Next.js and keep the default settings.

## How the page works

One set of points draws every figure.

- `lib/layouts.ts`: each model as blocks and rods, plus the noise schedule and graph rule.
- `lib/cat.ts`: our own picture, used for the diffusion figure.
- `lib/formations.ts`: turns a layout, the picture or the arXiv data into point positions.
- `components/Field.tsx`: moves the points between figures on the graphics card. Falls back to a flat drawing without WebGL.
- `lib/guesses.ts`: the opening question for each paper, with answers worked out from the data.
- `components/Equation.tsx`: the equations, what each symbol means, and which part of the figure it lights up.
- `components/Walk.tsx`: the 3D walks at `/inside/residual-network`, `/inside/transformer`, `/inside/graph` and `/inside/diffusion`. `lib/walk-*.ts` hold each walk's stops, pictures and words; `lib/scene.ts` holds the parts they share.
- `components/YourPaper.tsx`: `/your-paper`, where a visitor searches for a paper or opens their own PDF. `app/api/search/route.ts` passes the search on to arXiv, one request every three seconds as arXiv asks, and `lib/arxiv.ts` reads the answer and puts landmark papers and exact titles first. The PDF goes straight from arXiv to the visitor's browser: we never store or serve it. `lib/read-paper.ts` finds the kind of model and its sizes with plain rules, so it can be wrong, and the page shows the sentence behind its choice.
- `components/Play.tsx`, `components/PlayMore.tsx` and `components/PlayNew.tsx`: the 14 working playgrounds (picture network, Transformer, two rivals, agent, diffusion, then U-Net, recurrent network, autoencoder, graph network, then plain network, mixture of experts, word map, trial and error, memory network). `components/PlayParts.tsx` holds what they share. `lib/tensor.ts` is the small learning engine, `lib/live.ts`, `lib/live-more.ts` and `lib/live-new.ts` hold the models, `lib/live.worker.ts` trains them in the background, `lib/agent.ts` is the agent's world, `lib/machines.ts` lays the models out and `components/Stage.tsx` draws them. Everything runs on the visitor's device.
- `lib/share.ts`: "Copy link" in a playground puts its settings after the `#` of the address, which browsers never send to a server. Anything read back is checked first.
- `lib/drawing.ts`: the small network that learns to draw the cat, live in the visitor's browser (`lib/drawing.worker.ts`, `components/Lab.tsx`).
- `components/Story.tsx`: the sections, controls and automatic settings.

## Data

- `papers/<paper>/results.json`: results, each with a label and a source. The build fails if either is missing.
- `data/arxiv-monthly.json`: monthly submissions, complete months only, from arXiv.
- `data/inside-resnet.json`, `data/journey.json`: what each layer of a trained ResNet-34 (PyTorch's published weights) made of our cat, before and after one correction.
- `data/inside-transformer.json`, `data/attention.json`: a trained English to German translator reading one sentence.
- `data/inside-diffusion.json`: the diffusion paper's cat model undoing noise on our picture, and making new pictures from noise alone.
- `data/inside-graph.json`: a small graph network we trained ourselves, on Zachary's karate club (1977) and on the 2,708 Cora papers.

These six were recorded by `scripts/record-models.py`, which needs Python with torch, torchvision and transformers. The translator is [opus-mt-en-de](https://huggingface.co/Helsinki-NLP/opus-mt-en-de) by Helsinki-NLP, licensed CC BY 4.0. The diffusion model is [ddpm-cat-256](https://huggingface.co/google/ddpm-cat-256), published by Google under Apache 2.0.
