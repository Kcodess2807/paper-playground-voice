import numpy as np
rng = np.random.default_rng(0)
taste = np.array([2.0, -1.0, 0.5])                   # what people like, hidden from the model

def pairs(n):
    a, b = rng.normal(size=(2, n, 3))                # two answers, three traits each
    likes_a = rng.random(n) < 1 / (1 + np.exp(-(a - b) @ taste))
    return np.where(likes_a[:, None], a - b, b - a)  # the preferred one minus the other

reward, lessons = np.zeros(3), pairs(2000)
for step in range(500):
    p = 1 / (1 + np.exp(-lessons @ reward))          # chance it picks the same one
    reward += 0.5 * ((1 - p)[:, None] * lessons).mean(0)

print("learned taste:", np.round(reward, 2))
print(f"agrees with people on {np.mean(pairs(10_000) @ reward > 0):.0%} of new pairs")
print(f"the true taste agrees on {np.mean(pairs(10_000) @ taste > 0):.0%}")
