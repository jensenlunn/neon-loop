/**
 * Zero-asset Procedural Web Audio Synthwave Engine & SFX Synthesizer.
 * Supports real-time Chrono Slow-Mo low-pass filter sweep.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filter = null;
    this.muted = false;
    this.isPlaying = false;
    this.step = 0;
    this.timerId = null;
    this.tempo = 128;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 18000;
    this.filter.Q.value = 1.4;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.34;

    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.05);
    }
  }

  setChronoFilter(active) {
    if (!this.filter || !this.ctx) return;
    const targetFreq = active ? 420 : 18000;
    this.filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
  }

  setTempo(bpm) {
    this.tempo = Math.min(185, Math.max(115, bpm));
  }

  startMusic() {
    this.init();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.step = 0;
    this._scheduleStep();
  }

  stopMusic() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  _scheduleStep() {
    if (!this.isPlaying || !this.ctx) return;

    const now = this.ctx.currentTime;
    const bassNotes = [55, 55, 65.41, 55, 73.42, 73.42, 65.41, 49]; // A1, C2, D2, G1
    const arpNotes = [220, 261.63, 329.63, 392.0, 440, 392.0, 329.63, 261.63];

    const idx = this.step % 16;

    // Punchy synthwave kick on 0, 4, 8, 12
    if (idx % 4 === 0) {
      this._playKick(now);
    }

    // Driving 8th-note saw bass
    if (idx % 2 === 0) {
      const freq = bassNotes[Math.floor(idx / 2) % bassNotes.length];
      this._playTone(freq, 'sawtooth', 0.14, 0.22, now);
    }

    // Shimmering arpeggio
    const arpFreq = arpNotes[idx % arpNotes.length] * (this.step % 32 >= 16 ? 1.25 : 1);
    this._playTone(arpFreq, 'triangle', 0.08, 0.09, now);

    this.step++;
    const stepMs = (60 / this.tempo / 4) * 1000;
    this.timerId = setTimeout(() => this._scheduleStep(), stepMs);
  }

  _playKick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);

    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  _playTone(freq, type, duration, volume, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  playCrystal(combo = 1) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 523.25 * Math.pow(1.06, Math.min(combo, 12));
    this._playTone(base, 'sine', 0.14, 0.25, now);
    this._playTone(base * 1.5, 'triangle', 0.18, 0.18, now + 0.04);
  }

  playBoost() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playLoopComplete() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      this._playTone(f, 'triangle', 0.45, 0.22, now + i * 0.055);
    });
  }

  playShieldHit() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playCrash() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Noise burst + deep sub drop
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    this._playTone(95, 'sawtooth', 0.45, 0.38, now);
  }
}
