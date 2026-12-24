// Keep device input off the speaker bus. Stamp samples on the playback clock.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pending = new Float32Array(4096);
    this.used = 0;
    this.port.onmessage = () => {
      this.flush();
      this.port.postMessage(null);
      this.done = true;
    };
  }
  flush() {
    if (this.used)
      this.port.postMessage({
        frame: this.frame,
        data: this.pending.slice(0, this.used),
      });
    this.used = 0;
  }
  process(inputs) {
    if (this.done) return false;
    const mono = inputs[0]?.[0];
    if (mono) {
      if (!this.used) this.frame = currentFrame;
      this.pending.set(mono, this.used);
      this.used += mono.length;
      if (this.used === this.pending.length) this.flush();
    }
    return true;
  }
}
registerProcessor("take", Capture);
