import numpy as np
from numpy.lib.stride_tricks import sliding_window_view as windows
rng = np.random.default_rng(0)
C, side = 96, 14                                     # 96 layers, each 14 dots across

def block(x, d, W1, W2):
    pad = d.shape[0] // 2                            # each layer has its own window
    seen = windows(np.pad(x, ((pad, pad), (pad, pad), (0, 0))), d.shape[:2], axis=(0, 1))
    h = np.einsum("ijckl,klc->ijc", seen, d)
    h = (h - h.mean(-1, keepdims=True)) / h.std(-1, keepdims=True)   # LN
    h = h @ W1                                       # mix the layers, four times wider
    h = h * 0.5 * (1 + np.tanh(0.8 * (h + 0.045 * h ** 3)))          # GELU, near enough
    return x + h @ W2                                # narrow again, add what came in

x = rng.normal(size=(side, side, C))
nudged = x.copy(); nudged[7, 7] += 1                 # change one dot in the middle
W1, W2 = rng.normal(size=(C, 4 * C)) / 10, rng.normal(size=(4 * C, C)) / 20
for k in (3, 7, 11):
    d = rng.normal(size=(k, k, C)) / k
    felt = np.abs(block(nudged, d, W1, W2) - block(x, d, W1, W2)).max(-1) > 1e-9
    print(f"window {k:2}: the change reaches {felt.sum():3} dots, "
          f"{d.size + W1.size + W2.size} numbers to learn")
print("an ordinary window 7 wide, not one per layer:", 7 * 7 * C * C, "numbers on its own")
