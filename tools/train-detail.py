"""Fit a scale-invariant midpoint residual, using NumPy only. No scene data."""
import numpy as np

rng = np.random.default_rng(4201)


def samples(n):
    # Anti-aliased silhouettes, caustic lines, and oscillatory highlights.
    offset = rng.uniform(-1.8, 1.8, (n, 1))
    width = rng.uniform(.28, 1.25, (n, 1))
    z = np.array([-1.5, -.5, .5, 1.5, 0])[None, :, None]
    x = z + np.linspace(-.45, .45, 10)
    x = x + offset[:, None]
    s = width[:, None]
    profiles = np.where(np.arange(n)[:, None, None] % 3 == 0,
                        .5 + .5 * np.tanh(1.8 * x / s),
                        np.exp(-.5 * (x / s)**2))
    profiles[1::3] = .5 + .5 * np.sin(x[1::3] * s[1::3] * 1.92)
    low = profiles[:, :4].mean(axis=2)
    a, b, c, d = low.T
    target = profiles[:, 4, 2:8].mean(axis=1) - (b + c) / 2
    k = (b - a) - (d - c)
    return np.stack([k, abs(c - b), abs(b - a + d - c)], axis=1), target


# Shared weights across polarity. The odd output preserves DC and linear ramps.
x, y = samples(24000)
x = np.concatenate([x, x * [-1, 1, 1]])
w = rng.normal(0, .36, (3, 6))
v = rng.normal(0, .12, 6)
m, s = np.zeros(24), np.zeros(24)
for step in range(1, 2401):
    idx = rng.integers(0, len(y), 512)
    inputs = x[np.r_[idx, idx + len(y)]]
    hidden = np.maximum(0, inputs @ w)
    diff = hidden[:512] - hidden[512:]
    err = (diff @ v - y[idx]) / 512
    dh = np.outer(np.r_[err, -err], v) * (hidden > 0)
    grad = np.r_[(inputs.T @ dh).ravel(), diff.T @ err]
    m = .9 * m + .1 * grad
    s = .999 * s + .001 * grad**2
    update = .003 * m / (np.sqrt(s) + 1e-8)
    w -= update[:18].reshape(w.shape)
    v -= update[18:]
x, y = samples(12000)
pred = (np.maximum(0, x @ w) - np.maximum(0, (x * [-1, 1, 1]) @ w)) @ v
print('Held-out midpoint RMSE for bilinear, Catmull-Rom, network')
print([float(np.mean((y - t)**2)**.5) for t in (0, x[:, 0]/16, pred)])
print(np.c_[w.T, v].round(7).tolist())
