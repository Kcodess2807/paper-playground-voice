import numpy as np
rng = np.random.default_rng(0)
ys, xs = np.mgrid[:64, :64]

def sample():                                        # a round cell in a grainy picture
    cy, cx, r = rng.uniform(24, 40, size=2).tolist() + [rng.uniform(12, 20)]
    cell = ((ys - cy) ** 2 + (xs - cx) ** 2 < r ** 2) * 1.0
    return cell + rng.normal(size=cell.shape) * 0.6, cell

def views(picture):                                  # the way down, then grown back
    out = [picture]
    for level in (1, 2, 3):                          # halve the picture three times
        s = 2 ** level
        small = picture.reshape(64 // s, s, 64 // s, s).mean((1, 3))
        out.append(np.kron(small, np.ones((s, s))))  # doubled back to full size
    return np.stack([v.ravel() for v in out] + [np.ones(64 * 64)], axis=1)

(train, truth), (test, answer) = sample(), sample()
kinds = {"sharp view only": [0, 4], "shrunk and grown back": [3, 4],
         "joined by bridges": range(5)}
for name, keep in kinds.items():
    mix = np.linalg.lstsq(views(train)[:, keep], truth.ravel(), rcond=None)[0]   # learn
    wrong = ((views(test)[:, keep] @ mix > 0.5) != answer.ravel()).sum()
    print(f"{name}: {wrong} of {answer.size} dots wrong")
