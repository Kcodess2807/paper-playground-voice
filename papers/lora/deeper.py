import numpy as np
rng = np.random.default_rng(0)
size, rank = 64, 4
W0 = rng.normal(size=(size, size))                   # frozen
change = rng.normal(size=(size, 2)) @ rng.normal(size=(2, size)) / 8
goal = W0 + change                                   # the new job

A = rng.normal(size=(rank, size)) / 8                # random at first
B = np.zeros((size, rank))                           # zero, so nothing changes yet
x = rng.normal(size=(size, 500))
print("off by", round(float(np.mean((goal @ x - (W0 + B @ A) @ x) ** 2)), 4))
for step in range(2000):
    miss = (W0 + B @ A - goal) @ x @ x.T / 500
    B, A = B - 0.05 * miss @ A.T, A - 0.05 * B.T @ miss
print("off by", round(float(np.mean((goal @ x - (W0 + B @ A) @ x) ** 2)), 4), "after training")
print("trained", A.size + B.size, "numbers instead of", W0.size)
