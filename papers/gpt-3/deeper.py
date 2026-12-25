import numpy as np
rng = np.random.default_rng(0)

def look_back(x):
    n, size = x.shape
    scores = x @ x.T / np.sqrt(size)
    ahead = np.triu(np.ones((n, n), bool), k=1)      # everything to the right
    scores[ahead] = -np.inf                          # cannot be seen
    weights = np.exp(scores - scores.max(-1, keepdims=True))
    weights /= weights.sum(-1, keepdims=True)
    return weights @ x, weights

words = rng.normal(size=(5, 16))
before, weights = look_back(words)
print(np.round(weights, 2))

words[3] = rng.normal(size=16)                       # change the fourth word
after, _ = look_back(words)
print("changed:", [bool(c) for c in np.abs(after - before).max(-1) > 1e-9])
