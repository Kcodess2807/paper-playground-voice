"""Runs trained networks on one photo and saves what each part made of them, for the playgrounds in papers/*/play.json.

    python scripts/record-seen.py alexnet|vgg|resnet|convnext|mobilenet|vision-transformer|u-net|bert|attention-is-all-you-need|densenet|mobilenetv2|efficientnet|swin|clip|mae|ddim FOLDER

FOLDER holds photo.png: "Chelsea" by Stefan van der Walt (CC0, from scikit-image), columns 75 to 375, at 384 x 384. Weights come from torchvision and timm.
u-net has no open weights for its original task, so a narrow copy is trained here on cells we draw. Writes public/seen/<slug>.webp and the play file's `seen`.
"""
import json, sys
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image

slug, folder = sys.argv[1], sys.argv[2]
torch.set_num_threads(3); torch.manual_seed(0)
CELL, rows, order, light = 64, [], [], None

def keep(name, maps):
    """Six channels that vary a lot away from the border and are unlike each other. The first is the one most like the photo."""
    m = maps.detach().float(); m = m.reshape(-1, *m.shape[-2:]); inner = m[:, 1:-1, 1:-1] if m.shape[-1] > 6 else m; flat = inner.flatten(1); flat = flat - flat.mean(1, keepdim=True); size = flat.norm(dim=1)
    best = size.topk(min(30, len(m))).indices; unit = flat[best] / size[best, None].clamp_min(1e-6); alike = (unit @ unit.T).abs(); chosen = [0]
    if light is not None: want = F.interpolate(light, m.shape[-2:], mode="area")[0, 0]; want = (want[1:-1, 1:-1] if m.shape[-1] > 6 else want).flatten(); want = want - want.mean(); chosen = [int((unit @ (want / want.norm())).abs().argmax())]
    while len(chosen) < 6: rest = alike[:, chosen].max(1).values + torch.arange(len(best)) * 0.008; rest[chosen] = 9; chosen.append(int(rest.argmin()))
    cells = []
    for i in best[chosen]:
        a = m[i]; low, high = a.quantile(0.01), a.quantile(0.995); a = ((a - low) / (high - low).clamp_min(1e-6)).clamp(0, 1)[None, None]
        cells.append((F.interpolate(a, (CELL, CELL), mode="area") if a.shape[-1] > CELL else F.interpolate(a, (CELL, CELL), mode="nearest"))[0, 0])
    order.append(name); rows.append(torch.cat(cells, 1))

def put(name, six):
    """Six pictures as they are, each from 0 to 1."""
    order.append(name); rows.append(torch.cat([F.interpolate(p[None, None].float().clamp(0, 1), (CELL, CELL), mode="area")[0, 0] for p in six], 1))

def photo(side, mean, std):
    x = torch.from_numpy(np.asarray(Image.open(f"{folder}/photo.png").convert("RGB").resize((side, side), Image.LANCZOS), dtype=np.float32) / 255).permute(2, 0, 1)
    global light; light = x.mean(0)[None, None]
    return ((x - torch.tensor(mean)[:, None, None]) / torch.tensor(std)[:, None, None])[None]
MEAN, STD = (.485, .456, .406), (.229, .224, .225)
def follow(pairs):
    for name, module in pairs: module.register_forward_hook(lambda m, i, o, name=name: keep(name, o[0]))

import torchvision.models as tv
note = None
source = "The pictures were recorded from a trained copy of this network ({}), looking at this photo in colour. Its first guess was “{}”."
if slug == "alexnet":
    net = tv.alexnet(weights="IMAGENET1K_V1").eval(); f = net.features
    follow([("c1@0", f[1]), ("p1@0", f[2]), ("c2@0", f[4]), ("p2@0", f[5]), ("c3@0", f[7]), ("c4@0", f[9]), ("c5@0", f[11]), ("p5@0", f[12])]); x = photo(224, MEAN, STD); source = source.format("the slightly narrower version in torchvision", "GUESS")
elif slug == "vgg":
    net = tv.vgg16(weights="IMAGENET1K_V1").eval(); pairs, stage, copy = [], 1, 0
    for m in net.features:
        if isinstance(m, nn.ReLU): pairs.append((f"c{stage}@{copy}", m)); copy += 1
        if isinstance(m, nn.MaxPool2d): pairs.append((f"p{stage}@0", m)); stage += 1; copy = 0
    follow(pairs); x = photo(224, MEAN, STD); source = source.format("from torchvision", "GUESS")
elif slug == "resnet":
    net = tv.resnet34(weights="IMAGENET1K_V1").eval(); net.conv1.register_forward_hook(lambda m, i, o: keep("c1@0", o[0].relu())); follow([("p1@0", net.maxpool)])
    for s, layer in enumerate((net.layer1, net.layer2, net.layer3, net.layer4), 1):
        for n, b in enumerate(layer): b.bn1.register_forward_hook(lambda m, i, o, k=f"a{s}@{n}": keep(k, o[0].relu())); follow([(f"b{s}@{n}", b)])
    x = photo(224, MEAN, STD); source = source.format("from torchvision", "GUESS")
elif slug == "convnext":
    net = tv.convnext_tiny(weights="IMAGENET1K_V1").eval(); pairs = [("stem@0", net.features[0])]
    for s, k in enumerate((1, 3, 5, 7), 1):
        for n, b in enumerate(net.features[k]): pairs += [(f"big{s}@{n}", b.block[0]), (f"mix{s}@{n}", b)]
    follow(pairs); x = photo(224, MEAN, STD); source = source.format("the finished ConvNeXt-T from torchvision, whose window is 7 dots wide", "GUESS")
elif slug == "mobilenet":
    import timm
    net = timm.create_model("mobilenetv1_100.ra4_e3600_r224_in1k", pretrained=True).eval(); pairs = [("first@0", net.bn1)]; blocks = [b for s in net.blocks for b in s]; assert len(blocks) == 13
    for i, b in enumerate(blocks):
        name, copy = (f"b{i + 1}", 0) if i < 6 else ("bm", i - 6) if i < 11 else (f"b{i - 3}", 0); pairs += [(f"{name}.each@{copy}", b.bn1), (f"{name}.mix@{copy}", b.bn2)]
    follow(pairs); x = photo(224, net.pretrained_cfg["mean"], net.pretrained_cfg["std"]); source = source.format("from timm, trained with a newer recipe", "GUESS")
elif slug == "vision-transformer":
    import timm
    net = timm.create_model("vit_base_patch16_384.augreg_in21k_ft_in1k", pretrained=True).eval()
    for n, b in enumerate(net.blocks):
        b.attn.fused_attn = False
        b.attn.attn_drop.register_forward_hook(lambda m, i, o, n=n: keep(f"look@{n}", o[0, :, 0, 1:].reshape(-1, 24, 24)))
        b.register_forward_hook(lambda m, i, o, n=n: keep(f"think@{n}", o[0, 1:].T.reshape(-1, 24, 24)))
    x = photo(384, net.pretrained_cfg["mean"], net.pretrained_cfg["std"]); source = source.format("from timm, first trained on a larger set of photos", "GUESS") + " For the looking steps, bright spots are where the answer piece looks."
elif slug == "densenet":
    net = tv.densenet121(weights="IMAGENET1K_V1").eval(); f = net.features; pairs = [("c1@0", f.relu0), ("p1@0", f.pool0)]
    for s in range(1, 5):
        pairs += [(f"d{s}@{n}", l) for n, l in enumerate(getattr(f, f"denseblock{s}").values())]
        if s < 4: pairs.append((f"t{s}@0", getattr(f, f"transition{s}")))
    follow(pairs); x = photo(224, MEAN, STD); source = source.format("DenseNet-121 from torchvision", "GUESS")
elif slug == "mobilenetv2":
    net = tv.mobilenet_v2(weights="IMAGENET1K_V1").eval(); pairs = [("first@0", net.features[0])]; k = 1; block = 1
    for t, n in ((1, 1), (6, 2), (6, 3), (6, 4), (6, 3), (6, 3), (6, 1)):
        for copy, many in ((0, 1), (1, n - 1)):
            for c in range(many):
                conv = net.features[block].conv; block += 1
                if t > 1: pairs.append((f"s{k}.up@{c}", conv[0]))
                pairs += [(f"s{k}.each@{c}", conv[-3]), (f"s{k}.down@{c}", conv[-1])]
            k += many > 0
    assert block == 18; follow(pairs + [("last@0", net.features[18])]); x = photo(224, MEAN, STD); source = source.format("from torchvision", "GUESS")
elif slug == "efficientnet":
    net = tv.efficientnet_b0(weights="IMAGENET1K_V1").eval()
    follow([("first@0", net.features[0])] + [(f"m{s}@{n}", b) for s in range(1, 8) for n, b in enumerate(net.features[s])] + [("last@0", net.features[8])]); x = photo(224, MEAN, STD); source = source.format("EfficientNet-B0 from torchvision", "GUESS")
elif slug == "swin":
    net = tv.swin_t(weights="IMAGENET1K_V1").eval()
    def flat(name, module): module.register_forward_hook(lambda m, i, o: keep(name, o[0].permute(2, 0, 1)))
    for s in range(1, 5):
        if s > 1: flat(f"m{s}@0", net.features[2 * s - 2])
        for n, b in enumerate(net.features[2 * s - 1]): flat(f"{'ws'[n % 2]}{s}@{n // 2}", b.attn); flat(f"{'tu'[n % 2]}{s}@{n // 2}", b)
    note = "What it really made of the picture. Tap one."; x = photo(224, MEAN, STD); source = source.format("Swin-T from torchvision", "GUESS")
elif slug == "clip":
    from transformers import CLIPModel, CLIPTokenizer
    name = "openai/clip-vit-base-patch16"; tok = CLIPTokenizer.from_pretrained(name); net = CLIPModel.from_pretrained(name, attn_implementation="eager").eval()
    things = ("cat", "dog", "tiger", "rabbit", "car", "tree", "cup", "face"); ids = tok([f"a photo of a {t}" for t in things], return_tensors="pt", padding=True); print(tok.convert_ids_to_tokens(ids["input_ids"][0]))
    x = photo(224, (.48145466, .4578275, .40821073), (.26862954, .26130258, .27577711))
    with torch.no_grad(): out = net(pixel_values=x, **ids, output_attentions=True); eye = net.vision_model(pixel_values=x, output_attentions=True, output_hidden_states=True); ear = net.text_model(**ids, output_attentions=True)
    sure = out.logits_per_image.softmax(-1)[0]; print(dict(zip(things, sure.tolist()))); assert int(sure.argmax()) == 0
    for n in range(12): keep(f"see@{n}", eye.attentions[n][0, :, 0, 1:].reshape(-1, 14, 14)); keep(f"grasp@{n}", eye.hidden_states[n + 1][0, 1:].T.reshape(-1, 14, 14))
    light = None
    for n in range(12): keep(f"read@{n}", ear.attentions[n][0, :, 1:6, 1:6])
    x = None; source = f"The pictures were recorded from the CLIP that OpenAI released, with pieces 16 dots wide. Out of eight captions such as “a photo of a dog”, it gave “a photo of a cat” {round(float(sure[0]) * 100)} in 100. For the photo, bright spots are where the answer piece looks."
elif slug == "mae":
    # Every column is another random choice of what to hide. The released weights guess plain colours, not normalised ones.
    from transformers import ViTMAEForPreTraining
    net = ViTMAEForPreTraining.from_pretrained("facebook/vit-mae-large", attn_implementation="eager").eval(); x = photo(224, MEAN, STD); print("decoder layers", len(net.decoder.decoder_layers)); grey = light[0, 0]
    seen = {}; spread = lambda v, m: torch.zeros(196).index_put((torch.where(m == 0)[0],), v).reshape(14, 14)
    for go in range(6):
        torch.manual_seed(go); hold = {}
        hooks = [l.register_forward_hook(lambda m, i, o, n=n: hold.__setitem__(n, (o[0] if isinstance(o, tuple) else o)[0])) for n, l in enumerate(net.decoder.decoder_layers)]
        with torch.no_grad(): out = net(x, output_attentions=True, output_hidden_states=True)
        [h.remove() for h in hooks]; m = out.mask[0]; big = m.reshape(14, 14).repeat_interleave(16, 0).repeat_interleave(16, 1)
        rgb = net.unpatchify(out.logits)[0].permute(1, 2, 0) * torch.tensor(STD) + torch.tensor(MEAN); guess = rgb.mean(-1); print(go, "hidden", int(m.sum()), "of 196, mean error on hidden dots", round(float((guess - grey).abs()[big > 0].mean()), 3), "| guessing the average", round(float((grey[big > 0] - grey[big < 1].mean()).abs().mean()), 3))
        seen.setdefault("hide@0", []).append(torch.where(big > 0, 0.93, grey)); seen.setdefault("fill@0", []).append(torch.where(big > 0, 0.55, grey)); seen.setdefault("out@0", []).append(torch.where(big > 0, guess, grey))
        own = out.ids_restore[0].argsort()[:49]
        for n in range(24):
            a = out.attentions[n][0].mean(0)[0, 1:]; v = torch.zeros(196); v[own] = a / a.max(); seen.setdefault(f"look@{n}", []).append(v.reshape(14, 14))
        for n in range(8):
            h = hold[n][1:]; h = h - h.mean(0); u = torch.pca_lowrank(h, 1)[0][:, 0]; u = u * torch.sign((u * (F.interpolate(light, (14, 14), mode="area").flatten() - 0.5)).sum()); u = (u - u.min()) / (u.max() - u.min()); seen.setdefault(f"dthink@{n}", []).append(u.reshape(14, 14))
    for name, six in seen.items(): put(name, six)
    x = None; note = "The same photo, with something else hidden each time. Tap one."; source = "The pictures were recorded from the authors' own trained network. In the first network, brighter pieces are looked at more, and black ones are hidden. In the second, light and dark show the strongest pattern it has formed so far."
elif slug == "ddim":
    # FOLDER/ddpm is huggingface.co/google/ddpm-cat-256. Its weights are in an old format, opened here without running any code from it.
    from diffusers import UNet2DModel
    net = UNet2DModel.from_config(json.load(open(f"{folder}/ddpm/config.json"))).eval()
    net.load_state_dict({k.replace(".query.", ".to_q.").replace(".key.", ".to_k.").replace(".value.", ".to_v.").replace(".proj_attn.", ".to_out.0."): v for k, v in torch.load(f"{folder}/ddpm/diffusion_pytorch_model.bin", weights_only=True).items()})
    keepers = torch.cumprod(1 - torch.linspace(1e-4, 0.02, 1000), 0); times = [int(t) for t in np.linspace(0, 999, 10).round()][::-1]; seen = [[] for _ in times]; torch.set_num_threads(8)
    from pathlib import Path
    # The clearest six of the starts 0 to 23. Ten steps often leave a smudge, and the page says that we picked.
    for seed in (17, 9, 6, 22, 19, 3):
        shelf = Path(f"{folder}/ddim{seed}.pt")
        if not shelf.exists():
            pic = torch.randn(1, 3, 256, 256, generator=torch.Generator().manual_seed(seed + 40)); steps = []
            for i, t in enumerate(times):
                with torch.no_grad(): dirt = net(pic, t).sample
                a, b = keepers[t], keepers[times[i + 1]] if i < 9 else torch.tensor(1.); clean = ((pic - (1 - a).sqrt() * dirt) / a.sqrt()).clamp(-1, 1); dirt = (pic - a.sqrt() * clean) / (1 - a).sqrt(); pic = b.sqrt() * clean + (1 - b).sqrt() * dirt; steps.append((clean[0].mean(0) + 1) / 2)
            torch.save(torch.stack(steps), shelf); print("made", seed, flush=True)
        for n, p in enumerate(torch.load(shelf, weights_only=True)): seen[n].append(p)
    for n, six in enumerate(seen): put(f"now@{n}", six)
    put("out@0", seen[-1]); x = None; note = "The six clearest of 24 tries. Tap one."; source = "The pictures were recorded from a noise-guessing network by the earlier diffusion authors, trained on cat photos (ddpm-cat-256, Apache 2.0) and run in 10 steps with this paper's method. We made 24 and show the six clearest, because ten steps often leave a smudge. None of these cats exist. The scores are for the paper's own, smaller pictures."
elif slug == "bert":
    # Each picture has a row for every word that looks and a column for every word it looks at.
    from transformers import BertForMaskedLM, BertTokenizerFast
    name = "google-bert/bert-base-uncased"; tok = BertTokenizerFast.from_pretrained(name); net = BertForMaskedLM.from_pretrained(name, attn_implementation="eager").eval()
    ids = tok("The cat [MASK] down.", return_tensors="pt"); print(tok.convert_ids_to_tokens(ids["input_ids"][0]))
    with torch.no_grad(): out = net(**ids, output_attentions=True)
    for n, a in enumerate(out.attentions): keep(f"look@{n}", a[0, :, 1:5, 1:5])
    guess = tok.convert_ids_to_tokens(out.logits[0, 3].topk(3).indices); print(guess); x = None
    source = "The pictures were recorded from the authors' released BERT, reading “The cat [?] down.” Its first three guesses for the gap were “{}”, “{}” and “{}”.".format(*guess)
elif slug == "attention-is-all-you-need":
    # FOLDER/marian is huggingface.co/Helsinki-NLP/opus-mt-en-de. Its weights are in an old format, opened here without running any code from it.
    from transformers import MarianConfig, MarianMTModel
    vocab = json.load(open(f"{folder}/marian/vocab.json", encoding="utf8")); word = {i: w for w, i in vocab.items()}; config = MarianConfig(**json.load(open(f"{folder}/marian/config.json"))); config._attn_implementation = "eager"
    net = MarianMTModel(config).eval(); lost = net.load_state_dict(torch.load(f"{folder}/marian/pytorch_model.bin", weights_only=True), strict=False); net.tie_weights(); print("not in the file:", lost.missing_keys)
    # Split by the model's own source.spm and target.spm: every word is one piece.
    ids = dict(input_ids=torch.tensor([[vocab[w] for w in "▁The ▁cat ▁sat ▁down </s>".split()]])); said = torch.tensor([vocab[w] for w in "▁Die ▁Katze ▁setzte ▁sich </s>".split()]); start = config.decoder_start_token_id
    own = net.generate(**ids, max_new_tokens=12, num_beams=4, decoder_start_token_id=start, pad_token_id=config.pad_token_id, eos_token_id=config.eos_token_id, bad_words_ids=[[config.pad_token_id]]); print("its own translation:", [word[int(i)] for i in own[0]])
    with torch.no_grad(): out = net(**ids, decoder_input_ids=torch.cat([torch.tensor([start]), said[:4]])[None], output_attentions=True)
    assert out.encoder_attentions[0].shape[-1] == 5 and len(said) == 5
    for n in range(6): keep(f"look@{n}", out.encoder_attentions[n][0, :, :4, :4]); keep(f"back@{n}", out.decoder_attentions[n][0, :, 1:5, 1:5]); keep(f"cross@{n}", out.cross_attentions[n][0, :, 1:5, :4])
    x = None; source = "The pictures were recorded from a trained English to German translator with the same 6 layers and 8 heads (Helsinki-NLP opus-mt, CC BY 4.0)."
elif slug == "u-net":
    CELLS = [(-0.52, 0.42, 0.3), (0.1, 0.55, 0.24), (0.62, 0.3, 0.27), (-0.18, 0.02, 0.26), (0.36, -0.2, 0.25), (-0.66, -0.3, 0.24), (-0.2, -0.58, 0.29), (0.62, -0.68, 0.22)]
    g = torch.linspace(-1, 1, 572); Y, X = torch.meshgrid(-g, g, indexing="ij")
    def draw(cells):
        v = torch.full_like(X, -1.)
        for a, b, r in cells:
            t = torch.atan2(Y - b, X - a); d = torch.hypot(X - a, Y - b) / (r * (1 + 0.12 * torch.sin(3 * t + a * 9) + 0.06 * torch.cos(5 * t + b * 7))); v = torch.maximum(v, torch.where(d < 1, 1 - d, torch.tensor(-1.)))
        body = torch.where(v < 0.16, 0.75, 0.05 + 0.5 * (0.32 - (v - 0.75).abs()).clamp_min(0)); return torch.where(v > 0, body, torch.tensor(-0.38)) + torch.rand_like(X) * 0.12, (v > 0.03).float()
    class UNet(nn.Module):
        def __init__(s, w=8):
            super().__init__(); two = lambda a, b: nn.Sequential(nn.Conv2d(a, b, 3), nn.ReLU(), nn.Conv2d(b, b, 3), nn.ReLU()); c = [w * 2 ** i for i in range(5)]
            s.down = nn.ModuleList([two(1 if i == 0 else c[i - 1], c[i]) for i in range(5)]); s.up = nn.ModuleList([nn.ConvTranspose2d(c[i + 1], c[i], 2, 2) for i in range(4)]); s.join = nn.ModuleList([two(2 * c[i], c[i]) for i in range(4)]); s.out = nn.Conv2d(c[0], 1, 1)
        def forward(s, x):
            kept = []
            for i, d in enumerate(s.down): x = d(x if i == 0 else F.max_pool2d(x, 2)); kept.append(x)
            for i in (3, 2, 1, 0): u = s.up[i](x); m = (kept[i].shape[-1] - u.shape[-1]) // 2; x = s.join[i](torch.cat([kept[i][..., m:m + u.shape[-1], m:m + u.shape[-1]], u], 1)); kept.append(x)
            s.kept = kept; return s.out(x)
    net = UNet(10)
    for m in net.modules():
        if isinstance(m, (nn.Conv2d, nn.ConvTranspose2d)): nn.init.kaiming_normal_(m.weight, nonlinearity="relu"); nn.init.constant_(m.bias, 0.05)
    step = torch.optim.Adam(net.parameters(), 7e-4); rng = np.random.default_rng(0)
    for n in range(110):
        cells = [(a, b, r) for a, b, r in zip(rng.uniform(-.9, .9, 9), rng.uniform(-.9, .9, 9), rng.uniform(.16, .32, 9))]; pic, mask = draw(cells)
        loss = F.binary_cross_entropy_with_logits(net(pic[None, None])[0, 0], mask[92:480, 92:480]); step.zero_grad(); loss.backward(); step.step()
    pic, mask = draw(CELLS); x = pic[None, None]; answer = net(x)[0, 0] > 0; right = mask[92:480, 92:480] > 0.5
    overlap = float((answer & right).sum() / (answer | right).sum()); print("overlap on the example, never trained on:", round(overlap, 3)); assert overlap > 0.8
    for name, m in zip(("d1", "d2", "d3", "d4", "d5", "u4", "u3", "u2", "u1"), net.kept): keep(f"{name}@0", m[0])
    source = "The pictures were recorded from a narrow copy of this network that we trained ourselves, on cells we drew."; x = None
with torch.no_grad():
    if x is not None: top = net(x).softmax(-1)[0].topk(3); names = [(tv.AlexNet_Weights.IMAGENET1K_V1.meta["categories"][i], round(float(p), 2)) for p, i in zip(*top)]; print(names); source = source.replace("GUESS", names[0][0])
sheet = torch.cat(rows, 0).numpy()[..., None]; ink, bone = np.array([27, 26, 24]), np.array([250, 244, 232])
Image.fromarray((ink + (bone - ink) * sheet).round().astype(np.uint8)).save(f"public/seen/{slug}.webp", quality=72, method=6)
file = f"papers/{slug}/play.json"; play = json.load(open(file, encoding="utf8")); play["seen"] = {"rows": order, "from": source, **({"note": note} if note else {})}
with open(file, "w", encoding="utf8", newline="\n") as f: json.dump(play, f, ensure_ascii=False, indent=1); f.write("\n")
print(slug, len(order), "parts")
