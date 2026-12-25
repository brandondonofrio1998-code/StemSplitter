const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  appearanceOptions,
  appearanceTokens,
  contrast,
  palettes,
} = require("../appearance.js");
test("malformed and unsupported preferences fall back locally", () => {
  assert.deepEqual(
    appearanceOptions({
      theme: "__proto__",
      accent: "url(file:///invalid)",
      layout: "missing",
    }),
    appearanceOptions(),
  );
  assert.equal(appearanceOptions(null).theme, "Studio");
  assert.equal(
    appearanceOptions({ theme: "Ember", layout: "Rail" }).accent,
    palettes.Ember.accent,
  );
});
test("all built-in palettes keep action text legible for custom accents", () => {
  for (const theme of Object.keys(palettes))
    for (const accent of [
      "#000000",
      "#ffffff",
      "#777777",
      "#ff7700",
      undefined,
    ]) {
      const t = appearanceTokens({ theme, accent });
      assert(contrast(t.accent, t.ink) >= 4.5);
      for (const bg of [t.bg, t.surface, t.panel]) {
        assert(contrast(t.link, bg) >= 4.5);
        assert(contrast(t.text, bg) >= 4.5);
      }
    }
});
