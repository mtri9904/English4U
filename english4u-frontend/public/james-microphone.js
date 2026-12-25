// Buffer 40 ms of mono PCM at the 16 kHz input context rate.
class JamesMicrophone extends AudioWorkletProcessor {
    buffer = new Int16Array(640);
    offset = 0;
    process(inputs) {
        const samples = inputs[0]?.[0];
        if (samples) for (const value of samples) {
            this.buffer[this.offset++] = Math.max(-1, Math.min(1, value)) * 32767;
            if (this.offset === this.buffer.length) {
                this.port.postMessage(this.buffer.buffer);
                this.offset = 0;
            }
        }
        return true;
    }
}
registerProcessor('james-microphone', JamesMicrophone);
