import numpy as np
rng = np.random.default_rng(0)

def softmax(x):
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)

def attention(Q, K, V, scale=True):
    scores = Q @ K.T                                 # how well each pair matches
    if scale:
        scores = scores / np.sqrt(K.shape[-1])
    weights = softmax(scores)                        # each row adds up to 1
    return weights @ V, weights

for size in (4, 64, 512):
    Q, K, V = rng.normal(size=(3, 200, size))        # 200 words
    _, on = attention(Q, K, V)
    _, off = attention(Q, K, V, scale=False)
    print(f"size {size:3}: strongest look {on.max(-1).mean():.2f}, "
          f"without the square root {off.max(-1).mean():.2f}")
