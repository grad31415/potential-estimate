// Inverse problem in units of the beam radius R, energy E and angle π.
// No field family, true impact parameters (in angles-only mode) or reference
// trajectories are needed for the fit.
(function (root) {
  'use strict';
  const M = 160, N = M + 1;
  const vector = (n = N) => new Float64Array(n);
  const grid = f => Float64Array.from({length: N}, (_, i) => f(i / M, i));
  const clamp = v => Math.min(1, Math.max(0, v));
  const dot = (a, b) => {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
    return sum;
  };
  const methods = {
    mlp: 'ニューラルネット（MLP）',
    physics: '物理制約付き NN',
    fourier: 'フーリエ特徴量 NN',
    boost: '勾配ブースティング木',
    ridge: 'RBF リッジ回帰',
    direct: 'Firsov 反転（学習なし）'
  };

  function observations(measured, knownX) {
    const n = measured.length;
    const data = Array.from(measured, (y, i) => ({ y, x: knownX ? knownX[i] : 0 }));
    if (knownX) data.sort((a, b) => a.x - b.x);
    else {
      data.sort((a, b) => b.y - a.y);
      for (let i = 0; i < n; i++) data[i].x = Math.sqrt((i + 0.5) / n);
    }
    return data;
  }

  // Pool adjacent violators, in either direction.
  function isotonic(values, direction = 1) {
    const means = [], sizes = [];
    for (const y of values) {
      means.push(y);
      sizes.push(1);
      let k = means.length - 1;
      while (k && direction * (means[k] - means[k - 1]) < 0) {
        const n = sizes[k - 1] + sizes[k];
        means[k - 1] = (means[k - 1] * sizes[k - 1] + means[k] * sizes[k]) / n;
        sizes[--k] = n;
        means.pop();
        sizes.pop();
      }
    }
    const result = vector(values.length);
    let offset = 0;
    for (let i = 0; i < means.length; i++) {
      result.fill(means[i], offset, offset + sizes[i]);
      offset += sizes[i];
    }
    return result;
  }

  // Exact piecewise-linear quadrature matrices. For Firsov inversion the
  // integrands are g(x)/sqrt(x²-s²). For the forward operator they are
  // 2/π * s*D(x)/(x*sqrt(x²-s²)). g=χ/π and s=b/R.
  const inverse = [], forward = [];
  for (let i = 1; i < M; i++) {
    const a = vector(), h = vector();
    let prevLog = 0, prevRad = 0, prevPhi = 0;
    for (let j = i; j < M; j++) {
      const k = j + 1, log = Math.acosh(k / i);
      const rad = Math.sqrt(k * k - i * i), phi = Math.acos(i / k);
      const dL = log - prevLog, dR = rad - prevRad, dP = phi - prevPhi;
      a[j] += k * dL - dR;
      a[k] += dR - j * dL;
      h[j] += (2 / Math.PI) * (k * dP - i * dL);
      h[k] += (2 / Math.PI) * (i * dL - j * dP);
      prevLog = log;
      prevRad = rad;
      prevPhi = phi;
    }
    inverse.push(a);
    forward.push(h);
  }
  function applyKernel(matrix, values) {
    const result = vector();
    for (let i = 1; i < M; i++) {
      const row = matrix[i - 1];
      let sum = 0;
      for (let j = i; j <= M; j++) sum += row[j] * values[j];
      result[i] = sum;
    }
    return result;
  }
  function scatterFromDensity(d) {
    const g = applyKernel(forward, d);
    g[0] = 1;
    return g;
  }
  function radialProfile(logs, limit) {
    const raw = grid((s, i) => i ? Math.min(1, s * Math.exp(logs[i])) : Math.min(limit, 1));
    // Noisy χ can make r(s) fold. Impose monotonicity of the turning radius.
    const radius = isotonic(raw);
    const potential = grid((s, i) => i ? clamp(1 - (s / radius[i]) ** 2) : 1);
    return { radius, potential };
  }
  function firsov(g) {
    const logs = applyKernel(inverse, g);
    // r(0)/R = 2 exp[∫₀¹ (g(t)-1)dt/t]. Evaluate without log(0).
    let limit = g[1] - 1;
    for (let j = 1; j < M; j++) {
      const slope = g[j + 1] - g[j];
      limit += slope + (g[j] - 1 - j * slope) * Math.log1p(1 / j);
    }
    return radialProfile(logs, 2 * Math.exp(limit));
  }
  function integrateDensity(d) {
    // D(s)=-d log(r/s)/d log(s). Enforcing 0<D<1 gives increasing r.
    const logs = vector();
    for (let j = M - 1; j > 0; j--) {
      const slope = d[j + 1] - d[j];
      logs[j] = logs[j + 1] + slope + (d[j] - j * slope) * Math.log1p(1 / j);
    }
    return radialProfile(logs, Math.exp(logs[1] + d[1] - 1) / M);
  }
  // Choose the same interval for the graph, numerical score and displayed
  // local formula. Equal radii can occur after the monotonic projection.
  function interval(radius, r) {
    let a = 0, b = M;
    while (a + 1 < b) {
      const mid = (a + b) >>> 1;
      if (radius[mid] <= r) a = mid;
      else b = mid;
    }
    return a;
  }
  function atRadius(profile, r) {
    const { radius, potential } = profile;
    if (r <= radius[0]) return 1;
    if (r >= 1) return 0;
    const a = interval(radius, r), b = a+1;
    return potential[a] + (potential[b] - potential[a]) * (r - radius[a]) / (radius[b] - radius[a]);
  }

  // Every observation contributes to two neighboring grid nodes. The exact
  // MSE for any linearly interpolated prediction is a tridiagonal quadratic.
  function objective(data) {
    const diag = vector(), off = vector(), rhs = vector(), n = data.length;
    let yy = 0;
    for (const { x, y } of data) {
      const i = Math.min(M - 1, Math.floor(x * M));
      const b = x * M - i, a = 1 - b;
      diag[i] += a * a / n;
      diag[i + 1] += b * b / n;
      off[i] += a * b / n;
      rhs[i] += a * y / n;
      rhs[i + 1] += b * y / n;
      yy += y * y / n;
    }
    function multiply(g) {
      return grid((_, i) => diag[i] * g[i] +
        (i ? off[i - 1] * g[i - 1] : 0) + (i < M ? off[i] * g[i + 1] : 0));
    }
    function assess(g) {
      const ag = multiply(g);
      const gradient = ag.map((v, i) => 2 * (v - rhs[i]));
      return { loss: Math.max(0, yy + dot(g, ag) - 2 * dot(g, rhs)), gradient };
    }
    return { multiply, assess, rhs, mass: multiply(grid(() => 1)) };
  }
  function finalize(g, fun, trace, density) {
    const angles = density ? g : isotonic(g.map(clamp), -1);
    const profile = density ? integrateDensity(density) : firsov(angles);
    return { ...profile, angles, loss: fun.assess(g).loss, trace };
  }

  function empirical(data) {
    const points = [{x:0, y:1}, ...data, {x:1, y:0}];
    let i = 0;
    return grid(x => {
      if (!x || x === 1) return 1 - x;
      while (points[i + 1].x <= x) i++;
      const a = points[i], b = points[i + 1];
      return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
    });
  }

  // Ridge in a Gaussian radial basis. Conjugate gradients solve the
  // symmetric positive-definite normal equations.
  function ridge(fun) {
    const k = 20, lambda = 1e-5;
    const basis = Array.from({length: k}, (_, j) =>
      grid(x => 4 * x * (1 - x) * Math.exp(-0.5 * ((x - j / (k - 1)) / 0.078) ** 2)));
    const base = grid(x => 1 - x);
    const rhs = fun.assess(base).gradient;
    const matrix = basis.map((b, i) => {
      const ab = fun.multiply(b);
      return basis.map((v, j) => dot(ab, v) + (i === j ? lambda : 0));
    });
    const w = vector(k), residual = Float64Array.from(basis, b => -dot(b, rhs) / 2);
    const p = residual.slice(), frames = [];
    let prev = dot(residual, residual);
    for (let iter = 0; iter <= 60; iter++) {
      const g = base.slice();
      for (let j = 0; j < k; j++)
        for (let i = 1; i < M; i++) g[i] += w[j] * basis[j][i];
      frames.push(finalize(g, fun, { weights: w.slice(), norm: Math.sqrt(prev) }));
      if (prev < 1e-21) break;
      const ap = Float64Array.from(matrix, row => dot(row, p));
      const alpha = prev / dot(p, ap);
      for (let j = 0; j < k; j++) {
        w[j] += alpha * p[j];
        residual[j] -= alpha * ap[j];
      }
      const next = dot(residual, residual);
      for (let j = 0; j < k; j++) p[j] = residual[j] + p[j] * next / prev;
      prev = next;
    }
    return frames;
  }

  // A depth-three CART weak learner, fitting the mass-normalized negative
  // gradient of the data loss. Each leaf is an interval in b/R.
  function boost(fun) {
    const g = grid(x => 1 - x), frames = [finalize(g.slice(), fun, { leaves: [] })];
    for (let iter = 0; iter < 80; iter++) {
      const grad = fun.assess(g).gradient, leaves = [];
      function split(lo, hi, level) {
        let sum = 0, mass = 0;
        for (let i = lo; i < hi; i++) { sum -= grad[i] / 2; mass += fun.mass[i]; }
        let left = 0, weight = 0, best = sum * sum / (mass || 1), cut = -1;
        if (level < 3) {
          for (let j = lo; j < hi - 1; j++) {
            left -= grad[j] / 2;
            weight += fun.mass[j];
            if (weight < 1e-9 || mass - weight < 1e-9) continue;
            const score = left * left / weight + (sum - left) ** 2 / (mass - weight);
            if (score > best + 1e-16) { best = score; cut = j + 1; }
          }
        }
        if (cut > 0) {
          split(lo, cut, level + 1);
          split(cut, hi, level + 1);
        } else {
          const value = sum / (mass || 1);
          leaves.push({ lo, hi, value });
          for (let i = lo; i < hi; i++) g[i] += 0.18 * value;
        }
      }
      split(1, M, 0);
      frames.push(finalize(g.slice(), fun, { leaves }));
    }
    return frames;
  }

  // A small, fully differentiable network. The full training history includes
  // a real activation probe and the gradient of every weight and bias.
  function network(method, fun) {
    const physical = method === 'physics', fourier = method === 'fourier';
    const inputs = fourier ? 5 : 1, h1 = 10, h2 = 8;
    const dims = [inputs, h1, h2, 1];
    const l2 = (inputs + 1) * h1, out = l2 + (h1 + 1) * h2;
    const w = vector(out + h2 + 1);
    let seed = 1597;
    for (let layer = 0, at = 0; layer < 3; layer++) {
      const rows = dims[layer + 1], cols = dims[layer];
      const scale = Math.sqrt(6 / (rows + cols)) * (layer === 2 ? 0.15 : 1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          w[at++] = scale * (seed / 2147483648 - 1);
        }
        // Place first-layer tanh transitions across the incident disk. This
        // also resolves sharp bends near small b without a field-specific prior.
        if (!layer && !fourier) {
          w[at - 1] = (physical ? 5 : 3) * (r % 2 ? 1 : -1);
          w[at] = -w[at - 1] * (2 * r / (rows - 1) - 1);
        }
        at++; // bias
      }
    }
    const features = Array.from({length: N}, (_, i) => {
      const x = i / M, a = 2 * Math.PI * x;
      return fourier ? [2*x-1, Math.cos(a), Math.sin(a), Math.cos(2*a), Math.sin(2*a)] : [2*x-1];
    });
    const a1 = vector(N * h1), a2 = vector(N * h2);
    function evaluate(record = false) {
      const d = vector(), raw = vector();
      d[0] = raw[0] = 1;
      for (let i = 1; i < M; i++) {
        const x = i / M;
        for (let j = 0; j < h1; j++) {
          const at = j * (inputs + 1);
          let sum = w[at + inputs];
          for (let k = 0; k < inputs; k++) sum += w[at + k] * features[i][k];
          a1[i * h1 + j] = Math.tanh(sum);
        }
        for (let j = 0; j < h2; j++) {
          const at = l2 + j * (h1 + 1);
          let sum = w[at + h1];
          for (let k = 0; k < h1; k++) sum += w[at + k] * a1[i * h1 + k];
          a2[i * h2 + j] = Math.tanh(sum);
        }
        let f = w[out + h2];
        for (let j = 0; j < h2; j++) f += w[out + j] * a2[i * h2 + j];
        if (physical) d[i] = (1 - x*x) / (1 - x*x + x*x * Math.exp(3 * f));
        else raw[i] = 1 - x + 4 * x * (1 - x) * f;
      }
      const g = physical ? scatterFromDensity(d) : raw;
      const { loss, gradient } = fun.assess(g);
      let dy = gradient;
      if (physical) {
        // Backpropagate through the scattering integral with its transpose.
        dy = vector();
        for (let j = 1; j < M; j++) {
          const row = forward[j - 1];
          for (let i = j; i < M; i++) dy[i] += gradient[j] * row[i];
        }
      }
      const dw = vector(w.length), back1 = vector(h1);
      for (let i = 1; i < M; i++) {
        const x = i / M;
        const df = dy[i] * (physical ? -3 * d[i] * (1 - d[i]) : 4 * x * (1 - x));
        back1.fill(0);
        dw[out + h2] += df;
        for (let j = 0; j < h2; j++) {
          const h = a2[i * h2 + j], at = l2 + j * (h1 + 1);
          dw[out + j] += df * h;
          const dz = df * w[out + j] * (1 - h * h);
          dw[at + h1] += dz;
          for (let k = 0; k < h1; k++) {
            dw[at + k] += dz * a1[i * h1 + k];
            back1[k] += dz * w[at + k];
          }
        }
        for (let j = 0; j < h1; j++) {
          const h = a1[i * h1 + j], at = j * (inputs + 1);
          const dz = back1[j] * (1 - h * h);
          dw[at + inputs] += dz;
          for (let k = 0; k < inputs; k++) dw[at + k] += dz * features[i][k];
        }
      }
      const result = { loss, dw };
      if (record) {
        const i = M / 2;
        const activations = [features[i], a1.slice(i * h1, (i + 1) * h1),
          a2.slice(i * h2, (i + 1) * h2), [physical ? d[i] : raw[i]]];
        const trace = { dims, activations, weights: w.slice(), gradients: dw, norm: Math.sqrt(dot(dw, dw)) };
        result.frame = finalize(g, fun, trace, physical ? d : null);
      }
      return result;
    }
    return { w, evaluate };
  }

  function adam(method, fun, epochs) {
    const { w, evaluate } = network(method, fun);
    const m = vector(w.length), v = vector(w.length), frames = [];
    const rate = method === 'physics' ? 0.05 : method === 'mlp' ? 0.024 : 0.012;
    for (let e = 0; e <= epochs; e++) {
      const { dw, frame } = evaluate(true);
      frames.push(frame);
      if (e === epochs) break;
      const lr = rate * (0.12 + 0.88 * Math.cos(Math.PI * e / (2 * epochs)) ** 2);
      const bc1 = 1 - 0.9 ** (e + 1), bc2 = 1 - 0.999 ** (e + 1);
      for (let k = 0; k < w.length; k++) {
        m[k] = 0.9 * m[k] + 0.1 * dw[k];
        v[k] = 0.999 * v[k] + 0.001 * dw[k] ** 2;
        w[k] -= lr * (m[k] / bc1) / (Math.sqrt(v[k] / bc2) + 1e-8);
      }
    }
    return frames;
  }

  function solve(measured, knownX, method, epochs = 200) {
    const data = observations(measured, knownX);
    const fun = objective(data);
    if (method === 'ridge') return ridge(fun);
    if (method === 'boost') return boost(fun);
    if (method === 'direct') {
      // Replay an actual sequence of growing samples, not fictitious epochs.
      const frames = [], steps = Math.min(32, data.length);
      for (let i = 1; i <= steps; i++) {
        const used = Math.ceil(i * data.length / steps);
        const subset = used === data.length ? data :
          observations(measured.slice(0, used), knownX?.slice(0, used));
        frames.push(finalize(empirical(subset), objective(subset), { used }));
      }
      return frames;
    }
    if (!['mlp', 'fourier', 'physics'].includes(method)) throw new Error('Unknown method');
    return adam(method, fun, epochs);
  }

  function score(frame, truth) {
    // Compare on the same physical radii for every estimator. If a predicted
    // threshold is too large, use min(U/E,1)=1 there for scoring only.
    let error = 0, norm = 0, angleError = 0;
    for (let i = 0; i <= M; i++) {
      const weight = (i === 0 || i === M) ? 0.5 : 1;
      const r = truth.r0 + (1 - truth.r0) * i / M;
      error += weight * (atRadius(frame, r) - truth.potential[i]) ** 2;
      norm += weight * truth.potential[i] ** 2;
      angleError += weight * (frame.angles[i] - truth.angles[i]) ** 2;
    }
    return {
      relative: 100 * Math.sqrt(error / norm),
      rmse: Math.sqrt(error / M),
      angle: 180 * Math.sqrt(angleError / M),
      threshold: frame.radius[0] - truth.r0
    };
  }

  const api = { M, methods, observations, solve, score, atRadius, interval, firsov, integrateDensity,
    scatterFromDensity, objective, network, isotonic };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Inverse = api;
})(globalThis);
