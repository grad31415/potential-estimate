# ScatterLab | Inverse Scattering Simulator

**[Open in English](https://grad31415.github.io/potential-estimate/#lang=en)** · **[日本語で実験を始める](https://grad31415.github.io/potential-estimate/#lang=ja)** · [日本語の解説](README.md)

How much of a potential can you recover from the angles of scattered particles? ScatterLab explores Problem 7 in §18 of Landau and Lifshitz’s *Mechanics* using finite samples. Your browser computes the trajectories, fits the models and scores the results. The default experiment uses 1,000 particles. You do not need an account or a GPU.

Choose **日本語** or **English** in the header. Switching preserves the sample, playback position, selected radius and method comparisons. Japanese is the default. If browser storage is available, ScatterLab remembers the language you choose. A language specified in a shared link takes priority.

## Try an experiment

1. Choose a particle count and a true potential. Select **Run experiment**. The gold probe lets you vary the impact parameter $b$ independently of the sample.
2. Compare **Histogram** with **Deflection**. In **Angles only**, the fit infers $b$ from the angle ranks. Switch to **Angles + b** to use the measured impact parameters of the same particles.
3. Drag the **Training** slider to compare the initial and final curves. Open the detail view to inspect the gradient and parameter update in each layer.
4. In **Final results**, enter a radius $r$ or tap the plot to compare $U(r)$, $\hat U(r)$ and $\hat U(r)-U(r)$ in energy units. The local equation interpolates between two estimates. Its displayed coefficients are rounded. Expand **Compare values by radius** to see nine sample radii and download the complete curve.
5. Select **Compare all** to score six methods on the same sample. Select any method in the table to see its results.
6. Use **Advanced** to adjust energy, angular noise, sampling, seed and training epochs. The same settings and seed reproduce the sample. Change the seed to draw a new sample.

Compare [100 particles](https://grad31415.github.io/potential-estimate/#lang=en&count=100) with [10,000 particles](https://grad31415.github.io/potential-estimate/#lang=en&count=10000), or try [1,000 particles with measured impact parameters, 2° noise and a physics-constrained network](https://grad31415.github.io/potential-estimate/#lang=en&count=1000&mode=paired&noise=2&method=physics). **Copy experiment link** shares the settings and display language.

## The physical model

Independent nonrelativistic particles of mass $m$ scatter elastically in a fixed spherically symmetric repulsive potential $U(r)$. Their incident energy $E=mv_\infty^2/2$ is constant throughout a run. Length and energy use arbitrary units. The interaction radius $R=4$ is known. All models set $U(r)=0$ for $r\ge R$.

| Family | $U(r)$ for $0\le r<R$ |
|---|---|
| Gaussian | $4[(e^{-r^2/4}-e^{-4})/(1-e^{-4})]^2$ |
| Exponential | $8[(e^{-r/1.5}-e^{-4/1.5})/(1-e^{-4/1.5})]^2$ |
| Inverse square | $[(16-r^2)/(15r)]^2$ (diverges at the origin) |
| Polynomial | $4(1-r^2/16)^4$ |

The incident beam is uniform over a disk of radius $R$. Random sampling uses $b=R\sqrt{u}$ for uniform $u$ in the unit interval. Stratified sampling divides this interval into $N$ equal parts and draws one point from each. The display overlays individual scattering planes and assigns a random sign to each trajectory.

The code finds the turning point $r_t$ by solving $1-U(r_t)/E-b^2/r_t^2=0$. It then evaluates the scattering angle for each particle.

$$
\chi(b)=2\arccos(b/R)-2\int_{r_t}^{R}
\frac{b\,dr}{r^2\sqrt{1-U(r)/E-b^2/r^2}} .
$$

The substitution $r=r_t+(R-r_t)t^2$ removes the endpoint singularity for 32-point Gauss–Legendre quadrature. Optional independent Gaussian noise is added to each angle before clipping it to $[0,\pi]$.

For the animation, a separate velocity Verlet integrator solves the equations of motion. The display shows up to 1,500 moving particles and 34 static trajectories. The deflection plot shows at most 4,000 observations. **The fit uses the entire sample of 10 to 50,000 particles.** Playback speed is adjustable.

## The inverse problem

### Relating the angle distribution to the impact parameter

**Angles only** assumes that $\chi(b)$ decreases monotonically. Particles scattered by at least $\chi$ occupy a disk of radius $b(\chi)$ in the incident beam. After integration over the azimuth, the cumulative cross section is

$$
\int_\chi^\pi \frac{d\sigma}{d\theta}\,d\theta=\pi b(\chi)^2 .
$$

The $k$-th largest measured angle receives $b_k=R\sqrt{(k-1/2)/N}$. Noise can reorder the angles. If the experiment also measures each impact parameter, **Angles + b** uses those paired observations directly.

In **Histogram**, tap a bar or change the threshold. If $n$ of $N$ particles are in the green bars, then $\sigma\approx\pi R^2n/N$ and $b\approx R\sqrt{n/N}$. The histogram uses 5° bins. The regression uses individual angles.

### Firsov inversion and the physics-constrained neural network

With $s=r\sqrt{1-U(r)/E}$, the inversion formula becomes

$$
A(s)=\frac{1}{\pi}\int_s^R\frac{\chi(b)}{\sqrt{b^2-s^2}}\,db,
\qquad r=s e^{A(s)},\qquad U(r)/E=1-e^{-2A(s)} .
$$

The angle is piecewise linear on the grid. Each interval is integrated analytically. At $s=0$ the limiting expression is $r_0=2R\exp[\int_0^R(\chi(b)/\pi-1)\,db/b]$. The regression curve has fixed endpoints and is projected onto nonincreasing values in $[0,\pi]$. Isotonic regression restores monotonicity when finite-sample fluctuations make $r(s)$ fold back on itself.

The physics-constrained network learns $D(s)=-dA/d\log s$ directly. With $t=s/R$ it uses

$$
D(s)=\frac{1-t^2}{1-t^2+t^2\exp(3f_\theta(t))},
\qquad
\chi(b)=2b\int_b^R\frac{D(s)}{s\sqrt{s^2-b^2}}\,ds .
$$

For $0<s<R$, the constraint $0<D<1$ makes $r(s)$ increase and $U$ decrease. Gradients of the angle loss pass through the scattering integral. The recovered potential follows from $A(s)=\int_s^R D(q)\,dq/q$. This model imposes no separate monotonicity constraint on the predicted angles.

### Methods and visualizations

| Method | Computation | Display |
|---|---|---|
| Firsov inversion | Linear interpolation of observations followed by classical inversion, without training | Deflection as the sample grows |
| RBF ridge regression | Conjugate gradient solver for 20 Gaussian basis functions with L² regularization | Coefficients and residual norm |
| Gradient-boosted trees | 80 trees of depth at most 3, learning rate 0.18 | Sign and interval of each leaf correction |
| Neural network (MLP) | Two tanh hidden layers with 10 and 8 units | Forward pass, backpropagation and updates |
| Fourier feature NN | MLP with sine and cosine features spanning one and two cycles | Signal flow from the Fourier features |
| Physics-constrained NN | Radial transformation fitted through the scattering integral | Gradients through the integral and layer updates |

For RBF, MLP and Fourier features, $x=b/R$ and $\hat\chi/\pi=1-x+4x(1-x)f(x)$ fix the known angles at the center and edge of the beam. The network input coordinate is scaled to $2x-1$. The physics-constrained model uses $x=s/R$. Neural networks use full-batch Adam. Piecewise linear interpolation lets the code express mean squared error as a tridiagonal quadratic form, incorporating the entire sample at each step.

The simulator saves computed states for inspection and replay. Node colors reflect activations at $x=0.5$. Line intensity shows the magnitude of the weight in the forward pass or its gradient during backpropagation, normalized within each layer. Moving dots indicate the direction of information flow.

## Interpreting the errors

The simulator uses the true potential to generate observations and score the estimates. The estimator receives no information about the true potential family or its parameters.

- **Training loss** is the mean squared error in $\chi/\pi$ relative to observations before monotonicity correction.
- **Relative L² error** is $100\lVert\hat U-U\rVert_2/\lVert U\rVert_2$ percent. **U/E RMSE** is the root mean square error of the potential divided by the incident energy. Both use the trapezoidal rule over 160 equal intervals from the true $r_0$ to $R$. If the estimated turning radius exceeds the true one, scoring alone fills the gap with $\hat U/E=1$.
- **Angle RMSE** compares the fitted deflection with independently computed, noise-free values at 161 equally spaced values of $b$ in $[0,R]$. The display uses degrees.

**Limits.** Even head-on particles at this energy cannot enter the hatched region inside the radius where $U(r_0)=E$. This experiment assumes a known finite range, repulsion and a one-to-one deflection function for inference from angles alone.

### Example benchmark

The table shows the median relative L² error in percent for seeds 1 through 20. Each method uses the same 20 samples of a Gaussian potential with $E=1$, random sampling and 200 epochs for neural networks.

| Measurements | Particles | Noise | MLP | Physics NN | Fourier | Trees | RBF | Firsov |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Angles only | 100 | 0° | 21.206 | 21.401 | 22.396 | 21.093 | 22.178 | 22.222 |
| Angles only | 1,000 | 0° | 10.134 | 10.177 | 10.475 | 10.276 | 10.270 | 10.300 |
| Angles only | 10,000 | 0° | 2.818 | 2.929 | 4.494 | 2.937 | 3.035 | 2.953 |
| Angles + $b$ | 1,000 | 0° | 0.449 | 0.351 | 3.415 | 0.243 | 0.071 | 0.015 |
| Angles only | 1,000 | 2° | 10.342 | 10.376 | 10.795 | 10.323 | 10.345 | 10.371 |
| Angles + $b$ | 1,000 | 2° | 0.814 | 0.734 | 3.552 | 1.246 | 0.995 | 1.504 |

The opening example uses seed 42. With 1,000 angles, zero noise and an MLP, the relative error is about 4.79%. Finite-sample fluctuations affect the ranks used to infer $b$. The ranking of methods depends on the experiment.

## Data and reproducibility

CSV files are UTF-8. The final columns of each row contain the experiment settings. Both languages use the same column names and numbers.

- **events** gives shot order, true $b$, true and measured angles in degrees, $b$ used in the fit and the display sign. In angle-only mode, true $b$ is provided for checking the inference.
- **cross-section** gives each 5° interval, count, azimuth-integrated $d\sigma/d\chi$ per radian, cumulative count at or above the lower edge, cumulative cross section and inferred $b$.
- **potential** compares the true and estimated potentials on a uniform grid from $r_0$ to $R$. It includes both turning radii, the value used in scoring and the signed difference. The estimate and difference are blank outside the estimated range.
- **knots** gives all 161 unrounded points $(r_i,\hat U_i)$ of the final curve. Interpolate linearly in file order, including repeated radii after monotonicity correction.
- **history** records the step, sample size, loss, neural network gradient norm, error metrics and estimated turning radius.
- **comparison** gives the final scores for all methods after running **Compare all**.

For offline use, download and extract the repository, then open `index.html`. When served over HTTP or HTTPS, the simulation computes in Web Workers. It runs locally without external libraries or a network connection.

With Node.js 22 or later, run the numerical tests and reproduce the benchmark using

```sh
node --test tests/science.test.cjs
node tests/benchmark.cjs 20
```

These tests cover independent trajectory integration, inversion of an analytical example, finite differences for all weights and biases, small samples and high noise. Browser checks require Chrome and Playwright. Run `node tests/browser.cjs` for the full suite or `node tests/browser.cjs --languages` for the language controls.

## References

- L. D. Landau and E. M. Lifshitz, [Mechanics, 3rd ed., §18, Problem 7](https://web.phy.ntnu.edu.tw/~hongyi/notes/Books/Landau%2C%20Lifshitz_Theoretical%20Physics%20Volume%201%20-%20Mechanics_1993_CM.pdf#page=79). Fixed-energy inverse scattering.
- [Inverse and Chaotic Scattering](https://jfuchs.hotell.kau.se/kurs/amek/prst/05_scat.pdf#page=5). Inversion for central forces.
- D. P. Kingma and J. Ba, [Adam: A Method for Stochastic Optimization](https://arxiv.org/abs/1412.6980).
- M. Tancik et al., [Fourier Features Let Networks Learn High Frequency Functions in Low Dimensional Domains](https://proceedings.neurips.cc/paper/2020/hash/55053683268957697aa39fba6f231c68-Abstract.html), NeurIPS 2020. ScatterLab uses two fixed frequencies.
