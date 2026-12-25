// These are local tokens only. Never load CSS or URLs from a saved preference.
const palettes = {
  Studio: {
    bg: "#101213",
    panel: "#17191c",
    surface: "#1a1a1a",
    control: "#232629",
    edge: "#34383b",
    text: "#e0e0e0",
    muted: "#a3aaae",
    accent: "#39dfeb",
  },
  Dusk: {
    bg: "#131122",
    panel: "#211e35",
    surface: "#1d1a30",
    control: "#322d4b",
    edge: "#474063",
    text: "#f2efff",
    muted: "#bdb6d3",
    accent: "#bd9aff",
  },
  Ember: {
    bg: "#191410",
    panel: "#271e17",
    surface: "#251d18",
    control: "#392b21",
    edge: "#504033",
    text: "#fff3e4",
    muted: "#cab6a3",
    accent: "#ffab63",
  },
  Paper: {
    bg: "#f6f7fa",
    panel: "#e8ebf2",
    surface: "#ffffff",
    control: "#e4e9f1",
    edge: "#c8d0dc",
    text: "#182538",
    muted: "#505e74",
    accent: "#1853bb",
  },
};
const choices = {
  layout: ["Sidebar", "Rail", "Top bar"],
  density: ["Comfortable", "Compact"],
  size: ["Small", "Standard", "Large"],
  corners: ["Square", "Soft", "Round"],
};
function appearanceOptions(raw = {}) {
  const input = raw || {},
    theme = Object.hasOwn(palettes, input.theme) ? input.theme : "Studio";
  const result = {
    theme,
    accent:
      typeof input.accent === "string" && /^#[a-f0-9]{6}$/i.test(input.accent)
        ? input.accent
        : palettes[theme].accent,
  };
  for (const [key, options] of Object.entries(choices))
    result[key] = options.includes(input[key])
      ? input[key]
      : options[["size", "corners"].includes(key) ? 1 : 0];
  return result;
}
function luminance(color) {
  const linear = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
function contrast(a, b) {
  let x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function appearanceTokens(value) {
  const o = appearanceOptions(value),
    base = palettes[o.theme],
    accent = o.accent;
  const ink = contrast(accent, "#000000") >= 4.5 ? "#000000" : "#ffffff";
  const link = [base.bg, base.panel, base.surface].every(
    (bg) => contrast(accent, bg) >= 4.5,
  )
    ? accent
    : base.accent;
  return {
    ...base,
    accent,
    ink,
    link,
    radius: { Square: "2px", Soft: "8px", Round: "16px" }[o.corners],
    font: { Small: "13px", Standard: "14px", Large: "16px" }[o.size],
  };
}
if (typeof module !== "undefined")
  module.exports = { appearanceOptions, appearanceTokens, palettes, contrast };
function applyAppearance(raw) {
  const o = appearanceOptions(raw),
    tokens = appearanceTokens(o),
    root = document.body;
  for (const [key, value] of Object.entries(tokens))
    root.style.setProperty("--" + key, value);
  root.dataset.layout = o.layout;
  root.dataset.density = o.density;
  root.style.colorScheme = o.theme === "Paper" ? "light" : "dark";
  root.dataset.theme = o.theme;
  for (const canvas of document.querySelectorAll(".wave canvas")) {
    const g = canvas.getContext("2d");
    g.save();
    g.globalCompositeOperation = "source-in";
    g.fillStyle = tokens.link;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.restore();
  }
}
function appearancePanel() {
  const o = appearanceOptions(data.prefs.appearance);
  const select = (key, label) =>
    "<label>" +
    label +
    '<select data-look="' +
    key +
    '">' +
    choices[key]
      .map(
        (v) =>
          "<option " + (o[key] === v ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select></label>";
  const previews = Object.entries(palettes)
    .map(
      ([name, p]) =>
        '<button type="button" data-do="theme:' +
        name +
        '" aria-pressed="' +
        (name === o.theme) +
        '"><span class="mini" style="--base:' +
        p.bg +
        ";--bar:" +
        p.control +
        ";--pick:" +
        p.accent +
        '"><span></span></span><span>' +
        name +
        "</span></button>",
    )
    .join("");
  return (
    '<article id="appearance"><div class="looksTitle"><h2>Appearance</h2>' +
    btn("restoreLook", "rotate-ccw", "Reset appearance") +
    '</div><div class="themes">' +
    previews +
    '</div><div class="preferences"><label>Accent color<span class="colorWell"><input type="color" aria-label="Accent color" data-look="accent" value="' +
    o.accent +
    '"><output>' +
    o.accent.toUpperCase() +
    "</output></span></label>" +
    select("layout", "Navigation") +
    select("density", "Spacing") +
    select("size", "Text size") +
    select("corners", "Corners") +
    "</div><p>Changes apply to all windows on this device. Text and waveforms keep a readable contrast.</p></article>"
  );
}
function receiveAppearance(raw) {
  if (!data) return;
  data.prefs.appearance = appearanceOptions(raw);
  applyAppearance(raw);
  if ($("#appearance")) $("#appearance").outerHTML = appearancePanel();
}
async function changeLook(key, value) {
  const next =
    key === "reset"
      ? {}
      : { ...appearanceOptions(data.prefs.appearance), [key]: value };
  if (key === "theme") delete next.accent;
  const o = appearanceOptions(next);
  receiveAppearance(o);
  await call("appearance", o);
}
if (typeof document !== "undefined") {
  document.addEventListener("input", (e) => {
    if (e.target.dataset.look !== "accent") return;
    applyAppearance({ ...data.prefs.appearance, accent: e.target.value });
    $("#appearance output").textContent = e.target.value.toUpperCase();
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.look)
      changeLook(e.target.dataset.look, e.target.value);
  });
}
