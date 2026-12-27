/** Sends what the microphone hears to the page, in pieces of about a twentieth of a second. */
const FRAMES = 2048;
/** What browsers ask for at a time. */
const BLOCK = 128;

class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Float32Array(FRAMES);
    this.filled = 0;
  }

  process([[channel]]) {
    // Without sound for a moment, Firefox gives nothing at all. The time still passes, so it stays silence.
    if (channel) this.piece.set(channel, this.filled);
    this.filled += BLOCK;
    if (this.filled === FRAMES) {
      // When the first of these samples was heard, on the clock of the page.
      this.port.postMessage({ piece: this.piece, at: currentTime + (BLOCK - FRAMES) / sampleRate });
      this.piece = new Float32Array(FRAMES);
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor('capture', Capture);
