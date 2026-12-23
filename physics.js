// Dimensionless, fixed-energy scattering. The inverse solvers do not import this file.
(function (root) {
  'use strict';

  const R = 4;
  const PI = Math.PI;
  const fields = {
    gaussian: { name: 'ガウス型', formula: '4 [ (exp(−r²/4) − exp(−4)) / (1 − exp(−4)) ]²' },
    exponential: { name: '指数型', formula: '8 [ (exp(−r/1.5) − exp(−4/1.5)) / (1 − exp(−4/1.5)) ]²' },
    power: { name: '逆二乗型', formula: '[ (16 − r²) / (15r) ]²' },
    broad: { name: '多項式型', formula: '4 (1 − r²/16)⁴' }
  };

  // U and dU/dr are continuous across the edge of the beam.
  function fieldAt(key, r, derivative = false) {
    if (r >= R) return 0;
    let f, df, a, e;
    switch (key) {
      case 'gaussian':
        a = Math.exp(-4);
        e = Math.exp(-r * r / 4);
        f = 2 * (e - a) / (1 - a);
        df = -r * e / (1 - a);
        break;
      case 'exponential':
        a = Math.exp(-R / 1.5);
        e = Math.exp(-r / 1.5);
        f = Math.sqrt(8) * (e - a) / (1 - a);
        df = -Math.sqrt(8) * e / (1.5 * (1 - a));
        break;
      case 'power':
        f = (16 / r - r) / 15;
        df = -(16 / (r * r) + 1) / 15;
        break;
      case 'broad':
        f = 2 * (1 - r * r / 16) ** 2;
        df = -r * (1 - r * r / 16) / 2;
        break;
      default:
        throw new Error('Unknown field');
    }
    return derivative ? 2 * f * df : f * f;
  }

  function closest(key, energy, b) {
    let lo = b, hi = R;
    for (let j = 0; j < 48; j++) {
      const mid = (lo + hi) / 2;
      if (fieldAt(key, mid) / energy + (b / mid) ** 2 > 1) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Gauss-Legendre nodes and weights on [0,1].
  function quadrature(n) {
    const nodes = [];
    for (let i = 1; i <= n; i++) {
      let z = Math.cos(PI * (i - 0.25) / (n + 0.5));
      for (let iter = 0; iter < 12; iter++) {
        let p = 1, q = 0;
        for (let k = 1; k <= n; k++) {
          const next = ((2 * k - 1) * z * p - (k - 1) * q) / k;
          q = p;
          p = next;
        }
        const dp = n * (z * p - q) / (z * z - 1);
        z -= p / dp;
        if (Math.abs(p / dp) < 1e-15) {
          nodes.push([(1 + z) / 2, 1 / ((1 - z * z) * dp * dp)]);
          break;
        }
      }
    }
    return nodes;
  }
  const nodes = quadrature(32);

  function deflection(key, energy, b) {
    if (b <= 0) return PI;
    if (b >= R) return 0;
    const r0 = closest(key, energy, b);
    const width = R - r0;
    // The substitution r=r0+width*t² removes the square-root singularity.
    // The exterior free-flight contribution to the half-angle is asin(b/R).
    let integral = 0;
    for (const [t, weight] of nodes) {
      const r = r0 + width * t * t;
      const radial = 1 - fieldAt(key, r) / energy - (b / r) ** 2;
      integral += weight * 2 * width * t * b / (r * r * Math.sqrt(Math.max(1e-19, radial)));
    }
    return Math.max(0, Math.min(PI, 2 * (Math.acos(b / R) - integral)));
  }

  // Velocity Verlet in time units such that the incoming speed equals 1.
  // This integration is independent of the angular quadrature above.
  function trajectory(key, energy, offset, step = 0.012) {
    let x = -12, y = offset, vx = 1, vy = 0;
    let ax = 0, ay = 0, maxDrift = 0;
    const path = [];
    const total = Math.ceil(27 / step);
    for (let i = 0; i <= total; i++) {
      if (i % 3 === 0) path.push([x, y]);
      vx += ax * step / 2;
      vy += ay * step / 2;
      x += step * vx;
      y += step * vy;
      const r = Math.hypot(x, y);
      const a = -fieldAt(key, r, true) / (2 * energy * r);
      ax = a * x;
      ay = a * y;
      vx += ax * step / 2;
      vy += ay * step / 2;
      maxDrift = Math.max(maxDrift, Math.abs(vx * vx + vy * vy + fieldAt(key, r) / energy - 1));
    }
    return { path, angle: Math.atan2(vy, vx), maxDrift };
  }

  // Only the curved part needs to be stored for the full burst. Outside
  // the support the straight segments can be evaluated analytically.
  function burst(config, data) {
    const size = Math.min(1500, config.count);
    const dt = 0.012, stride = 6, samples = 210, pitch = 2 * samples + 4;
    const paths = new Float32Array(size * pitch);
    for (let i = 0; i < size; i++) {
      const shot = Math.floor((i + 0.5) * config.count / size);
      const at = i * pitch;
      let x = -R, y = data.x[shot] * R * data.sign[shot];
      let vx = 1, vy = 0, ax = 0, ay = 0;
      for (let k = 0; k < samples; k++) {
        paths[at + k * 2] = x;
        paths[at + k * 2 + 1] = y;
        if (k === samples - 1) break;
        for (let j = 0; j < stride; j++) {
          vx += ax * dt / 2; vy += ay * dt / 2;
          x += vx * dt; y += vy * dt;
          const r = Math.sqrt(x*x + y*y);
          const a = -fieldAt(config.key, r, true) / (2 * config.energy * r);
          ax = a * x; ay = a * y;
          vx += ax * dt / 2; vy += ay * dt / 2;
        }
      }
      paths[at + samples * 2] = vx;
      paths[at + samples * 2 + 1] = vy;
      paths[at + samples * 2 + 2] = shot;
    }
    return { paths, size, samples, pitch, dt: stride * dt };
  }

  function random(seed) {
    let value = seed | 0;
    return () => {
      value = (value + 0x6D2B79F5) | 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function experiment({ key, energy, count, noise, seed, stratified }) {
    const rng = random(seed);
    const x = new Float64Array(count), angle = new Float64Array(count);
    const measured = new Float64Array(count), sign = new Int8Array(count);
    const order = Array.from({length: count}, (_, i) => i);
    if (stratified) {
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor((i + 1) * rng());
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    for (let i = 0; i < count; i++) {
      // Uniform incident flux on the disk, uniform b².
      const u = rng();
      x[i] = Math.sqrt(stratified ? (order[i] + u) / count : u);
      sign[i] = rng() < 0.5 ? -1 : 1;
      angle[i] = deflection(key, energy, x[i] * R) / PI;
      const z = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * PI * rng());
      measured[i] = Math.min(1, Math.max(0, angle[i] + noise * z / 180));
    }
    return { x, sign, angle, measured };
  }

  // Include measurements clipped to π in the last bin.
  function angularBins(measured, n = measured.length) {
    const bins = 36, counts = new Uint32Array(bins);
    for (let i = 0; i < n; i++) counts[Math.min(bins-1, Math.floor(bins*measured[i]))]++;
    const result = [];
    let tail = n;
    for (let j = 0; j < bins; j++) {
      const ratio = n ? tail / n : 0;
      result.push({
        lower: j*5, upper: (j+1)*5, count: counts[j], tail,
        density: n ? bins * R * R * counts[j] / n : 0,
        sigma: PI * R * R * ratio, b: R * Math.sqrt(ratio)
      });
      tail -= counts[j];
    }
    return result;
  }

  // Only for grading and plotting after inference.
  function truth(key, energy, segments) {
    const r0 = closest(key, energy, 0);
    const potential = Float64Array.from({length: segments + 1}, (_, i) =>
      fieldAt(key, r0 + (R - r0) * i / segments) / energy);
    const angles = Float64Array.from({length: segments + 1}, (_, i) =>
      deflection(key, energy, R * i / segments) / PI);
    return { r0: r0 / R, potential, angles };
  }

  const api = { R, fields, fieldAt, closest, deflection, trajectory, experiment, truth, burst, angularBins };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Physics = api;
})(globalThis);
