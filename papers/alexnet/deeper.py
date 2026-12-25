import numpy as np
rng = np.random.default_rng(0)

def relu(x):
    return np.maximum(0, x)                          # the paper's f(x) = max(0, x)

def passed_on(f, x, nudge=1e-4):                     # nudge the input a little:
    return ((f(x + nudge) - f(x - nudge)) / (2 * nudge)).mean()  # how far does f move?

for size in (1, 3, 9):
    x = np.abs(rng.normal(size=100_000)) * size      # inputs above zero, small to large
    print(f"inputs around {size}: tanh passes on {passed_on(np.tanh, x):.2f} of a nudge, "
          f"max(0, x) {passed_on(relu, x):.2f}")
x = -np.abs(rng.normal(size=100_000))                # inputs below zero
print(f"inputs below zero: max(0, x) passes on {passed_on(relu, x):.2f}")
