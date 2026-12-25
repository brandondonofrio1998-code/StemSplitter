function chain(d) {
  const c = d.ctx,
    low = c.createBiquadFilter(),
    high = c.createBiquadFilter(),
    compress = c.createDynamicsCompressor(),
    limit = c.createDynamicsCompressor(),
    measure = c.createAnalyser();
  low.type = "lowshelf";
  low.frequency.value = 180;
  high.type = "highshelf";
  high.frequency.value = 4200;
  compress.threshold.value = d.fx.threshold;
  compress.ratio.value = 3;
  compress.knee.value = 6;
  limit.threshold.value = -1;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  low.gain.value = d.fx.low;
  high.gain.value = d.fx.high;
  low
    .connect(high)
    .connect(compress)
    .connect(limit)
    .connect(measure)
    .connect(d.output);
  Object.assign(d, { low, high, compress, measure });
  return low;
}
function mastering(d) {
  $("#mastering").innerHTML =
    '<div class="line"><strong>Mastering</strong>' +
    ["low", "high", "threshold"]
      .map(
        (k) =>
          "<label>" +
          { low: "Bass", high: "Treble", threshold: "Compressor" }[k] +
          ' <input type="range" data-fx="' +
          k +
          '" min="' +
          (k === "threshold" ? -50 : -12) +
          '" max="' +
          (k === "threshold" ? 0 : 12) +
          '" value="' +
          d.fx[k] +
          '"></label>',
      )
      .join("") +
    'Limiter −1 dB <span id="db"></span></div>';
}
function loudness(d) {
  const x = new Float32Array(2048);
  d.measure.getFloatTimeDomainData(x);
  const rms = Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
  $("#db").textContent =
    (rms ? Math.round(20 * Math.log10(rms)) : "−∞") + " dBFS RMS";
}
document.addEventListener("input", (e) => {
  const k = e.target.dataset.fx;
  if (k && deck) {
    deck.fx[k] = +e.target.value;
    if (k === "threshold") deck.compress.threshold.value = deck.fx[k];
    else deck[k].gain.value = deck.fx[k];
  }
});
async function render(d, clickOnly) {
  const length = Math.ceil((d.s.duration * 44100) / d.rate),
    ctx = new OfflineAudioContext(2, length, 44100),
    output = ctx.createGain(),
    o = { ctx, output, fx: { ...d.fx }, sample: d.sample, tracks: [] };
  output.connect(ctx.destination);
  if (clickOnly) {
    if (!d.sample) throw Error("Load a local click sample first");
    const a = d.s.analysis || {},
      step = 60 / (a.bpm || 120) / d.factor;
    for (let j = 0, t = a.offset || 0; t < d.s.duration; j++, t += step)
      clickAt(o, t / d.rate, (j / d.factor - (a.downbeat || 0)) % 4 === 0);
  } else {
    const bus = chain(o);
    for (let t of d.tracks) {
      if (!audible(t, d.tracks)) continue;
      const copy = await loadTrack(ctx, d.s, t.name, bus);
      copy.level.gain.value = t.gain;
      copy.pan.pan.value = t.stereo;
      await copy.node.schedule({
        active: true,
        input: 0,
        output: 0,
        rate: d.rate,
        semitones: d.pitch,
      });
    }
    output.gain.value = master;
  }
  const buffer = await ctx.startRendering(),
    l = buffer.getChannelData(0),
    r = buffer.getChannelData(1),
    interleaved = new Float32Array(length * 2);
  for (let i = 0; i < length; i++) {
    interleaved[i * 2] = l[i];
    interleaved[i * 2 + 1] = r[i];
  }
  return interleaved.buffer;
}
function modal(html) {
  const dlg = $("dialog");
  dlg.onclose = null;
  dlg.innerHTML =
    html + '<div class="line">' + btn("dismiss", null, "Close") + "</div>";
  dlg.showModal();
}
function playlists(s) {
  return (
    btn("createList", "plus", "New setlist") +
    data.lists
      .map(
        (l) =>
          '<article><div class="line"><strong>' +
          esc(l.name) +
          "</strong><b></b>" +
          (s
            ? btn(
                "list:" + l.id,
                null,
                l.songs.includes(s.id) ? "Remove" : "Add",
              )
            : btn("removeList:" + l.id, "x")) +
          "</div>" +
          (s
            ? ""
            : l.songs
                .map((id) =>
                  btn(
                    "song:" + id,
                    "music",
                    data.songs.find((x) => x.id === id)?.name,
                    "row",
                  ),
                )
                .join("")) +
          "</article>",
      )
      .join("")
  );
}
async function finish(k, v) {
  const dlg = $("dialog"),
    s = song(),
    d = deck;
  if (k === "export") {
    if (!d?.ready) return notify("Wait for the mixer to load");
    return modal(
      '<h2>Export</h2><div class="line"><select id="kind"><option value="mix">Export Mix</option>' +
        d.tracks.map((t) => "<option>" + t.name + "</option>").join("") +
        '<option value="click">Click track</option><option value="zip">All stems · ZIP</option><option value="txt">Chords · Text</option><option value="musicxml">Chords · MusicXML</option></select><select id="ext">' +
        ["wav", "mp3", "flac", "m4a", "ogg"]
          .map((x) => "<option>" + x + "</option>")
          .join("") +
        "</select>" +
        btn("saveExport", "download", "Save", "primary") +
        "</div><p>Individual stems and ZIP use original timing and levels.</p>",
    );
  }
  if (k === "saveExport") {
    const kind = $("#kind").value,
      ext = $("#ext").value;
    dlg.close();
    const chords = d.s.analysis?.chords?.map((c) => ({
      ...c,
      label: transpose(c.label, d.pitch - d.capo, d.level),
    }));
    if (["txt", "musicxml"].includes(kind) && !chords?.length)
      return notify("Analyze or add chords first");
    notify("Preparing export…");
    const audio = ["mix", "click"].includes(kind)
      ? await render(d, kind === "click")
      : null;
    const saved = audio
      ? await uploadPcm(s.id, audio, { ext, kind })
      : await call("export", { id: s.id, ext, kind, chords });
    return notify(saved ? "Export saved" : "Export cancelled");
  }
  if (k === "options")
    return modal(
      "<h2>" +
        esc(s.name) +
        "</h2>" +
        btn("rename", null, "Rename") +
        btn("addList", null, "Add to setlist") +
        btn("repeat", "repeat", "Repeat") +
        btn("remove", null, "Delete project", "danger"),
    );
  dlg.close();
  switch (k) {
    case "rename": {
      const name = await ask("Song name", s.name);
      if (name) {
        await annotate(s, "name", name);
        $("h1").textContent = name;
        draw();
      }
      break;
    }
    case "remove":
      if (
        confirm(
          "Delete this project and its cached audio? The source file stays on disk.",
        )
      ) {
        await call("remove", { id: s.id });
        tabs = tabs.map((t) => (t === s.id ? "home" : t));
        await refresh();
      }
      break;
    case "addList":
      modal("<h2>Setlists</h2>" + playlists(s));
      break;
    case "list":
    case "createList":
    case "removeList": {
      const create = k === "createList" ? await ask("New setlist") : null;
      if (!v && !create) return;
      await call("list", {
        id: s?.id,
        list: v,
        create,
        remove: k === "removeList",
      });
      break;
    }
    case "newNote": {
      const name = await ask("Lyric title");
      if (name)
        await call("prefs", {
          notes: [...(data.prefs.notes || []), { name, text: "" }],
        });
      break;
    }
  }
}
function writer() {
  return (
    btn("newNote", "plus", "New lyric") +
    (data.prefs.notes || [])
      .map(
        (note, i) =>
          "<article><h2>" +
          esc(note.name) +
          '</h2><textarea data-note="' +
          i +
          '" rows="10">' +
          esc(note.text) +
          "</textarea></article>",
      )
      .join("")
  );
}
document.addEventListener("change", (e) => {
  if (e.target.dataset.note !== undefined) {
    data.prefs.notes[e.target.dataset.note].text = e.target.value;
    call("prefs", { notes: data.prefs.notes });
  }
});
