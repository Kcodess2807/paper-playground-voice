import numpy as np
rng = np.random.default_rng(0)
side, P, D = 384, 16, 64                             # photo, piece and list sizes
photo = rng.normal(size=(side, side, 3))             # a grid of coloured dots
photo[-P:, -P:] = photo[:P, :P]                      # far corner copies the near corner

def cut(photo, P):                                   # squares of P dots, each laid flat
    n = photo.shape[0] // P
    return photo.reshape(n, P, n, P, 3).swapaxes(1, 2).reshape(n * n, P * P * 3)

x = cut(photo, P)
print(len(x), "pieces of", x.shape[1], "numbers each")
E = rng.normal(size=(x.shape[1], D)) / np.sqrt(x.shape[1])   # shortens every piece
x_class = rng.normal(size=(1, D))                    # the extra piece for the answer
E_pos = rng.normal(size=(len(x) + 1, D)) / 10        # a note of where each piece sits
z0 = np.vstack([x_class, x @ E]) + E_pos
print("with the answer piece:", z0.shape[0], "rows of", z0.shape[1], "numbers")

scores = z0 @ z0.T / np.sqrt(D)                      # one look: every piece at every piece
look = np.exp(scores - scores.max(-1, keepdims=True))
look = look / look.sum(-1, keepdims=True)            # each row adds up to 1
print(f"corner piece looks {look[1, 1]:.2f} at itself, {look[1, -1]:.2f} at its copy "
      f"in the far corner, {1 - look[1, 1] - look[1, -1]:.2f} at the rest")
