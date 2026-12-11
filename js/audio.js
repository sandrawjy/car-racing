// Procedural Web Audio API Engine (Engine hum, drift sparks, turbo, wumpa, countdown, BGM)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
    this.driftGain = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.inRace = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this._setupEngineLoop();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopEngine();
      this.stopBGM();
    } else if (this.inRace) {
      this.startBGM();
    }
    return this.enabled;
  }

  _setupEngineLoop() {
    if (!this.ctx || this.engineOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 55;

    filter.type = 'lowpass';
    filter.frequency.value = 260;

    gain.gain.value = 0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();

    this.engineOsc = osc;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  updateEngine(speedRatio, isBoosting, isDrifting) {
    if (!this.ctx || !this.engineOsc) return;
    if (!this.enabled || !this.inRace) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      return;
    }
    const now = this.ctx.currentTime;
    const baseFreq = 52 + speedRatio * 105 + (isBoosting ? 42 : 0) + (isDrifting ? 15 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + speedRatio * 520 + (isBoosting ? 400 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.032 + speedRatio * 0.03, now, 0.06);
  }

  stopEngine() {
    if (this.ctx && this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  playBeep(freq = 440, dur = 0.14, type = 'triangle', vol = 0.14) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  playWumpa() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playBoost(tier = 1) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const startF = 180 + tier * 65;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.1, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playHop() {
    this.playBeep(240, 0.08, 'sine', 0.12);
  }

  playCrateBreak() {
    if (!this.enabled) return;
    this.playBeep(330, 0.08, 'square', 0.1);
    setTimeout(() => this.playBeep(660, 0.11, 'triangle', 0.12), 55);
  }

  playExplosion() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 0.35);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playLapFanfare(isFinal = false) {
    const notes = isFinal ? [523, 659, 784, 1046] : [440, 554, 659];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playBeep(f, 0.18, 'triangle', 0.14), idx * 95);
    });
  }

  startBGM() {
    this.stopBGM();
    if (!this.enabled) return;
    this.init();
    // Upbeat arcade marimba/synth bassline
    const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const leadNotes = [523.25, 0, 659.25, 587.33, 523.25, 783.99, 659.25, 0];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.inRace || !this.ctx) return;
      const idx = this.bgmStep % bassNotes.length;
      this.playBeep(bassNotes[idx], 0.11, 'triangle', 0.045);
      if (leadNotes[idx] > 0 && (this.bgmStep % 2 === 0 || Math.random() > 0.35)) {
        this.playBeep(leadNotes[idx], 0.09, 'square', 0.022);
      }
      this.bgmStep++;
    }, 175);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.soundEngine = new SoundEngine();
