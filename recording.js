function placeTake(dest, block, start) {
  const offset = block.frame - start;
  for (
    let i = Math.max(0, -offset);
    i < block.data.length && i + offset < dest.length / 2;
    i++
  ) {
    dest[2 * (offset + i)] = dest[2 * (offset + i) + 1] = block.data[i];
  }
}
if (typeof module !== "undefined") module.exports = { placeTake };
async function record(d) {
  if (!d?.ready) return;
  if (d.take) return finishRecording(d);
  if (d.rate !== 1 || d.pitch !== 0)
    return notify("Reset pitch and speed before recording");
  if (
    !confirm(
      "Record microphone input locally from the playhead? Use headphones. Leaving the track discards the active take.",
    )
  )
    return;
  const c = d.ctx;
  await c.resume();
  if (!d.worklet) {
    await c.audioWorklet.addModule("recorder-worklet.js");
    d.worklet = true;
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
    video: false,
  });
  try {
    if (deck !== d) throw Error("Track closed");
    const input = c.createMediaStreamSource(stream),
      node = new AudioWorkletNode(c, "take");
    const dest = new Float32Array(Math.round(d.s.duration * 44100) * 2);
    d.loop = null;
    d.repeat = false;
    seek(d, now(d), true, 0.2);
    const start = Math.round((d.start - d.at + (c.outputLatency || 0)) * 44100);
    const firstFrame = start + Math.round(d.at * 44100);
    let resolve;
    const flushed = new Promise((r) => (resolve = r));
    node.port.onmessage = ({ data }) => {
      if (data === null) return resolve();
      const trim = Math.max(0, firstFrame - data.frame);
      if (trim < data.data.length)
        placeTake(
          dest,
          { frame: data.frame + trim, data: data.data.subarray(trim) },
          start,
        );
    };
    input.connect(node).connect(c.destination);
    d.take = { stream, node, input, dest, flushed };
    $("#record").textContent = "Stop & save";
    $("#record").classList.add("mute");
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
}
async function finishRecording(d) {
  const take = d.take;
  if (!take) return;
  d.take = null;
  take.input.disconnect();
  take.stream.getTracks().forEach((t) => t.stop());
  take.node.port.postMessage("flush");
  seek(d, Math.min(d.s.duration, now(d)), false);
  $("#record").textContent = "Record";
  $("#record").classList.remove("mute");
  await take.flushed;
  take.node.disconnect();
  await uploadPcm(d.s.id, take.dest.buffer, { take: true });
  notify("Saved microphone take");
}
async function uploadPcm(id, buffer, opts) {
  const ticket = await call("stage", { id });
  try {
    for (let i = 0; i < buffer.byteLength; i += 2097152)
      await call("append", { id, ticket, part: buffer.slice(i, i + 2097152) });
    return await call(opts.take ? "take" : "export", { id, ticket, ...opts });
  } finally {
    await call("unstage", { id, ticket });
  }
}
