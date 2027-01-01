/**
 * Synthesized Web Audio sound effects & optional haptic feedback.
 * Zero external audio assets needed — works offline in Android PWA!
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;

  // Continuous stadium crowd audio graph
  private crowdActive = false;
  private crowdDesired = false;
  private crowdScale = 0.85;
  private crowdTargetExcitement = 0.12;
  private crowdMaster: GainNode | null = null;
  private crowdBedGain: GainNode | null = null;
  private crowdMurmurGain: GainNode | null = null;
  private crowdRoarGain: GainNode | null = null;
  private crowdRoarFilter: BiquadFilterNode | null = null;
  private crowdNodes: AudioNode[] = [];
  private crowdSources: AudioScheduledSourceNode[] = [];

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.crowdMaster && this.ctx) {
      const t = this.ctx.currentTime;
      this.crowdMaster.gain.cancelScheduledValues(t);
      this.crowdMaster.gain.setTargetAtTime(muted || !this.crowdDesired ? 0 : 1, t, 0.12);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.crowdDesired && !this.crowdActive) {
      this.initCrowdGraph();
    }
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    // 4-second seamless pink noise loop for rich warm stadium crowd roar (zero static hiss!)
    const pLen = this.ctx.sampleRate * 4;
    const pBuf = this.ctx.createBuffer(1, pLen, this.ctx.sampleRate);
    const pData = pBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }
    // Short crossfade at loop seam so looping is completely click-free
    const fadeSamples = Math.floor(this.ctx.sampleRate * 0.08);
    for (let i = 0; i < fadeSamples; i++) {
      const alpha = i / fadeSamples;
      pData[i] = pData[i] * alpha + pData[pLen - fadeSamples + i] * (1 - alpha);
    }
    this.pinkNoiseBuffer = pBuf;
  }

  private vibrate(pattern: number | number[]) {
    if (this.muted) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration failures on restricted browsers
    }
  }

  playKick(power = 0.6) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, power));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 + clamped * 55, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);

    gain.gain.setValueAtTime(0.24 * clamped + 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);

    if (clamped > 0.65) {
      this.vibrate(18);
    }
  }

  playPass() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.075);

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playPost(isCrossbar = false) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const base = isCrossbar ? 1.18 : 1.0;
    const freqs = [340 * base, 512 * base, 840 * base];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.38);

      gain.gain.setValueAtTime(0.14 / (idx + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.42);
    });
    this.vibrate([20, 30, 15]);
  }

  playBounce(intensity = 0.5) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const c = Math.max(0.12, Math.min(1, intensity));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105 + c * 42, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.065);
    gain.gain.setValueAtTime(0.11 * c, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playHeader() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.095);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
    this.vibrate(14);
  }

  playFinesseWhoosh(power = 0.6) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const c = Math.max(0.2, Math.min(1, power));
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.09);
    filter.frequency.exponentialRampToValueAtTime(640, t + 0.24);
    filter.Q.value = 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.09 * c, t + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.27);
  }

  playNetSwish() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(620, t + 0.28);
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.36);
  }

  playPokeTackle() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Soft grass scuff + crisp boot-ball click
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(760, t);
    filter.frequency.exponentialRampToValueAtTime(360, t + 0.09);
    filter.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.11, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.11);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.055);
    oGain.gain.setValueAtTime(0.13, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
    this.vibrate(10);
  }

  playCallPass() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.085].forEach((off, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const base = idx === 0 ? 520 : 660;
      osc.frequency.setValueAtTime(base, t + off);
      osc.frequency.exponentialRampToValueAtTime(base * 1.12, t + off + 0.065);
      gain.gain.setValueAtTime(0.075, t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + off);
      osc.stop(t + off + 0.08);
    });
  }

  playTackle() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.linearRampToValueAtTime(260, t + 0.16);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.2);
    this.vibrate(14);
  }

  playWhistle(kind: boolean | 'SINGLE' | 'DOUBLE' | 'KICKOFF' | 'HALFTIME' | 'FULLTIME' | 'FOUL' = false) {
    if (this.muted || !this.ctx) return;
    const blast = (offset: number, dur: number, pitch = 2680) => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + offset;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, t);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(34, t);
      lfoGain.gain.setValueAtTime(70, t);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
      gain.gain.setValueAtTime(0.09, t + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.02);
      lfo.stop(t + dur + 0.02);
    };

    const mode = kind === true ? 'DOUBLE' : kind === false ? 'SINGLE' : kind;
    if (mode === 'FULLTIME') {
      blast(0, 0.16, 2660);
      blast(0.22, 0.18, 2680);
      blast(0.46, 0.52, 2720);
    } else if (mode === 'HALFTIME' || mode === 'DOUBLE') {
      blast(0, 0.18, 2660);
      blast(0.26, 0.42, 2700);
    } else if (mode === 'FOUL') {
      blast(0, 0.36, 2740);
      blast(0.42, 0.24, 2680);
    } else if (mode === 'KICKOFF') {
      blast(0, 0.24, 2640);
    } else {
      blast(0, 0.34, 2680);
    }
  }

  playGoal(isHome: boolean) {
    if (this.muted || !this.ctx) return;
    this.playNetSwish();
    this.playWhistle('SINGLE');
    this.playCrowdReaction('GOAL_ROAR');

    if (isHome) {
      const notes = [392, 523.25, 659.25];
      notes.forEach((freq, i) => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + 0.12 + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      });
      this.vibrate([40, 35, 70]);
    } else {
      this.vibrate([50, 40, 30]);
    }
  }

  playSave() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.09);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
    this.vibrate(12);
  }

  playVictory() {
    if (this.muted || !this.ctx) return;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  playCard(isRed: boolean) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = isRed ? [330, 220] : [440, 523.25];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isRed ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      gain.gain.setValueAtTime(0.09, t + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.3);
    });
    this.vibrate(isRed ? [35, 30, 60] : [25, 25]);
  }

  private lastHoverAt = 0;

  playHover() {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 55) return;
    this.lastHoverAt = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.024);
    gain.gain.setValueAtTime(0.018, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  playTap() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, t);
    osc.frequency.exponentialRampToValueAtTime(290, t + 0.045);
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);

    const shimmer = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(1120, t);
    shimmer.frequency.exponentialRampToValueAtTime(840, t + 0.03);
    sGain.gain.setValueAtTime(0.024, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    shimmer.connect(sGain);
    sGain.connect(this.ctx.destination);
    shimmer.start(t);
    shimmer.stop(t + 0.04);
  }

  playToggle() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.038);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.044);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playConfirm() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const start = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.075, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  playBack() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [440, 293.66];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const start = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.055, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  }

  playSplashStart() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Warm console championship chord + sparkle bell sweep
    const chord = [261.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const start = t + i * 0.032;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.095 : 0.068, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.44);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });

    if (this.pinkNoiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, t);
      filter.frequency.exponentialRampToValueAtTime(1400, t + 0.24);
      filter.Q.setValueAtTime(1.1, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t);
      nGain.gain.linearRampToValueAtTime(0.11, t + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.38);
    }
    this.vibrate(18);
  }

  private initCrowdGraph() {
    if (this.crowdActive || !this.ctx || !this.pinkNoiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, t);
    master.connect(ctx.destination);

    // Source 1: Warm deep stadium rumble bed (lowpass + subtle lowshelf)
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = this.pinkNoiseBuffer;
    bedSrc.loop = true;

    const bedLowpass = ctx.createBiquadFilter();
    bedLowpass.type = 'lowpass';
    bedLowpass.frequency.setValueAtTime(340, t);
    bedLowpass.Q.setValueAtTime(0.65, t);

    const bedShelf = ctx.createBiquadFilter();
    bedShelf.type = 'lowshelf';
    bedShelf.frequency.setValueAtTime(125, t);
    bedShelf.gain.setValueAtTime(4.5, t);

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.32 * this.crowdScale, t);

    bedSrc.connect(bedLowpass);
    bedLowpass.connect(bedShelf);
    bedShelf.connect(bedGain);
    bedGain.connect(master);

    // Source 2: Crowd voices & organic chant waves (dual drifting bandpass formants)
    const murSrc = ctx.createBufferSource();
    murSrc.buffer = this.pinkNoiseBuffer;
    murSrc.loop = true;
    murSrc.playbackRate.setValueAtTime(0.94, t);

    const murBp1 = ctx.createBiquadFilter();
    murBp1.type = 'bandpass';
    murBp1.frequency.setValueAtTime(540, t);
    murBp1.Q.setValueAtTime(1.15, t);

    const murBp2 = ctx.createBiquadFilter();
    murBp2.type = 'bandpass';
    murBp2.frequency.setValueAtTime(1080, t);
    murBp2.Q.setValueAtTime(1.4, t);

    const murGain = ctx.createGain();
    murGain.gain.setValueAtTime(0.24 * this.crowdScale, t);

    // Slow organic breathing LFO modulating the crowd murmur
    const lfo1 = ctx.createOscillator();
    lfo1.type = 'sine';
    lfo1.frequency.setValueAtTime(0.16, t);
    const lfo1Gain = ctx.createGain();
    lfo1Gain.gain.setValueAtTime(140, t);
    lfo1.connect(lfo1Gain);
    lfo1Gain.connect(murBp1.frequency);

    const lfo2 = ctx.createOscillator();
    lfo2.type = 'sine';
    lfo2.frequency.setValueAtTime(0.24, t);
    const lfo2Gain = ctx.createGain();
    lfo2Gain.gain.setValueAtTime(0.055 * this.crowdScale, t);
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(murGain.gain);

    murSrc.connect(murBp1);
    murSrc.connect(murBp2);
    murBp1.connect(murGain);
    murBp2.connect(murGain);
    murGain.connect(master);

    // Source 3: High-energy excitement / goal roar swell
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = this.pinkNoiseBuffer;
    roarSrc.loop = true;
    roarSrc.playbackRate.setValueAtTime(1.09, t);

    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(780, t);
    roarFilter.Q.setValueAtTime(0.6, t);

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.02 * this.crowdScale, t);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(master);

    bedSrc.start(t, Math.random() * 2);
    murSrc.start(t, Math.random() * 2);
    roarSrc.start(t, Math.random() * 2);
    lfo1.start(t);
    lfo2.start(t);

    this.crowdMaster = master;
    this.crowdBedGain = bedGain;
    this.crowdMurmurGain = murGain;
    this.crowdRoarGain = roarGain;
    this.crowdRoarFilter = roarFilter;
    this.crowdSources = [bedSrc, murSrc, roarSrc, lfo1, lfo2];
    this.crowdNodes = [
      master, bedLowpass, bedShelf, bedGain,
      murBp1, murBp2, murGain, lfo1Gain, lfo2Gain,
      roarFilter, roarGain,
    ];
    this.crowdActive = true;

    master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.35);
    this.setCrowdLevel(this.crowdTargetExcitement, this.crowdScale);
  }

  startContinuousCrowd(scale = 0.85) {
    this.crowdScale = Math.max(0.25, Math.min(1.25, scale));
    this.crowdDesired = true;
    if (!this.ctx) return; // Will start automatically as soon as unlock() runs on first tap
    if (!this.crowdActive) {
      this.initCrowdGraph();
    } else if (this.crowdMaster) {
      const t = this.ctx.currentTime;
      this.crowdMaster.gain.cancelScheduledValues(t);
      this.crowdMaster.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.28);
      this.setCrowdLevel(this.crowdTargetExcitement, this.crowdScale);
    }
  }

  setCrowdLevel(excitement: number, scale?: number) {
    const ex = Math.max(0, Math.min(1, excitement));
    this.crowdTargetExcitement = ex;
    if (scale !== undefined) {
      this.crowdScale = Math.max(0.25, Math.min(1.25, scale));
    }
    if (!this.crowdActive || !this.ctx || !this.crowdBedGain || !this.crowdMurmurGain || !this.crowdRoarGain || !this.crowdRoarFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    const s = this.crowdScale;
    this.crowdBedGain.gain.setTargetAtTime((0.28 + ex * 0.36) * s, t, 0.22);
    this.crowdMurmurGain.gain.setTargetAtTime((0.20 + ex * 0.34) * s, t, 0.2);
    this.crowdRoarGain.gain.setTargetAtTime((0.02 + Math.pow(ex, 1.35) * 0.62) * s, t, 0.16);
    this.crowdRoarFilter.frequency.setTargetAtTime(720 + ex * 520, t, 0.25);
  }

  playCrowdReaction(kind: 'GASP' | 'CHEER' | 'BOO' | 'GOAL_ROAR') {
    if (this.muted || !this.ctx || !this.pinkNoiseBuffer || !this.crowdDesired) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    src.loop = kind === 'GOAL_ROAR';

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = ctx.createGain();
    const s = this.crowdScale;

    if (kind === 'GOAL_ROAR') {
      filter.frequency.setValueAtTime(520, t);
      filter.frequency.exponentialRampToValueAtTime(1180, t + 0.55);
      filter.frequency.exponentialRampToValueAtTime(840, t + 3.4);
      filter.Q.setValueAtTime(0.55, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.75 * s, t + 0.28);
      gain.gain.setValueAtTime(0.68 * s, t + 1.5);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 3.8);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 3.9);
    } else if (kind === 'GASP') {
      // Collective "OHHH!" on post hit / great save
      filter.frequency.setValueAtTime(980, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + 0.65);
      filter.Q.setValueAtTime(1.5, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.46 * s, t + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 1.0);
    } else if (kind === 'BOO') {
      // Low rolling crowd disapproval on fouls / cards
      filter.frequency.setValueAtTime(340, t);
      filter.frequency.linearRampToValueAtTime(280, t + 1.1);
      filter.Q.setValueAtTime(1.2, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.34 * s, t + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 1.4);
    } else {
      // Rising cheer burst
      filter.frequency.setValueAtTime(640, t);
      filter.frequency.exponentialRampToValueAtTime(1060, t + 0.6);
      filter.Q.setValueAtTime(0.8, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.40 * s, t + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 1.3);
    }
  }

  stopContinuousCrowd() {
    this.crowdDesired = false;
    if (!this.crowdActive || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.crowdMaster) {
      this.crowdMaster.gain.cancelScheduledValues(t);
      this.crowdMaster.gain.setTargetAtTime(0, t, 0.08);
    }
    const sources = this.crowdSources;
    const nodes = this.crowdNodes;
    this.crowdSources = [];
    this.crowdNodes = [];
    this.crowdMaster = null;
    this.crowdBedGain = null;
    this.crowdMurmurGain = null;
    this.crowdRoarGain = null;
    this.crowdRoarFilter = null;
    this.crowdActive = false;
    window.setTimeout(() => {
      sources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      });
      nodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // already disconnected
        }
      });
    }, 260);
  }
}

export const sound = new SoundManager();
