import numpy as np
rng = np.random.default_rng(0)
z = rng.normal(size=(32, 32, 4))                     # the squeezed, noisy picture

def patchify(z, p):                                  # cut it into squares p dots wide
    n = z.shape[0] // p
    return z.reshape(n, p, n, p, -1).swapaxes(1, 2).reshape(n * n, -1)

def unpatchify(pieces, p):                           # lay the squares back in place
    n = int(np.sqrt(len(pieces)))
    return pieces.reshape(n, n, p, p, -1).swapaxes(1, 2).reshape(n * p, n * p, -1)

for p in (8, 4, 2):
    pieces = patchify(z, p)
    assert np.array_equal(unpatchify(pieces, p), z)  # nothing was lost by cutting
    looks = pieces @ pieces.T                        # every piece meets every piece
    print(f"squares {p} wide: {len(pieces)} pieces of {pieces.shape[1]} numbers, "
          f"{looks.size} pairs to compare")
