import numpy as np
rng = np.random.default_rng(0)
T = 1000
beta = np.linspace(1e-4, 0.02, T)                    # a little noise at every step
left = np.cumprod(1 - beta)                          # how much of the data is still there
x0 = rng.normal(3, 0.5, size=10_000)                 # the data: numbers close to 3
print("data: mean", round(float(x0.mean()), 2), "spread", round(float(x0.std()), 2))

fit = []                                             # training: guess the noise from x_t
for t in range(T):
    eps = rng.normal(size=x0.size)
    xt = np.sqrt(left[t]) * x0 + np.sqrt(1 - left[t]) * eps
    slope = np.cov(xt, eps)[0, 1] / xt.var(ddof=1)   # the straight line with the
    fit.append((slope, eps.mean() - slope * xt.mean()))  # smallest squared miss
print("after", T, "steps of noise: mean", round(float(xt.mean()), 2),
      "spread", round(float(xt.std()), 2))

x = rng.normal(size=x0.size)                         # start again from pure noise
for t in reversed(range(T)):
    guess = fit[t][0] * x + fit[t][1]                # take out a little of the guess
    x = (x - beta[t] / np.sqrt(1 - left[t]) * guess) / np.sqrt(1 - beta[t])
    x += np.sqrt(beta[t]) * rng.normal(size=x.size) * (t > 0)
print("walked back: mean", round(float(x.mean()), 2), "spread", round(float(x.std()), 2))
