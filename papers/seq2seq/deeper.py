import numpy as np
rng = np.random.default_rng(0)
size = 64
W = np.linalg.qr(rng.normal(size=(size, size)))[0]   # carries the memory forward
words = rng.normal(size=(1000, size)) / 8            # one list of numbers per word

def squeeze(sentence):
    v = np.zeros(size)
    for word in sentence:                            # one word after another
        v = np.tanh(0.9 * W @ v + words[word])
    return v                                         # always 64 numbers

for length in (5, 10, 20, 40):
    a = rng.integers(1000, size=length)
    b = a.copy()
    b[0] = (a[0] + 1) % 1000                         # change only the first word
    gap = np.linalg.norm(squeeze(a) - squeeze(b))
    print(f"{length:2} words: first word counts {gap:.3f}")
