import numpy as np
rng = np.random.default_rng(0)
size, depth = 64, 50

def F(x):                                            # one block: two layers whose
    W1, W2 = rng.normal(size=(2, size, size)) * 0.2 / np.sqrt(size)  # weights are near zero,
    return W2 @ np.maximum(0, W1 @ x)                # as if it had learnt nothing yet

def left(y, x):                                      # how much of x is still in y
    return round(float(y @ x / (x @ x)), 2) + 0      # (+ 0 turns -0.0 into 0.0)

x = rng.normal(size=size)
plain = shortcut = x
for _ in range(depth):
    plain = F(plain)                                 # y = F(x)
    shortcut = F(shortcut) + shortcut                # y = F(x) + x
print(f"after {depth} plain blocks, {left(plain, x)} of the input is left")
print(f"after {depth} blocks with shortcuts, {left(shortcut, x)} of it is left")
