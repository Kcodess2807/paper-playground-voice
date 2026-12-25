"""Runs four real models on our own inputs and records what happens inside them.

    python scripts/record-models.py resnet FOLDER
    python scripts/record-models.py translator FOLDER
    python scripts/record-models.py diffusion FOLDER 0,1,2,3      (needs diffusers too, and a graphics card: 1,000 steps take minutes)
    python scripts/record-models.py graph FOLDER                  (needs networkx and scikit-learn too)

FOLDER holds resnet34-b627a593.pth (download.pytorch.org/models), cat224.bin (lib/cat.ts drawn at 224 x 224, float32)
and marian/ (huggingface.co/Helsinki-NLP/opus-mt-en-de, CC BY 4.0).
For diffusion: cat256.bin (the same picture at 256 x 256) and ddpm/ (huggingface.co/google/ddpm-cat-256, Apache 2.0). Needs torch, torchvision and transformers.
For graph: cora/cora.content and cora/cora.cites (github.com/tkipf/pygcn). Unlike the others, this network is trained here, from scratch.
"""
import base64, datetime, json, os, sys
import numpy as np, torch

torch.set_num_threads(4)
torch.manual_seed(0)
kind, folder = sys.argv[1], sys.argv[2]
today = datetime.date.today().isoformat()
pack = lambda a: base64.b64encode(np.clip(np.round(np.asarray(a, dtype=np.float32) * 255), 0, 255).astype(np.uint8).tobytes()).decode()
unit = lambda m: (m - m.min()) / max((m.max() - m.min()).item(), 1e-9)        # darkest to brightest
signed = lambda m, top: 0.5 + m / (2 * top)                                    # grey is zero
percent = lambda v: round(float(v) * 100, 2)

def save(name, data):
    with open(f"data/{name}.json", "w", encoding="utf8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

if kind == "resnet":
    import torchvision
    names = torchvision.models.ResNet34_Weights.IMAGENET1K_V1.meta["categories"]
    net = torchvision.models.resnet34()
    net.load_state_dict(torch.load(f"{folder}/resnet34-b627a593.pth", weights_only=True))
    net.eval()
    picture = (torch.from_numpy(np.fromfile(f"{folder}/cat224.bin", dtype=np.float32).reshape(224, 224)) + 1) / 2
    mean, std = torch.tensor([.485, .456, .406])[:, None, None], torch.tensor([.229, .224, .225])[:, None, None]
    x = ((picture.expand(3, -1, -1) - mean) / std)[None]
    seen = {}
    keep = lambda name: lambda m, i, o: seen.update({name: (i[0].detach()[0], o.detach()[0].clone())})
    blocks = [(s, b, block) for s, stage in enumerate((net.layer1, net.layer2, net.layer3, net.layer4)) for b, block in enumerate(stage)]
    net.maxpool.register_forward_hook(keep("first"))
    for s, b, block in blocks: block.register_forward_hook(keep(f"{s}.{b}"))
    close = net.layer1[1]
    close.bn1.register_forward_hook(keep("inner")); close.bn2.register_forward_hook(keep("change"))
    # What leaves each layer is kept with its error, so we can see where the correction lands on its way back.
    flow = {}
    def follow(name):
        def hook(m, i, o):
            if o.requires_grad: o.retain_grad(); flow[name] = o
        return hook
    net.maxpool.register_forward_hook(follow(0))
    for n, (_, _, block) in enumerate(blocks): block.register_forward_hook(follow(n + 1))
    x.requires_grad_()
    logits = net(x)
    top = lambda l: [[names[i], percent(l.softmax(1)[0, i])] for i in l.topk(5).indices[0].tolist()]

    def sheet(out):
        """The nine channels whose brightness varies most across the picture."""
        best = out.flatten(1).std(1).topk(9).indices.tolist()
        return {"side": out.shape[1], "channels": out.shape[0], "maps": pack(torch.stack([unit(out[c]) for c in best]))}
    first = seen["first"][1]
    sheets = [sheet(first)] + [sheet(seen[f"{s}.{b}"][1]) for s, b, _ in blocks]
    # One channel of one block, where the input, the change and their sum are all easy to see.
    came, left = seen["0.1"]; change = seen["change"][1]; inner = seen["inner"][1]
    c = (came.flatten(1).std(1) * change.flatten(1).std(1)).argmax().item()
    # For the activation, a channel with strong signals on both sides of zero.
    k = torch.minimum(inner.clamp(min=0).flatten(1).norm(dim=1), inner.clamp(max=0).flatten(1).norm(dim=1)).argmax().item()
    lim, lk = max(came[c].abs().max(), change[c].abs().max(), (came + change)[c].abs().max()).item(), inner[k].abs().max().item()
    block = {"side": 56, "came": pack(signed(came[c], lim)), "change": pack(signed(change[c], lim)), "sum": pack(signed((came + change)[c], lim)),
             "before": pack(signed(inner[k], lk)), "after": pack(signed(inner[k].clamp(min=0), lk)), "dropped": percent((inner[k] <= 0).float().mean())}

    right, rate = names.index("tabby"), 0.001
    before = top(logits); was = percent(logits.softmax(1)[0, right])
    torch.nn.functional.cross_entropy(logits, torch.tensor([right])).backward()
    size = lambda m: (sum((q.grad ** 2).sum() for q in m.parameters()) ** .5 / sum((q ** 2).sum() for q in m.parameters()) ** .5 * rate).item()
    # Every channel's error put together, darkest where it is largest. The picture itself comes last, at half size.
    strength = lambda g: g.norm(dim=0) / g.norm(dim=0).max()
    error = [{"sheet": n, "side": flow[n].shape[-1], "map": pack(strength(flow[n].grad[0]))} for n in (16, 13, 7, 3, 0)]
    whole = torch.nn.functional.avg_pool2d(x.grad.norm(dim=1, keepdim=True), 2)[0]
    error.append({"sheet": None, "side": 112, "map": pack(strength(whole))})
    moved = [size(net.conv1)] + [size(b) for _, _, b in blocks]
    with torch.no_grad():
        for q in net.parameters(): q -= rate * q.grad
        after = net(x)
    count = sum(q.numel() for q in net.parameters())
    # A check on ourselves: the recorded sum really is what left the block.
    assert torch.allclose((came + change).clamp(min=0), left, atol=1e-5)
    save("inside-resnet", {"label": "Our own run", "source": "PyTorch's trained ResNet-34 on our cat picture", "recorded": today, "sheets": sheets, "block": block,
        "before": before, "after": top(after), "right": ["tabby", was, percent(after.softmax(1)[0, right])], "rate": rate, "error": error, "moved": [round(m, 6) for m in moved], "weights": count})
    # The landing page only needs one map from five places.
    small = [0, 3, 7, 13, 16]
    save("journey", {"label": "Our own run", "source": "PyTorch's trained ResNet-34 on our cat picture", "recorded": today,
        "stops": [{"side": sheets[i]["side"], "map": base64.b64encode(base64.b64decode(sheets[i]["maps"])[:sheets[i]["side"] ** 2]).decode()} for i in small]})
    print(before, "->", top(after), "| tabby", was, "->", percent(after.softmax(1)[0, right]), "| weights", count, "| dropped", block["dropped"], "| moved", [round(m * 100, 2) for m in moved])
if kind == "translator":
    from transformers import MarianConfig, MarianMTModel
    config = MarianConfig(**json.load(open(f"{folder}/marian/config.json")))
    config._attn_implementation = "eager"
    net = MarianMTModel(config)
    net.load_state_dict(torch.load(f"{folder}/marian/pytorch_model.bin", weights_only=True), strict=False)
    net.tie_weights(); net.eval()
    vocab = json.load(open(f"{folder}/marian/vocab.json", encoding="utf8")); word = {i: t for t, i in vocab.items()}
    # Split by the model's own source.spm.
    english = "▁The ▁cat ▁did ▁not ▁enter ▁the ▁house ▁because ▁it ▁was ▁tired . </s>".split()
    ids = torch.tensor([[vocab[t] for t in english]])
    with torch.no_grad():
        out = net.generate(input_ids=ids, num_beams=4, max_new_tokens=40)
        r = net(input_ids=ids, decoder_input_ids=out[:, :-1], output_attentions=True, output_hidden_states=True)
    german = [word[i] for i in out[0].tolist()]
    clean = lambda t: {"</s>": "(end)", "<pad>": "(start)"}.get(t, t.replace("▁", ""))
    enc, cross = torch.stack(r.encoder_attentions)[:, 0], torch.stack(r.cross_attentions)[:, 0]
    assert torch.allclose(enc.sum(-1), torch.ones(()), atol=1e-4)
    states = torch.stack(r.encoder_hidden_states)[:, 0, :, :128]
    states = torch.stack([(.5 + s / (6 * s.std())) for s in states])
    odds = r.logits[0].softmax(-1)
    P, q = odds.topk(4)
    save("inside-transformer", {"label": "Our own run", "source": "Helsinki-NLP's opus-mt-en-de translator (CC BY 4.0)", "recorded": today,
        "english": [clean(t) for t in english], "german": [clean(t) for t in german[1:]], "layers": 6, "heads": 8, "width": 512, "weights": sum(p.numel() for p in {id(p): p for p in net.parameters()}.values()),
        "encoder": pack(enc), "cross": pack(cross), "states": pack(states), "shown": 128,
        "next": [[[clean(word[j]), percent(p)] for p, j in zip(P[i].tolist(), q[i].tolist())] for i in range(len(german) - 1)]})
    it, cat, street = (english.index(t) for t in ("▁it", "▁cat", "▁house"))
    l, h = divmod(enc[:, :, it, cat].argmax().item(), 8)
    # How often is "it" translated to match the tired one? In each sentence the two nouns take different pronouns.
    trials = [("cat", "cross the river", "sie"), ("cat", "cross the park", "sie"), ("cat", "enter the house", "sie"), ("cat", "leave the house", "sie"), ("cat", "leave the garden", "sie"),
        ("cat", "eat the fish", "sie"), ("cat", "drink the water", "sie"), ("animal", "cross the street", "es"), ("animal", "cross the river", "es"), ("dog", "cross the street", "er"),
        ("dog", "leave the house", "er"), ("horse", "cross the street", "es"), ("horse", "cross the river", "es")]
    rows = [["▁" + w for w in f"The {who} did not {did} because it was tired".split()] + [".", "</s>"] for who, did, _ in trials]
    with torch.no_grad(): said = net.generate(input_ids=torch.tensor([[vocab[w] for w in row] for row in rows]), num_beams=4, max_new_tokens=24).tolist()
    right = sum([w for w in (word[i] for i in line) if w in ("▁sie", "▁er", "▁es")][:1] == ["▁" + pronoun] for line, (_, _, pronoun) in zip(said, trials))
    save("attention", {"right": right, "tried": len(trials), "label": "Our own run", "source": "Helsinki-NLP's opus-mt-en-de translator (CC BY 4.0)", "recorded": today, "layer": l + 1, "head": h + 1, "words": [clean(t) for t in english],
        "looks": [[percent(v) for v in row] for row in enc[l, h].tolist()], "german": "".join(german[1:-1]).replace("▁", " ").strip()})
    print(german, "| layer", l + 1, "head", h + 1, "cat", percent(enc[l, h, it, cat]), "house", percent(enc[l, h, it, street]))
    for i, t in enumerate(german[1:]): print(" ", clean(t), [(clean(word[j]), percent(p)) for p, j in zip(P[i].tolist(), q[i].tolist())])

if kind == "diffusion":
    from diffusers import UNet2DModel
    net = UNet2DModel.from_config(json.load(open(f"{folder}/ddpm/config.json")))
    net.load_state_dict({k.replace(".query.", ".to_q.").replace(".key.", ".to_k.").replace(".value.", ".to_v.").replace(".proj_attn.", ".to_out.0."): v for k, v in torch.load(f"{folder}/ddpm/diffusion_pytorch_model.bin", weights_only=True).items()})
    net.eval().cuda()
    beta = torch.linspace(1e-4, .02, 1000).cuda(); bar = torch.cumprod(1 - beta, 0)     # Section 4 of the paper
    cat = torch.from_numpy(np.fromfile(f"{folder}/cat256.bin", dtype=np.float32).reshape(1, 1, 256, 256)).expand(1, 3, -1, -1).cuda()
    SMALL = 128
    grey = lambda x: (x[0].float() * torch.tensor([.299, .587, .114]).cuda()[:, None, None]).sum(0)      # the site has no colour
    small = lambda m, side=SMALL: torch.nn.functional.interpolate(m[None, None], size=(side, side), mode="area")[0, 0].cpu()
    picture = lambda x: pack((small(grey(x)).clamp(-1, 1) + 1) / 2)
    # Shrinking noise would wash it out, so noisy pictures keep every second dot instead.
    dots = lambda x, scale=1: pack((grey(x)[::2, ::2].cpu() * scale).clamp(-1, 1) / 2 + .5)
    def guess(x, t):
        with torch.inference_mode(), torch.autocast("cuda", dtype=torch.float16): return net(x, t).sample.float()
    noise = torch.randn(1, 3, 256, 256, generator=torch.Generator().manual_seed(0)).cuda()

    seen = {}
    keep = lambda name: lambda m, i, o: seen.update({name: (o[0] if isinstance(o, tuple) else o).detach()[0].float()})
    for i, b in enumerate(net.down_blocks): b.register_forward_hook(keep(f"d{i}"))
    net.mid_block.register_forward_hook(keep("m"))
    for i, b in enumerate(net.up_blocks): b.register_forward_hook(keep(f"u{i}"))
    levels, sheets = [], []
    for t in (100, 300, 500, 700, 900):
        noisy = bar[t - 1].sqrt() * cat + (1 - bar[t - 1]).sqrt() * noise
        e = guess(noisy, t - 1); clean = (noisy - (1 - bar[t - 1]).sqrt() * e) / bar[t - 1].sqrt()
        close = torch.corrcoef(torch.stack([e.flatten(), noise.flatten()]))[0, 1]
        levels.append({"step": t, "kept": percent(bar[t - 1].sqrt()), "noisy": dots(noisy), "guess": picture(clean), "match": percent(close)})
        if t == 500:
            added, thought = dots(noise, .5), dots(e, .5)
            for name in ("d0", "d1", "d2", "d3", "d4", "d5", "m", "u0", "u1", "u2", "u3", "u4", "u5"):
                out = seen[name]; side = min(out.shape[1], 64); best = out.flatten(1).std(1).topk(4).indices.tolist()
                sheets.append({"side": side, "real": out.shape[1], "channels": out.shape[0], "maps": pack(torch.stack([unit(small(out[c], side)) for c in best]))})
        print(t, levels[-1]["match"], levels[-1]["kept"], flush=True)

    # Algorithm 2 of the paper, all 1,000 steps, from pure noise: three batches of four. The site shows four of the twelve and says so.
    N, tries = 4, []
    for seed in range(3):
        shelf = f"{folder}/ddpm/tries{seed}.json"
        if not os.path.exists(shelf):
            rng = torch.Generator("cuda").manual_seed(seed); each = lambda f, x: [f(x[i:i + 1]) for i in range(N)]
            x = torch.randn(N, 3, 256, 256, generator=rng, device="cuda"); stops = (800, 600, 450, 300, 200, 100, 0); steps = [{"step": 1000, "maps": each(dots, x)}]
            for t in range(999, -1, -1):
                e = guess(x, t); before = bar[t - 1] if t else torch.tensor(1.).cuda()
                start = ((x - (1 - bar[t]).sqrt() * e) / bar[t].sqrt()).clamp(-1, 1)
                x = before.sqrt() * beta[t] / (1 - bar[t]) * start + (1 - beta[t]).sqrt() * (1 - before) / (1 - bar[t]) * x
                if t: x = x + ((1 - before) / (1 - bar[t]) * beta[t]).sqrt() * torch.randn(x.shape, generator=rng, device="cuda")
                if t in stops: steps.append({"step": t, "maps": each(dots if t else picture, x)})
            json.dump(steps, open(shelf, "w"))
        steps = json.load(open(shelf)); tries += [[{"step": s["step"], "maps": s["maps"][i]} for s in steps] for i in range(N)]
    # The four to show, by number; the first is followed step by step.
    chosen = [int(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else [0, 1, 2, 3]
    save("inside-diffusion", {"label": "Our own run", "source": "the paper's LSUN cat model as published by Google on Hugging Face (ddpm-cat-256, Apache 2.0), run on our own picture and on random noise", "recorded": today,
        "side": SMALL, "weights": sum(p.numel() for p in net.parameters()), "levels": levels, "added": added, "thought": thought, "sheets": sheets,
        "path": tries[chosen[0]], "tries": [tries[i][-1]["maps"] for i in chosen], "chosen": chosen, "ran": len(tries)})

if kind == "graph":
    import networkx as nx
    from sklearn.manifold import TSNE
    F = torch.nn.functional
    def rule(n, pairs):
        """The paper's Equation 2: each node averages itself and its neighbours, and links to well-connected nodes count for less."""
        a = torch.eye(n)
        for i, j in pairs: a[i, j] = a[j, i] = 1
        d = a.sum(1) ** -.5
        return d[:, None] * a * d
    class GCN(torch.nn.Module):
        def __init__(self, sizes, drop):
            super().__init__()
            self.w = torch.nn.ParameterList([torch.nn.init.xavier_uniform_(torch.empty(i, o)) for i, o in zip(sizes, sizes[1:])]); self.drop = drop
        def forward(self, a, x, inside=False):
            seen = []
            for k, w in enumerate(self.w):
                x = a @ (F.dropout(x, self.drop, self.training) @ w)
                if k < len(self.w) - 1: x = x.relu()
                seen.append(x)
            return seen if inside else x
    def practise(net, a, x, y, known, rounds, look=lambda r: None):
        opt = torch.optim.Adam([{"params": net.w[:1], "weight_decay": 5e-4}, {"params": net.w[1:]}], lr=.01)
        for r in range(rounds + 1):
            net.eval()
            with torch.no_grad(): look(r)
            if r == rounds: return
            net.train(); opt.zero_grad(); F.cross_entropy(net(a, x)[known], y[known]).backward(); opt.step()

    # The club: 34 people, told only which side the instructor (1) and the president (34) are on.
    club = nx.karate_club_graph(); n = len(club); pairs = [list(e) for e in club.edges]
    side = torch.tensor([int(club.nodes[i]["club"] == "Officer") for i in range(n)]); given = torch.tensor([0, n - 1]); hidden = [i for i in range(n) if i not in (0, n - 1)]
    a, x = rule(n, pairs), torch.eye(n); at = nx.kamada_kawai_layout(club, weight=None)
    xy = np.array([at[i] for i in range(n)]); xy = (xy - (xy.max(0) + xy.min(0)) / 2) / ((xy.max(0) - xy.min(0)) / 2)
    # Push people apart until no two circles overlap when drawn 8.6 wide and 7.4 tall.
    for _ in range(400):
        gap = (xy[:, None] - xy[None]) * [4.3, 3.7]; far = np.linalg.norm(gap, axis=2) + np.eye(n) * 9
        xy = np.clip(xy + (gap / far[..., None] * np.clip(1.02 - far, 0, None)[..., None] * .3).sum(1) / [4.3, 3.7], -1, 1)
    ROUNDS, runs = [0, 5, 10, 20, 50, 200], []
    for seed in range(100):
        torch.manual_seed(seed); net = GCN([n, 16, 2], 0); views = []
        def look(r):
            if r in ROUNDS:
                first, out = net(a, x, True); views.append((out.softmax(1)[:, 1], first))
        practise(net, a, x, side, given, 200, look)
        runs.append((views, [int(((p > .5).long() == side)[hidden].sum()) for p, _ in views]))
    scores = np.array([r[1] for r in runs]); print("club, right of", len(hidden), "by round:", scores.mean(0).round(1), "| last round, least and most:", scores[:, -1].min(), scores[:, -1].max(), "| first run:", scores[0])
    views = runs[0][0]; top = max(h.max().item() for _, h in views)

    # Cora: 2,708 papers, 7 topics, 20 labelled per topic, tested on 1,000 others.
    rows = [l.split() for l in open(f"{folder}/cora/cora.content")]; ids = {r[0]: i for i, r in enumerate(rows)}; N = len(rows)
    names = sorted({r[-1] for r in rows}); y = torch.tensor([names.index(r[-1]) for r in rows]).cuda()
    x = torch.tensor([[float(v) for v in r[1:-1]] for r in rows]); x = (x / x.sum(1, keepdim=True)).cuda()
    links = sorted({tuple(sorted((ids[p], ids[q]))) for p, q in (l.split() for l in open(f"{folder}/cora/cora.cites")) if p != q}); a = rule(N, links).cuda()
    SPLITS = 10
    def cora(depth, seed):
        torch.manual_seed(seed); order = torch.randperm(N).cuda()
        known = torch.cat([order[y[order] == c][:20] for c in range(7)]); rest = order[~torch.isin(order, known)]; test = rest[:1000]
        net = GCN([1433] + [16] * (depth - 1) + [7], .5).cuda(); first = []
        practise(net, a, x, y, known, 200, lambda r: first.append(net(a, x)) if r == 0 else None)
        with torch.no_grad(): out = net(a, x)
        score = lambda o: 100 * (o[test].argmax(1) == y[test]).float().mean().item()
        return first[0], out, score(first[0]), score(out), known
    def spread(out):
        """Papers the network finds alike end up close together."""
        m = TSNE(random_state=0, init="pca", perplexity=30).fit_transform(out.log_softmax(1).cpu().numpy()); lo, hi = m.min(0), m.max(0)
        return (m - lo) / (hi - lo)
    def scene(out): m = spread(out); return {"at": pack(m), "right": pack((out.argmax(1) == y).float().cpu())}, m
    depths = []
    for depth in (1, 2, 4, 8, 16):
        got = [cora(depth, s) for s in range(SPLITS)]; s = np.array([g[3] for g in got]); view, m = scene(got[0][1])
        depths.append({"layers": depth, "score": round(s.mean(), 1), "spread": round(s.std(), 1), "shown": round(got[0][3], 1), **view})
        if depth == 2:
            start, _ = scene(got[0][0]); start["shown"] = round(got[0][2], 1); told = got[0][4].tolist()
            centre = [[round(float(v), 3) for v in np.median(m[(y == c).cpu().numpy()], 0)] for c in range(7)]
        print("cora", depth, "layers:", depths[-1]["score"], "+-", depths[-1]["spread"], "| shown", depths[-1]["shown"], flush=True)
    save("inside-graph", {"label": "Our own run", "source": "a small graph network we trained ourselves with the paper's rule, on Zachary's karate club (1977) and the Cora papers", "recorded": today,
        "club": {"at": [[round(float(v), 3) for v in p] for p in xy], "links": pairs, "side": side.tolist(), "rounds": ROUNDS, "sure": [pack(p) for p, _ in views], "right": scores[0].tolist(), "average": [round(float(v), 1) for v in scores.mean(0)], "runs": len(runs),
            "width": 16, "start": pack(views[0][1] / top), "end": pack(views[-1][1] / top)},
        "cora": {"papers": N, "links": len(links), "told": len(told), "splits": SPLITS, "topics": [t.replace("_", " ") for t in names], "centre": centre, "start": start, "depths": depths}})
