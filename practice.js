const pitches = "C C# D D# E F F# G G# A A# B".split(" ");
function transpose(label, shift, level = "Advanced") {
  return label.replace(/^([A-G]#?)(.*)$/, (_, note, suffix) => {
    const root = pitches[(pitches.indexOf(note) + shift + 120) % 12];
    return (
      root +
      (level === "Easy"
        ? suffix.startsWith("m") && !suffix.startsWith("maj")
          ? "m"
          : ""
        : level === "Medium"
          ? suffix.replace(/(add|sus|maj)?(9|11|13).*/, "")
          : suffix)
    );
  });
}
function shape(label) {
  let match = label.match(/^([A-G]#?)(m(?!aj))?/);
  if (!match) return "";
  const fret = (pitches.indexOf(match[1]) + 8) % 12;
  return [0, 2, 2, match[2] ? 0 : 1, 0, 0].map((x) => x + fret).join(" · ");
}
if (typeof module !== "undefined") module.exports = { transpose, shape };
function ask(title, value = "") {
  return new Promise((resolve) => {
    const dlg = $("dialog");
    dlg.innerHTML =
      '<form method="dialog"><h2>' +
      esc(title) +
      '</h2><input autofocus required maxlength="160" value="' +
      esc(value) +
      '"><div class="line"><button value="cancel" formnovalidate>Cancel</button><button class="primary" value="save">Save</button></div></form>';
    dlg.returnValue = "";
    dlg.onclose = () =>
      resolve(
        dlg.returnValue === "save"
          ? dlg.querySelector("input").value.trim()
          : null,
      );
    dlg.showModal();
  });
}
function annotate(s, field, value) {
  s[field] = value;
  return call("annotation", { id: s.id, field, value });
}
function practice(d) {
  const a = d.s.analysis || {},
    bpm = a.bpm || 120;
  d.factor ??= 1;
  d.count ??= 0;
  d.capo ??= 0;
  d.level ??= "Advanced";
  d.hidden ??= {};
  d.prevT = undefined;
  $("#tools").innerHTML =
    '<div class="line">' +
    btn("analyze", "audio-lines", "Analyze") +
    "<strong>" +
    esc(a.key ? transpose(a.key, d.pitch) : "Key —") +
    '</strong><input title="BPM" id="bpm" type="number" min="30" max="300" value="' +
    bpm +
    '"> BPM ' +
    btn("click", null, "Click", d.click ? "active" : "") +
    btn("sample", "folder-open", "", "", "Load click sample") +
    '<select id="factor">' +
    [0.5, 1, 2]
      .map(
        (x) =>
          '<option value="' +
          x +
          '" ' +
          (d.factor === x ? "selected" : "") +
          ">" +
          x +
          "×</option>",
      )
      .join("") +
    '</select> Count-in <input id="count" type="number" min="0" max="16" value="' +
    d.count +
    '">' +
    btn("lyrics", "mic", "Transcribe") +
    '</div><div class="line">' +
    ["waveform", "sections", "chords", "words"]
      .map((k) =>
        btn(
          "toggle:" + k,
          null,
          k === "words" ? "Lyrics" : k[0].toUpperCase() + k.slice(1),
          !d.hidden[k] ? "active" : "",
        ),
      )
      .join("") +
    '<select id="difficulty">' +
    ["Easy", "Medium", "Advanced"]
      .map(
        (x) =>
          "<option " +
          (x === d.level ? "selected" : "") +
          ">" +
          x +
          "</option>",
      )
      .join("") +
    '</select> Capo <input id="capo" type="number" min="0" max="11" value="' +
    d.capo +
    '"></div>';
  all(".wave").forEach((w) => {
    w.style.visibility = d.hidden.waveform ? "hidden" : "visible";
    w.style.backgroundImage =
      "linear-gradient(90deg,color-mix(in srgb,var(--text) 18%,transparent) 1px,transparent 1px)";
    w.style.backgroundSize = 6000 / bpm / d.s.duration + "% 100%";
    w.style.backgroundPositionX =
      ((a.offset || 0) / d.s.duration) * w.clientWidth + "px";
  });
  $("#lanes").innerHTML =
    ["sections", "chords", "words"]
      .filter((k) => !d.hidden[k])
      .map((k) => {
        let items = (k === "words" ? d.s.words : a[k]) || [];
        return (
          '<div class="lane" id="' +
          k +
          '">' +
          btn("insert:" + k, "plus", k) +
          items
            .map(({ at, label }, i) => {
              const title =
                k === "chords"
                  ? transpose(label, d.pitch - d.capo, d.level)
                  : label;
              return (
                '<div class="cue" data-time="' +
                at +
                '">' +
                btn(
                  "cue:" + k + ":" + i,
                  null,
                  title,
                  k === "sections" && d.loop?.at === at ? "active" : "",
                  time(at) +
                    (k === "chords"
                      ? " · Guitar triad E–A–D–G–B–E · " + shape(title)
                      : ""),
                ) +
                btn("edit:" + k + ":" + i, null, "✎", "", "Edit") +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("") +
    '<p id="hint">Estimated sections and chords · Select a section to loop it · ✎ edits a cue</p>';
}
async function practiceAction(action) {
  const d = deck;
  if (!d) return;
  const [k, field, i] = action.split(":"),
    s = d.s;
  if (k === "analyze") {
    if (
      s.analysis &&
      !confirm("Replace the analysis and edited chords and sections?")
    )
      return;
    return runJob(k);
  }
  if (k === "lyrics") {
    if (s.words?.length && !confirm("Replace edited lyrics?")) return;
    return runJob(k, "words");
  }
  if (k === "sample" || (k === "click" && !d.sample)) {
    let file = await call("sample", true);
    if (!file) return;
    d.sample = await d.ctx.decodeAudioData(file);
    if (k === "sample") return;
  }
  if (k === "click") {
    d.click = !d.click;
    seek(d, now(d));
    return practice(d);
  }
  if (k === "toggle") {
    d.hidden[field] = !d.hidden[field];
    return practice(d);
  }
  const a = (s.analysis ??= {}),
    list = field === "words" ? (s.words ??= []) : (a[field] ??= []),
    item = list[i];
  if (k === "cue") {
    if (field === "sections") {
      d.loop =
        d.loop?.at === item.at
          ? null
          : { at: item.at, end: list[+i + 1]?.at || s.duration };
      practice(d);
    }
    seek(d, item.at);
    if (field === "chords")
      $("#hint").innerHTML = diagram(
        transpose(item.label, d.pitch - d.capo, d.level),
      );
    return;
  }
  let value = await ask(
    field + " · seconds | text (– to remove)",
    (item?.at ?? +now(d).toFixed(2)) + " | " + (item?.label || ""),
  );
  if (!value) return;
  if (value === "–" || value === "-") {
    if (item) list.splice(+i, 1);
  } else {
    let [t, label] = value.split("|").map((x) => x.trim());
    if (!label || !(+t >= 0 && +t < s.duration))
      return notify("Use seconds | text");
    if (item) list.splice(+i, 1);
    list.push({ at: +t, label });
    list.sort((a, b) => a.at - b.at);
  }
  d.loop = null;
  await annotate(
    s,
    field === "words" ? "words" : "analysis",
    field === "words" ? list : a,
  );
  practice(d);
}
function trackCues(d, t) {
  if (d.loop && t >= d.loop.end && d.playing) seek(d, d.loop.at);
  if (d.prevT !== undefined && Math.abs(t - d.prevT) < 0.04) return;
  d.prevT = t;
  for (const lane of all(".lane")) {
    const cues = [...lane.querySelectorAll(".cue")],
      current = cues.findLast((el) => +el.dataset.time <= t);
    if (current && !current.classList.contains("on")) {
      lane.querySelector(".on")?.classList.remove("on");
      current.classList.add("on");
      lane.scrollLeft = Math.max(0, current.offsetLeft - lane.clientWidth / 3);
    }
  }
}
function clickAt(d, when, strong) {
  const node = d.ctx.createBufferSource(),
    g = d.ctx.createGain();
  node.buffer = d.sample;
  g.gain.value = strong ? 0.9 : 0.54;
  node.connect(g).connect(d.output);
  node.start(when);
  return node;
}
function scheduleClick(d, count) {
  clearInterval(d.tick);
  d.clicks?.forEach((n) => n.stop());
  d.clicks = [];
  if (!d.playing || !d.sample) return;
  const a = d.s.analysis || {},
    step = 60 / (a.bpm || 120) / d.factor,
    offset = a.offset || 0;
  d.start += (count * step) / d.rate;
  for (let i = count; i > 0; i--)
    d.clicks.push(clickAt(d, d.start - (i * step) / d.rate, i === count));
  if (!d.click) return;
  let j = Math.ceil((d.at - offset) / step);
  function tick() {
    while (offset + j * step < d.s.duration) {
      let t = d.start + (offset + j * step - d.at) / d.rate;
      if (t > d.ctx.currentTime + 0.2) break;
      if (t >= d.ctx.currentTime)
        d.clicks.push(
          clickAt(d, t, (j / d.factor - (a.downbeat || 0)) % 4 === 0),
        );
      j++;
    }
    if (d.clicks.length > 40) d.clicks.splice(0, d.clicks.length - 40);
  }
  tick();
  d.tick = setInterval(tick, 50);
}
if (typeof document !== "undefined")
  document.addEventListener("change", async (e) => {
    let d = deck;
    if (!d) return;
    let v = +e.target.value;
    switch (e.target.id) {
      case "bpm":
        if (v < 30 || v > 300) return;
        await annotate(d.s, "analysis", { ...d.s.analysis, bpm: v });
        break;
      case "capo":
        d.capo = Math.max(0, Math.min(11, Math.round(v)));
        break;
      case "count":
        d.count = Math.max(0, Math.min(16, Math.round(v)));
        break;
      case "factor":
        d.factor = v;
        break;
      case "difficulty":
        d.level = e.target.value;
        break;
      default:
        return;
    }
    seek(d, now(d));
    practice(d);
  });
// Movable E-shape reference. Label frets relative to the selected capo.
function diagram(label) {
  const positions = shape(label);
  if (!positions) return "No triad detected";
  const frets = positions.split(" · ").map(Number),
    first = Math.max(1, Math.min(...frets));
  const strings = frets
    .map(
      (f, i) =>
        '<path d="M' +
        (25 + i * 14) +
        ' 14v60"/>' +
        (f
          ? '<circle fill="var(--link)" stroke="none" cx="' +
            (25 + i * 14) +
            '" cy="' +
            (24 + (f - first) * 20) +
            '" r="5"/>'
          : '<circle cx="' + (25 + i * 14) + '" cy="6" r="3"/>'),
    )
    .join("");
  return (
    '<div class="line"><svg width="110" height="80" fill="none" stroke="var(--muted)"><path d="M25 14h70M25 34h70M25 54h70M25 74h70"/>' +
    strings +
    '<text x="2" y="27" stroke="none" fill="var(--text)">' +
    first +
    "</text></svg><div><strong>" +
    esc(label) +
    " · Guitar triad</strong><p>E A D G B E · " +
    positions +
    "</p></div></div>"
  );
}
