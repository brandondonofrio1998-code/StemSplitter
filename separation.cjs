process.env.ORT_DISABLE_TELEMETRY = "1";
const FFT = require("fft.js"),
  fs = require("node:fs");
// Bluestein convolution for the non-power-of-two MDX transform.
function transform(n) {
  if (!(n & (n - 1))) {
    const fft = new FFT(n);
    return (out, x, inv) =>
      inv ? fft.inverseTransform(out, x) : fft.transform(out, x);
  }
  const m = 2 ** Math.ceil(Math.log2(2 * n - 1)),
    fft = new FFT(m);
  const alloc = () => new Float64Array(2 * m),
    a = alloc(),
    b = alloc(),
    c = alloc(),
    kernel = alloc();
  for (let j = 0; j < n; j++) {
    let t = (Math.PI * j * j) / n;
    c[2 * j] = c[2 * (m - j)] = Math.cos(t);
    c[2 * j + 1] = c[2 * (m - j) + 1] = Math.sin(t);
  }
  fft.transform(kernel, c);
  function chirp(dst, x, sign, scale) {
    for (let i = 0; i < 2 * n; i += 2) {
      let re = x[i],
        im = sign * x[i + 1];
      dst[i] = (re * c[i] + im * c[i + 1]) * scale;
      dst[i + 1] = (im * c[i] - re * c[i + 1]) * scale;
    }
  }
  return (out, x, inv) => {
    a.fill(0);
    chirp(a, x, inv ? -1 : 1, 1);
    fft.transform(b, a);
    for (let i = 0; i < 2 * m; i += 2) {
      let r = b[i],
        v = b[i + 1];
      b[i] = r * kernel[i] - v * kernel[i + 1];
      b[i + 1] = r * kernel[i + 1] + v * kernel[i];
    }
    fft.inverseTransform(a, b);
    chirp(out, a, 1, inv ? 1 / n : 1);
    if (inv) for (let i = 1; i < 2 * n; i += 2) out[i] *= -1;
  };
}
function spectral(mdx) {
  const [n, hop, bins, frames] = mdx
      ? [5120, 1024, 2560, 256]
      : [2048, 441, 1025, 801],
    size = hop * (frames - 1),
    fft = transform(n);
  const win = Float64Array.from(
      { length: n },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n),
    ),
    a = new Float64Array(2 * n),
    b = a.slice();
  const dims = [1, 4, bins, frames];
  function convert(input, inverse) {
    const out = new Float32Array(inverse ? size * 2 : 4 * bins * frames),
      norm = new Float32Array(size);
    for (let ch = 0; ch < 2; ch++)
      for (let f = 0; f < frames; f++) {
        const offset = f * hop - n / 2;
        a.fill(0);
        if (!inverse) {
          for (let j = 0; j < n; j++) {
            let k = Math.abs(offset + j);
            if (k >= size) k = 2 * size - 2 - k;
            a[2 * j] = input[ch * size + k] * win[j];
          }
          fft(b, a);
        }
        for (let k = mdx ? 3 : 0; k < bins; k++) {
          let i = (2 * ch * bins + k) * frames + f;
          if (inverse) {
            a[2 * k] = input[i];
            a[2 * k + 1] = input[i + bins * frames];
            if (k && k < n / 2) {
              a[2 * (n - k)] = a[2 * k];
              a[2 * (n - k) + 1] = -a[2 * k + 1];
            }
          } else {
            out[i] = b[2 * k];
            out[i + bins * frames] = b[2 * k + 1];
          }
        }
        if (inverse) {
          fft(b, a, true);
          for (let j = 0; j < n; j++) {
            let k = offset + j;
            if (k >= 0 && k < size) {
              out[ch * size + k] += win[j] * b[2 * j];
              if (!ch) norm[k] += win[j] ** 2;
            }
          }
        }
      }
    if (inverse) for (let i = 0; i < out.length; i++) out[i] /= norm[i % size];
    return out;
  }
  return { size, dims, convert };
}
class SeparationModel {
  constructor(id) {
    this.id = id;
    this.names = ["Drums", "Bass", "Other", "Vocals", "Guitar", "Piano"].slice(
      0,
      id === "six" ? 6 : 4,
    );
    if (["kim", "mdx"].includes(id)) {
      this.spec = spectral(id === "mdx");
      this.names = ["Vocals", "Instrumental"];
    }
    this.size = this.spec?.size || 343980;
  }
  async load(file) {
    this.ort = require("onnxruntime-node");
    this.session = await this.ort.InferenceSession.create(file, {
      executionProviders: ["cpu"],
      intraOpNumThreads: 4,
    });
  }
  async predict(x) {
    const { session: s, spec, size } = this;
    const input = new this.ort.Tensor(
      "float32",
      spec ? spec.convert(x, false) : x,
      spec?.dims || [1, 2, size],
    );
    const y = (await s.run({ [s.inputNames[0]]: input }))[s.outputNames[0]]
      .data;
    if (!spec) return y;
    const stem = spec.convert(y, true),
      out = new Float32Array(x.length * 2);
    for (let i = 0; i < x.length; i++) {
      out[i] = this.id === "mdx" ? x[i] - 1.019 * stem[i] : stem[i];
      out[x.length + i] = x[i] - out[i];
    }
    return out;
  }
  async run(file, dir, progress) {
    const n = this.size,
      fade = Math.floor(n / 4),
      step = n - fade,
      total = fs.statSync(file).size / 8,
      source = fs.openSync(file, "r"),
      outputs = [];
    try {
      const tails = this.names.map((name, i) => {
        outputs.push(
          fs.openSync(require("path").join(dir, name + ".pcm"), "w"),
        );
        return new Float32Array(fade * 2);
      });
      for (let pos = 0; pos < total; pos += step) {
        const raw = new Float32Array(n * 2),
          x = raw.slice();
        fs.readSync(source, raw, 0, raw.byteLength, pos * 8);
        for (let i = 0; i < n; i++) {
          x[i] = raw[2 * i];
          x[n + i] = raw[2 * i + 1];
        }
        const result = await this.predict(x);
        if (result.length !== n * 2 * outputs.length)
          throw Error("Unexpected stem dimensions");
        outputs.forEach((fd, j) => {
          for (let i = 0; i < n; i++)
            for (let c = 0; c < 2; c++) {
              let v = result[(j * 2 + c) * n + i];
              if (!Number.isFinite(v)) throw Error("Invalid model output");
              if (pos && i < fade)
                v = (v * i) / fade + tails[j][2 * i + c] * (1 - i / fade);
              if (i >= step) tails[j][2 * (i - step) + c] = v;
              raw[2 * i + c] = v;
            }
          fs.writeSync(fd, raw, 0, Math.min(step, total - pos) * 8);
        });
        progress(Math.min(1, (pos + step) / total));
      }
      return this.names;
    } finally {
      [source, ...outputs].forEach((fd) => fs.closeSync(fd));
      await this.session.release();
    }
  }
}
module.exports = { SeparationModel, transform, spectral };
