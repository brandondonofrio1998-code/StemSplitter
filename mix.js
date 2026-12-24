function audible(t, tracks) {
  return t.mute || (!t.solo && tracks.some((x) => x.solo)) ? 0 : t.gain;
}
function position(at, start, now, rate) {
  return at + Math.max(0, now - start) * rate;
}
if (typeof module !== "undefined") module.exports = { audible, position };
