let deck,
  master = 0.85;
const time = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function dispose() {
  if (deck) {
    deck.take?.stream.getTracks().forEach((t) => t.stop());
    clearInterval(deck.tick);
    deck.ctx.close();
    deck = null;
  }
}
async function loadTrack(ctx, s, name, dest, canvas) {
  const node = await SignalsmithStretch(ctx),
    level = ctx.createGain(),
    pan = ctx.createStereoPanner(),
    meter = ctx.createAnalyser();
  meter.fftSize = 512;
  node.connect(level).connect(pan).connect(meter).connect(dest);
  const peaks = new Float32Array(900);
  for (let offset = 0; offset < Math.round(s.duration * 352800);) {
    if (ctx.state === "closed") throw Error("Playback closed");
    const buf = new Float32Array(
      await call("read", { id: s.id, name, offset }),
    );
    if (!buf.length) throw Error("Incomplete audio");
    let l = new Float32Array(buf.length / 2),
      r = l.slice();
    for (let i = 0; i < l.length; i++) {
      l[i] = buf[2 * i];
      r[i] = buf[2 * i + 1];
      let j = Math.floor(((offset / 8 + i) * 900) / (s.duration * 44100));
      peaks[j] = Math.max(peaks[j], Math.abs(l[i]), Math.abs(r[i]));
    }
    await node.addBuffers([l, r], [l.buffer, r.buffer]);
    offset += buf.byteLength;
  }
  if (canvas) {
    const g = canvas.getContext("2d");
    g.fillStyle = getComputedStyle(document.body).getPropertyValue("--link");
    peaks.forEach((v, i) => {
      const h = Math.max(1, Math.min(36, v * 45));
      g.fillRect(i * 2, 36 - h, 1.5, h * 2);
    });
  }
  return {
    node,
    level,
    pan,
    meter,
    name,
    gain: 0.75,
    mute: false,
    solo: false,
    stereo: 0,
  };
}
function apply(d) {
  d.tracks.forEach((t, i) => {
    t.level.gain.value = audible(t, d.tracks);
    t.pan.pan.value = t.stereo;
    if (d === deck)
      for (let k of ["mute", "solo"])
        $('[data-do="' + k + ":" + i + '"]')?.classList.toggle(k, t[k]);
  });
  d.output.gain.value = master;
}
function now(d) {
  return d.playing ? position(d.at, d.start, d.ctx.currentTime, d.rate) : d.at;
}
function seek(d, t, playing = d.playing, delay = 0.08) {
  if (d.take) return notify("Stop recording before seeking");
  const count = playing && !d.playing ? d.count || 0 : 0;
  d.at = Math.min(d.s.duration, Math.max(0, t));
  d.playing = playing;
  d.start = d.ctx.currentTime + delay;
  scheduleClick(d, count);
  for (const track of d.tracks)
    track.node.schedule({
      active: playing,
      input: d.at,
      output: d.start,
      rate: d.rate,
      semitones: d.pitch,
    });
  if (d === deck) {
    $("#play").innerHTML = icon(playing ? "pause" : "play");
    $("#pitch").textContent = (d.pitch > 0 ? "+" : "") + d.pitch + " st";
    $("#speed").value = d.rate;
  }
}
function transport(k, v) {
  const d = deck;
  if (!d?.ready) return;
  if (d.take && !["solo", "mute", "volume"].includes(k))
    return notify("Stop recording first");
  let t = now(d);
  trackCues(d, t);
  switch (k) {
    case "play":
      d.ctx.resume();
      return seek(d, t >= d.s.duration ? 0 : t, !d.playing);
    case "move":
      return seek(d, t + Number(v));
    case "restart":
      return seek(d, 0);
    case "pitch":
      d.pitch = Math.min(12, Math.max(-12, d.pitch + Number(v)));
      break;
    case "speed":
      d.rate = Number(v);
      break;
    case "reset":
      d.pitch = 0;
      d.rate = 1;
      break;
    case "mute":
    case "solo":
      d.tracks[v][k] = !d.tracks[v][k];
      return apply(d);
    case "volume":
      master = Math.min(1, Math.max(0, master + Number(v)));
      $("#volume").value = master;
      return apply(d);
    case "repeat":
      d.repeat = !d.repeat;
      $('[data-do="repeat"]').classList.toggle("active", d.repeat);
      return;
    default:
      return;
  }
  seek(d, t);
  practice(d);
}
function trackRow(name, i) {
  return (
    '<div class="track"><div><strong>' +
    icon(
      {
        Vocals: "mic",
        Bass: "guitar",
        Drums: "drum",
        Guitar: "guitar",
        Piano: "piano",
      }[name] || "audio-lines",
    ) +
    name +
    '</strong><div class="controls">' +
    btn("mute:" + i, null, "M") +
    btn("solo:" + i, null, "S") +
    '<input aria-label="Gain" type="range" min="0" max="1.5" step=".01" value=".75" data-gain="' +
    i +
    '"><input aria-label="Pan" title="Pan" type="range" min="-1" max="1" step=".01" value="0" data-pan="' +
    i +
    '"></div><meter min="0" max="1" value="0"></meter></div><div class="wave"><canvas width="1800" height="72"></canvas><em></em></div></div>'
  );
}
async function mixer(s) {
  if (deck?.s.id === s.id && deck.s.group === s.group && $("#play")) return;
  dispose();
  const names = [...(s.stems || ["Original"]), ...(s.takes || [])];
  $("#mixer").innerHTML =
    '<div class="line">Speed <select id="speed">' +
    [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.2, 1.25, 1.5, 1.75, 2]
      .map(
        (x) =>
          "<option " +
          (x === 1 ? "selected" : "") +
          ' value="' +
          x +
          '">' +
          Math.round(x * 100) +
          "%</option>",
      )
      .join("") +
    "</select> Pitch " +
    btn("pitch:-1", "minus") +
    '<strong id="pitch">0 st</strong>' +
    btn("pitch:1", "plus") +
    btn("reset", null, "Reset") +
    '<b></b><span id="loading">Loading…</span></div><div id="tools"></div><div id="lanes"></div>' +
    names.map(trackRow).join("") +
    '<details id="masterbox"><summary>Mastering</summary><div id="mastering"></div></details><footer>' +
    btn("restart", "arrow-left", "", "", "Restart") +
    btn("move:-10", "rotate-ccw", "", "", "Back 10s") +
    '<button class="primary" id="play" data-do="play">' +
    icon("play") +
    "</button>" +
    btn("move:10", "rotate-cw", "", "", "Forward 10s") +
    '<span id="clock"></span><input id="position" aria-label="Seek" type="range" value="0" min="0" max="' +
    s.duration +
    '" step=".01">' +
    time(s.duration) +
    btn("repeat", "repeat") +
    icon("volume-2") +
    '<input id="volume" aria-label="Volume" type="range" min="0" max="1" step=".01" value="' +
    master +
    '"></footer>';
  const ctx = new AudioContext({
      sampleRate: 44100,
      latencyHint: "interactive",
    }),
    output = ctx.createGain();
  output.connect(ctx.destination);
  const d = (deck = {
    fx: { low: 0, high: 0, threshold: 0 },
    ctx,
    s,
    output,
    tracks: [],
    at: 0,
    rate: 1,
    pitch: 0,
    playing: false,
  });
  const bus = chain(d);
  mastering(d);
  try {
    for (let i = 0; i < names.length; i++) {
      d.tracks.push(await loadTrack(ctx, s, names[i], bus, all("canvas")[i]));
      if (deck !== d) return;
    }
    const sample = await call("sample");
    if (sample) d.sample = await ctx.decodeAudioData(sample);
    if (deck !== d) return;
    practice(d);
    apply(d);
    d.ready = true;
    $("#loading").textContent = "";
    const samples = new Float32Array(512);
    function frame() {
      if (deck !== d) return;
      let t = now(d);
      trackCues(d, t);
      if (t >= s.duration && d.playing) {
        if (d.take) finishRecording(d);
        else seek(d, 0, !!d.repeat);
      }
      if ($("#masterbox").open) loudness(d);
      $("#clock").textContent = time(t);
      $("#position").value = t;
      all(".wave em").forEach(
        (el) => (el.style.left = (t / s.duration) * 100 + "%"),
      );
      d.tracks.forEach((track, i) => {
        track.meter.getFloatTimeDomainData(samples);
        all("meter")[i].value = Math.max(...samples, -Math.min(...samples));
      });
      requestAnimationFrame(frame);
    }
    frame();
  } catch (e) {
    if (deck === d) {
      $("#loading").textContent = "Unable to load";
      throw e;
    }
  }
}
document.addEventListener("input", (e) => {
  let t = e.target;
  if (!deck?.ready) return;
  if (t.id === "speed") return transport("speed", t.value);
  if (t.id === "position") return seek(deck, +t.value);
  if (t.id === "volume") master = +t.value;
  if (t.dataset.gain !== undefined) deck.tracks[t.dataset.gain].gain = +t.value;
  if (t.dataset.pan !== undefined) deck.tracks[t.dataset.pan].stereo = +t.value;
  apply(deck);
});
document.addEventListener("click", (e) => {
  if (e.target.matches("canvas") && deck?.ready)
    seek(deck, (e.offsetX / e.target.clientWidth) * deck.s.duration);
});
document.addEventListener("keydown", (e) => {
  if (
    !deck ||
    e.ctrlKey ||
    $("dialog").open ||
    e.target.matches("textarea,input:not([type=range]),select")
  )
    return;
  const a = {
    Space: "play",
    ArrowLeft: "move:-10",
    ArrowRight: "move:10",
    ArrowUp: "volume:0.05",
    ArrowDown: "volume:-0.05",
    Digit0: "restart",
  }[e.code];
  if (a) {
    e.preventDefault();
    transport(...a.split(":"));
  }
});
