"""Shrinks a real translation model with the paper's design until a phone can run it: python scripts/shrink-translator.py FOLDER

FOLDER is huggingface.co/Helsinki-NLP/opus-mt-en-de (CC BY 4.0), with model.safetensors, config.json, vocab.json and source.spm.
Every table is cut into rows of 32 numbers. Each number becomes one of 15 steps (4 bits), and each row of 32 keeps its own size.
Writes public/live/translator.bin and translator.json, and tests/translator.json with what the shrunken model says when PyTorch runs it.
"""
import json, sys
import numpy as np, torch, sentencepiece as spm
from safetensors.torch import load_file
from transformers import MarianConfig, MarianMTModel

D = sys.argv[1]; torch.set_num_threads(6); G = 32
vocab = json.load(open(f"{D}/vocab.json", encoding="utf8")); config = MarianConfig(**json.load(open(f"{D}/config.json"))); config._attn_implementation = "eager"
full = {k: v.float() for k, v in load_file(f"{D}/model.safetensors").items()}
words = [""] * config.vocab_size
for w, i in vocab.items(): words[i] = w

def shrink(t):
    """Steps from -7 to 7, and the size of a step for each row of 32. A slightly smaller step often fits better, so a few are tried."""
    x = t.reshape(-1, G); top = x.abs().amax(1, keepdim=True).clamp(min=1e-8); best = torch.full_like(top, 1e9); keep, size = torch.zeros_like(x), top.clone()
    for f in (1, .93, .86, .79, .72):
        s = top * f / 7; q = (x / s).round().clamp(-7, 7); e = ((q * s - x) ** 2).sum(1, keepdim=True); b = e < best
        best = torch.where(b, e, best); keep = torch.where(b, q, keep); size = torch.where(b, s, size)
    return keep, size
blob, table, small = bytearray(), {}, {}
def add(name, raw): 
    blob.extend(b"\0" * (-len(blob) % 16)); table[name] = len(blob); blob.extend(raw)
for name, t in full.items():
    if "embed_positions" in name or name in ("model.encoder.embed_tokens.weight", "model.decoder.embed_tokens.weight", "lm_head.weight"): continue
    short = name.replace("model.", "").replace("encoder.layers.", "e").replace("decoder.layers.", "d").replace("encoder_attn", "cross").replace("self_attn", "self")
    if t.dim() == 2 and t.shape[1] % G == 0:
        q, s = shrink(t); half = s.half().float(); small[name] = (q * half).reshape(t.shape); n = (q + 8).to(torch.uint8).numpy()
        add(short, (n[:, :16] | (n[:, 16:] << 4)).tobytes()); add(short + "/size", half.half().numpy().tobytes())
    else: small[name] = t; add(short, t.numpy().astype(np.float32).tobytes())
sp = spm.SentencePieceProcessor(model_file=f"{D}/source.spm"); score = {vocab[sp.id_to_piece(i)]: round(sp.get_score(i), 3) for i in range(sp.get_piece_size()) if sp.id_to_piece(i) in vocab and not sp.is_control(i) and not sp.is_unknown(i)}
open("public/live/translator.bin", "wb").write(blob)
json.dump({"words": words, "score": [score.get(i, 0) for i in range(len(words))], "table": table}, open("public/live/translator.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))

net = MarianMTModel(config).eval(); net.load_state_dict(small, strict=False); net.model.shared.weight.data = small["model.shared.weight"]; net.tie_weights()
off = []
def hook(kind, layer):
    def f(m, a):
        x = a[0].clone()
        for h in off:
            if h // 48 == kind and h % 48 // 8 == layer: x[..., h % 8 * 64:h % 8 * 64 + 64] = 0
        return (x,)
    return f
for i in range(6):
    net.model.encoder.layers[i].self_attn.out_proj.register_forward_pre_hook(hook(0, i)); net.model.decoder.layers[i].encoder_attn.out_proj.register_forward_pre_hook(hook(1, i)); net.model.decoder.layers[i].self_attn.out_proj.register_forward_pre_hook(hook(2, i))
cases = []
for text, gone in [("The animal didn't cross the street because it was too tired.", []), ("The animal didn't cross the street because it was too tired.", [40, 61, 143]), ("The cat drank the milk because it was hungry.", list(range(48, 96))), ("Yesterday I bought a new car, but it is already broken!", []), ("Zoë’s  café costs £3.50", []), ("I sat by the bank of the river.", list(range(0, 48, 2)))]:
    off[:] = gone; ids = [vocab.get(p, vocab["<unk>"]) for p in sp.encode(text, out_type=str)] + [0]; out = [config.decoder_start_token_id]; sure = []
    with torch.no_grad():
        for _ in range(30):
            r = net(input_ids=torch.tensor([ids]), decoder_input_ids=torch.tensor([out]), output_attentions=True); l = r.logits[0, -1]; l[config.pad_token_id] = -1e9; p = l.softmax(0); out.append(int(p.argmax())); sure.append(round(float(p.max()), 4))
            if out[-1] == 0: break
    cases.append({"text": text, "off": gone, "ids": ids, "out": out[1:], "sure": sure, "look": [round(float(x), 4) for x in r.encoder_attentions[2][0, 3, 1]], "check": [round(float(x), 4) for x in r.cross_attentions[4][0, 5, -1]]}); print("".join(words[i] for i in out[1:]).replace("▁", " "))
json.dump(cases, open("tests/translator.json", "w", encoding="utf8"), ensure_ascii=False); print(len(blob) / 1e6, "MB")
