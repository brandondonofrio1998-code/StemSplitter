const FFT = require("fft.js"),
  fs = require("node:fs");
const notes = "C C# D D# E F F# G G# A A# B".split(" ");
function tempo(onsets) {
  let best = 0,
    lag = 50;
  for (let k = 30; k <= 100; k++) {
    let score = 0;
    for (let j = k; j < onsets.length; j++) score += onsets[j] * onsets[j - k];
    if (score > best) {
      best = score;
      lag = k;
    }
  }
  let phase = 0,
    peak = 0;
  for (let i = 0; i < lag * 4; i++) {
    let val = 0;
    for (let j = i; j < onsets.length; j += 4 * lag) val += onsets[j];
    if (val > peak) {
      peak = val;
      phase = i;
    }
  }
  return {
    bpm: best ? Math.round(6000 / lag) : null,
    offset: (phase % lag) / 100,
    downbeat: Math.floor(phase / lag),
  };
}
function chord(v, key = false) {
  let max = 0,
    label = "N";
  for (let i = 0; i < 12; i++)
    for (let minor of [false, true]) {
      const profile = key
        ? minor
          ? [6, 2, 3, 5, 2, 3, 2, 5, 4, 2, 3, 3]
          : [6, 2, 3, 2, 5, 4, 2, 5, 2, 4, 2, 3]
        : minor
          ? [1, 0, 0, 0.8, 0, 0, 0, 0.7]
          : [1, 0, 0, 0, 0.8, 0, 0, 0.7];
      const score = profile.reduce((a, w, j) => a + w * v[(i + j) % 12], 0);
      if (score > max) {
        max = score;
        label = notes[i] + (minor ? "m" : "");
      }
    }
  return label;
}
function analyze(file) {
  const fd = fs.openSync(file, "r"),
    raw = new Float32Array(88200),
    onsets = [],
    features = [],
    total = new Float64Array(12);
  const fft = new FFT(8192),
    a = new Float32Array(8192),
    b = fft.createComplexArray();
  let prev = 0;
  try {
    while (true) {
      const frames = fs.readSync(fd, raw, 0, raw.byteLength, null) / 8;
      if (!frames) break;
      let energy = 0,
        chrom = new Float64Array(12);
      for (let j = 0; j < frames; j += 441) {
        let e = 0;
        for (let k = j; k < Math.min(j + 441, frames); k++)
          e += Math.abs(raw[2 * k]) + Math.abs(raw[2 * k + 1]);
        onsets.push(Math.max(0, e - prev));
        prev = e;
        energy += e;
      }
      for (let j = 0; j < frames; j += 4096) {
        for (let k = 0; k < 8192; k++)
          a[k] =
            j + k < frames
              ? (raw[2 * (j + k)] + raw[2 * (j + k) + 1]) *
                (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / 8192))
              : 0;
        fft.realTransform(b, a);
        for (let k = 12; k < 260; k++) {
          let p =
            Math.round(69 + 12 * Math.log2((k * 44100) / 8192 / 440)) % 12;
          chrom[p] += Math.hypot(b[k * 2], b[k * 2 + 1]);
        }
      }
      let sum = chrom.reduce((x, y) => x + y, 0) || 1;
      chrom.forEach((v, i) => {
        total[i] += v;
        chrom[i] /= sum;
      });
      features.push({ chrom, energy });
    }
  } finally {
    fs.closeSync(fd);
  }
  const chords = [],
    sections = [{ at: 0, label: "Verse" }],
    avg = features.reduce((s, f) => s + f.energy, 0) / features.length;
  features.forEach(({ chrom, energy }, at) => {
    let name = chord(chrom);
    if (chords.at(-1)?.label !== name) chords.push({ at, label: name });
    if (at - sections.at(-1).at >= 8 && at < features.length - 4) {
      let last = features[at - 1],
        delta =
          chrom.reduce((s, x, i) => s + Math.abs(x - last.chrom[i]), 0) +
          Math.abs(energy - last.energy) / (avg || 1);
      if (delta > 0.65)
        sections.push({
          at,
          label:
            energy > avg ? "Chorus" : sections.length > 2 ? "Bridge" : "Verse",
        });
    }
  });
  return { ...tempo(onsets), key: chord(total, true), chords, sections };
}
module.exports = { tempo, chord, analyze };
