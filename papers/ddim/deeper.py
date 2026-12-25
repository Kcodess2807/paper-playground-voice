import numpy as np
rng = np.random.default_rng(0)
T = 1000
alpha = np.append(1, np.cumprod(1 - np.linspace(1e-4, 0.02, T)))  # data left at each step

def guess(x, a):                                     # the best noise guess when the data
    return np.sqrt(1 - a) * (x - np.sqrt(a) * 3) / (0.25 * a + 1 - a)  # is 3, spread 0.5

def walk(x, steps, fresh):                           # from pure noise back to data
    stops = np.linspace(T, 0, steps + 1).round().astype(int)
    for a, b in zip(alpha[stops[:-1]], alpha[stops[1:]]):
        noise = guess(x, a)
        clean = (x - np.sqrt(1 - a) * noise) / np.sqrt(a)       # the predicted data
        s = fresh * np.sqrt((1 - b) / (1 - a) * (1 - a / b))    # size of the fresh noise
        x = np.sqrt(b) * clean + np.sqrt(1 - b - s * s) * noise + s * rng.normal(size=x.size)
    return x

start = rng.normal(size=10_000)
for steps, fresh in ((1000, 1), (50, 1), (50, 0)):
    x = walk(start, steps, fresh)
    print(f"{steps} steps, {'with' if fresh else 'no'} fresh noise: "
          f"mean {x.mean():.2f}, spread {x.std():.2f}")
again = [np.abs(walk(start, 50, fresh) - walk(start, 50, fresh)).mean() for fresh in (0, 1)]
print(f"same start twice: ends {again[0]:.2f} apart, with fresh noise {again[1]:.2f}")
