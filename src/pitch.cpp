// Hit the Note: pitch detection and scoring core.
//
// detect() takes one frame of microphone samples and returns the sung
// frequency in Hz (0 when nobody is singing), using the YIN method:
// difference function, cumulative mean normalisation, absolute threshold,
// parabolic interpolation. score_take() turns the per-frame cents offsets
// of one round into a 0..100 score.
//
// Built with plain clang for wasm32: no libc, no allocations, no exceptions.

using f32 = float;
using f64 = double;

namespace {

constexpr int kMaxFrame = 4096;   // samples per detect() call
constexpr int kMaxCents = 2048;   // voiced frames per round
constexpr f64 kMinHz = 65.0;      // about C2, lowest note we listen for
constexpr f64 kMaxHz = 1100.0;    // about C#6, highest
constexpr f64 kThreshold = 0.15;  // YIN absolute threshold
constexpr f64 kFallback = 0.30;   // accept the global minimum below this
constexpr f64 kMinRms = 0.008;    // quieter than this counts as silence

f32 g_in[kMaxFrame];
f32 g_diff[kMaxFrame / 2 + 2];
f32 g_cents[kMaxCents];

f64 g_rms = 0, g_clarity = 0, g_mean_abs = 0, g_mean_signed = 0;

f64 abs_(f64 x) { return x < 0 ? -x : x; }
f64 sqrt_(f64 x) { return __builtin_sqrt(x); }

// Fold a cents offset into [-600, 600): an octave off still counts as the note.
f64 fold(f64 c) {
  while (c >= 600) c -= 1200;
  while (c < -600) c += 1200;
  return c;
}

}  // namespace

#define EXPORT(name) __attribute__((export_name(#name)))

extern "C" {

EXPORT(input_ptr) f32* input_ptr() { return g_in; }
EXPORT(cents_ptr) f32* cents_ptr() { return g_cents; }
EXPORT(max_frame) int max_frame() { return kMaxFrame; }
EXPORT(max_cents) int max_cents() { return kMaxCents; }
EXPORT(last_rms) f64 last_rms() { return g_rms; }
EXPORT(last_clarity) f64 last_clarity() { return g_clarity; }
EXPORT(take_mean_abs) f64 take_mean_abs() { return g_mean_abs; }
EXPORT(take_mean_signed) f64 take_mean_signed() { return g_mean_signed; }

EXPORT(detect) f64 detect(int n, f64 sample_rate) {
  g_clarity = 0;
  g_rms = 0;
  if (n > kMaxFrame) n = kMaxFrame;
  if (n < 256 || sample_rate < 8000) return 0;

  // Remove DC and measure loudness.
  f64 mean = 0;
  for (int i = 0; i < n; ++i) mean += g_in[i];
  mean /= n;
  f64 energy = 0;
  for (int i = 0; i < n; ++i) {
    g_in[i] = static_cast<f32>(g_in[i] - mean);
    energy += static_cast<f64>(g_in[i]) * g_in[i];
  }
  g_rms = sqrt_(energy / n);
  if (g_rms < kMinRms) return 0;

  const int w = n / 2;
  int max_tau = static_cast<int>(sample_rate / kMinHz) + 1;
  if (max_tau > w) max_tau = w;
  int min_tau = static_cast<int>(sample_rate / kMaxHz);
  if (min_tau < 2) min_tau = 2;
  if (min_tau >= max_tau - 2) return 0;

  // Difference function and its cumulative mean normalisation.
  g_diff[0] = 1;
  f64 running = 0;
  for (int tau = 1; tau <= max_tau; ++tau) {
    f64 d = 0;
    const f32* a = g_in;
    const f32* b = g_in + tau;
    for (int j = 0; j < w; ++j) {
      const f64 e = static_cast<f64>(a[j]) - b[j];
      d += e * e;
    }
    running += d;
    g_diff[tau] = running > 0 ? static_cast<f32>(d * tau / running) : 1.0f;
  }

  // First dip under the threshold, walked down to its local minimum.
  int tau = -1;
  for (int t = min_tau; t < max_tau; ++t) {
    if (g_diff[t] < kThreshold) {
      while (t + 1 < max_tau && g_diff[t + 1] < g_diff[t]) ++t;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    int best = min_tau;
    for (int t = min_tau + 1; t < max_tau; ++t)
      if (g_diff[t] < g_diff[best]) best = t;
    if (g_diff[best] > kFallback) return 0;
    tau = best;
  }

  // Parabolic interpolation around the minimum.
  f64 shift = 0;
  if (tau > 1 && tau + 1 <= max_tau) {
    const f64 s0 = g_diff[tau - 1], s1 = g_diff[tau], s2 = g_diff[tau + 1];
    const f64 den = s0 - 2 * s1 + s2;
    if (den > 1e-12) shift = 0.5 * (s0 - s2) / den;
    if (shift > 1) shift = 1;
    if (shift < -1) shift = -1;
  }
  g_clarity = 1.0 - g_diff[tau];
  const f64 hz = sample_rate / (tau + shift);
  return (hz >= kMinHz && hz <= kMaxHz) ? hz : 0;
}

// Scores one round from the cents offsets of its voiced frames (in order).
// The best stretch of `window` frames counts, so the time it takes to find
// the note is not punished; holding it there is what matters.
EXPORT(score_take) f64 score_take(int n, int window) {
  g_mean_abs = 0;
  g_mean_signed = 0;
  if (n > kMaxCents) n = kMaxCents;
  if (n <= 0) return 0;
  for (int i = 0; i < n; ++i) g_cents[i] = static_cast<f32>(fold(g_cents[i]));
  if (window < 1) window = 1;
  if (window > n) window = n;

  f64 sum_abs = 0, sum_signed = 0;
  for (int i = 0; i < window; ++i) { sum_abs += abs_(g_cents[i]); sum_signed += g_cents[i]; }
  f64 best_abs = sum_abs, best_signed = sum_signed;
  for (int i = window; i < n; ++i) {
    sum_abs += abs_(g_cents[i]) - abs_(g_cents[i - window]);
    sum_signed += g_cents[i] - g_cents[i - window];
    if (sum_abs < best_abs) { best_abs = sum_abs; best_signed = sum_signed; }
  }
  g_mean_abs = best_abs / window;
  g_mean_signed = best_signed / window;
  const f64 r = g_mean_abs / 35.0;
  return 100.0 / (1.0 + r * r);
}

}  // extern "C"
