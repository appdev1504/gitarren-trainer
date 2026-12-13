// Gitarren-Trainer · reicht Mikrofon-Blöcke (1024 Samples + Zeitstempel) an die Seite weiter
class GTTap extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.b[this.n++] = ch[i];
      if (this.n === 1024) {
        this.port.postMessage({ b: this.b, t: currentTime + (i - 1023) / sampleRate }, [this.b.buffer]);
        this.b = new Float32Array(1024);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('gt-tap', GTTap);
