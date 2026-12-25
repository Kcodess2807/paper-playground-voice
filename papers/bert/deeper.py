import numpy as np
rng = np.random.default_rng(0)
MASK, VOCAB = 103, 30_000

def hide(tokens):
    tokens = tokens.copy()
    chosen = rng.random(len(tokens)) < 0.15          # 15% become questions
    dice = rng.random(len(tokens))
    masked = chosen & (dice < 0.8)                   # most are hidden
    swapped = chosen & (dice >= 0.8) & (dice < 0.9)  # some become a random word
    tokens[masked] = MASK
    tokens[swapped] = rng.integers(VOCAB, size=swapped.sum())
    return tokens, chosen, masked, swapped           # the rest stay as they were

text = rng.integers(1000, VOCAB, size=100_000)
_, chosen, masked, swapped = hide(text)
print("questions:", chosen.sum(), "of", len(text))
print("hidden:", masked.sum(), " swapped:", swapped.sum(),
      " left alone:", (chosen & ~masked & ~swapped).sum())
