import numpy as np
rng = np.random.default_rng(0)
C = 64                                               # pattern maps going in and out

def look(picture, window):                           # slide one window over a picture
    reach = len(window) // 2
    return sum(window[i, j] * np.roll(picture, (i - reach, j - reach), (0, 1))
               for i in range(len(window)) for j in range(len(window)))

dot = np.zeros((15, 15))
dot[7, 7] = 1                                        # one lit dot: where does it spread?
small, big = dot, look(dot, rng.random((7, 7)))      # one 7 x 7 window
for _ in range(3):
    small = look(small, rng.random((3, 3)))          # three 3 x 3 windows in a row
print("three 3 x 3 windows in a row cover", (small > 0).sum(), "dots")
print("one 7 x 7 window covers", (big > 0).sum(), "dots")
three, one = rng.normal(size=(3, C, C, 3, 3)).size, rng.normal(size=(C, C, 7, 7)).size
print(f"numbers to learn: {three} against {one}, {one / three - 1:.0%} more")
