/* ==========================================================================
   QUỐC HỘI BÓNG TỐI — Hybrid Classical Audio Engine
   - Mặc định: Web Audio API tổng hợp giai điệu cổ điển (Waltz No. 2,
     Queen of the Night & Nhạc hành khúc áp giải 10 giây) — không cần tải file.
   - Tùy chọn: Chuyển sang chế độ MP3 để ưu tiên phát file thật nếu bạn đã chép
     ./waltz-no2.mp3, ./queen-of-the-night.mp3, ./arrest-10s.mp3 lên GitHub.
   ========================================================================== */

class ClassicalSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.mode = 'synth'; // 'synth' | 'mp3'
    this.currentMood = 'normal'; // 'normal' | 'tense' | 'arrest'
    this.tension = 25;
    this.musicTimer = null;
    this.stepIdx = 0;
    this.activeMp3 = null;
    this.arrestMp3 = null;
    this.arrestTimers = [];
    this.masterGain = null;
    this.onTrackChange = null;
    this.lastLabel = 'Đang tắt';

    // Đường dẫn tương đối tương thích GitHub Pages (thử gốc trước, rồi ./audio/)
    this.mp3Candidates = {
      normal: ['./waltz-no2.mp3', './audio/waltz-no2.mp3'],
      tense: ['./queen-of-the-night.mp3', './audio/queen-of-the-night.mp3'],
      arrest: ['./arrest-10s.mp3', './audio/arrest-10s.mp3']
    };

    // Giai điệu mô phỏng Shostakovich Waltz No. 2 (nhịp 3/4, cung C minor)
    // Mỗi bước = 1 phách (~0.36s). [bassHz, chordHzArray, leadHz]
    this.waltzPattern = [
      // Bar 1: Cm
      [130.8, [311.1, 392.0], 392.0], [0, [311.1, 392.0], 0], [0, [311.1, 392.0], 311.1],
      // Bar 2: Cm
      [98.0,  [311.1, 392.0], 392.0], [0, [311.1, 392.0], 466.2], [0, [311.1, 392.0], 523.3],
      // Bar 3: Fm
      [174.6, [349.2, 415.3], 587.3], [0, [349.2, 415.3], 0], [0, [349.2, 415.3], 523.3],
      // Bar 4: Fm
      [130.8, [349.2, 415.3], 415.3], [0, [349.2, 415.3], 466.2], [0, [349.2, 415.3], 523.3],
      // Bar 5: G7
      [196.0, [293.7, 349.2], 493.9], [0, [293.7, 349.2], 0], [0, [293.7, 349.2], 440.0],
      // Bar 6: G7
      [146.8, [293.7, 349.2], 392.0], [0, [293.7, 349.2], 349.2], [0, [293.7, 349.2], 311.1],
      // Bar 7: Cm
      [130.8, [311.1, 392.0], 293.7], [0, [311.1, 392.0], 311.1], [0, [311.1, 392.0], 349.2],
      // Bar 8: G7 -> resolution
      [196.0, [293.7, 392.0], 392.0], [0, [293.7, 349.2], 0], [0, [293.7, 349.2], 0]
    ];

    // Giai điệu kịch tính mô phỏng Mozart Queen of the Night (D minor staccato)
    this.queenPattern = [
      [146.8, 587.3], [293.7, 698.5], [146.8, 880.0], [293.7, 880.0],
      [146.8, 880.0], [293.7, 932.3], [146.8, 880.0], [220.0, 698.5],
      [110.0, 880.0], [220.0, 698.5], [110.0, 587.3], [220.0, 523.3],
      [116.5, 587.3], [233.1, 784.0], [116.5, 932.3], [233.1, 1046.5],
      [130.8, 1174.7],[261.6, 1046.5],[110.0, 932.3], [220.0, 880.0],
      [146.8, 698.5], [220.0, 880.0], [110.0, 1108.7],[220.0, 880.0]
    ];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  init() {
    this.ensureContext();
    this.enabled = true;
    this.stepIdx = 0;
    this.startBGM(this.currentMood);
  }

  toggle() {
    if (!this.enabled) {
      this.init();
      return true;
    }
    this.enabled = false;
    this.stopAllMusic();
    this.emitLabel('Đang tắt');
    return false;
  }

  toggleMode() {
    this.mode = this.mode === 'synth' ? 'mp3' : 'synth';
    if (this.enabled && this.currentMood !== 'arrest') {
      this.startBGM(this.currentMood);
    }
    return this.mode;
  }

  setStress(tension, isCrisis = false) {
    this.tension = Math.max(0, Math.min(100, tension));
    if (this.currentMood === 'arrest') return;
    const nextMood = (isCrisis || this.tension >= 65) ? 'tense' : 'normal';
    if (nextMood !== this.currentMood) {
      this.currentMood = nextMood;
      if (this.enabled) this.startBGM(nextMood);
    }
  }

  emitLabel(text) {
    this.lastLabel = text;
    if (typeof this.onTrackChange === 'function') this.onTrackChange(text);
  }

  stopAllMusic() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.activeMp3) {
      try { this.activeMp3.pause(); this.activeMp3.currentTime = 0; } catch (_) {}
      this.activeMp3 = null;
    }
    this.clearArrestAudio();
  }

  clearArrestAudio() {
    this.arrestTimers.forEach((id) => clearTimeout(id));
    this.arrestTimers = [];
    if (this.arrestMp3) {
      try { this.arrestMp3.pause(); this.arrestMp3.currentTime = 0; } catch (_) {}
      this.arrestMp3 = null;
    }
  }

  tryLoadMp3(urls, loop = true) {
    return new Promise((resolve) => {
      let idx = 0;
      const attempt = () => {
        if (idx >= urls.length) return resolve(null);
        const a = new Audio();
        a.preload = 'auto';
        a.loop = loop;
        a.volume = 0.55;
        let settled = false;
        const finish = (res) => {
          if (settled) return;
          settled = true;
          a.oncanplaythrough = null;
          a.onerror = null;
          resolve(res);
        };
        a.oncanplaythrough = () => finish(a);
        a.onerror = () => { idx++; attempt(); };
        a.src = urls[idx];
        a.load();
        setTimeout(() => finish(null), 1400);
      };
      attempt();
    });
  }

  async startBGM(mood) {
    this.stopAllMusic();
    this.currentMood = mood;
    if (!this.enabled) return;

    if (this.mode === 'mp3') {
      const found = await this.tryLoadMp3(this.mp3Candidates[mood] || this.mp3Candidates.normal, true);
      if (!this.enabled || this.currentMood !== mood) return;
      if (found) {
        this.activeMp3 = found;
        found.play().catch(() => {});
        this.emitLabel(mood === 'tense' ? 'Queen of the Night (MP3)' : 'Waltz No. 2 (MP3)');
        return;
      }
      // Fallback sang synth nếu chưa có file MP3
    }

    this.stepIdx = 0;
    if (mood === 'tense') {
      this.emitLabel('Queen of the Night (Synth)');
      this.tickQueen();
    } else {
      this.emitLabel('Waltz No. 2 (Synth)');
      this.tickWaltz();
    }
  }

  tickWaltz() {
    if (!this.enabled || this.currentMood !== 'normal' || !this.ctx) return;
    const [bass, chord, lead] = this.waltzPattern[this.stepIdx % this.waltzPattern.length];
    const beatMs = this.tension >= 45 ? 320 : 370;

    if (bass > 0) this.playNote(bass, 'triangle', 0.28, 0.06);
    chord.forEach((f) => this.playNote(f, 'sine', 0.16, 0.018));
    if (lead > 0) this.playNote(lead, 'triangle', 0.27, 0.045, 0.01);

    this.stepIdx++;
    this.musicTimer = setTimeout(() => this.tickWaltz(), beatMs);
  }

  tickQueen() {
    if (!this.enabled || this.currentMood !== 'tense' || !this.ctx) return;
    const [bass, lead] = this.queenPattern[this.stepIdx % this.queenPattern.length];
    const stepMs = this.tension >= 85 ? 165 : 195;

    this.playNote(bass, 'sawtooth', 0.11, 0.032);
    this.playNote(lead, 'triangle', 0.10, 0.042, 0.005);

    this.stepIdx++;
    this.musicTimer = setTimeout(() => this.tickQueen(), stepMs);
  }

  // ---- CẢNH ÁP GIẢI 10 GIÂY ĐỒNG BỘ ----
  async playArrest10s() {
    this.currentMood = 'arrest';
    if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; }
    if (this.activeMp3) { try { this.activeMp3.pause(); } catch (_) {} }

    if (!this.enabled) return;
    this.ensureContext();
    this.emitLabel('Áp giải 10 giây...');

    if (this.mode === 'mp3') {
      const mp3 = await this.tryLoadMp3(this.mp3Candidates.arrest, false);
      if (mp3 && this.currentMood === 'arrest' && this.enabled) {
        this.arrestMp3 = mp3;
        mp3.volume = 0.72;
        mp3.play().catch(() => {});
        this.emitLabel('arrest-10s.mp3');
        return;
      }
    }

    // Fallback Web Audio API kịch tính 10.0 giây
    this.playFireGavel();
    // Siren pulse nhẹ lúc đầu (0.2s - 1.6s)
    [0.2, 0.8, 1.4].forEach((t) => {
      this.arrestTimers.push(setTimeout(() => {
        this.playTone('sine', 740, 520, 0.25, 0.055);
      }, t * 1000));
    });

    // Nhịp hành khúc dồn dập (1.8s -> 8.6s)
    const marchNotes = [146.8, 146.8, 174.6, 146.8, 130.8, 146.8, 164.8, 146.8];
    let idx = 0;
    for (let ms = 1800; ms <= 8600; ms += 420) {
      const freq = marchNotes[idx % marchNotes.length];
      const accent = idx % 2 === 0;
      this.arrestTimers.push(setTimeout(() => {
        if (!this.enabled || this.currentMood !== 'arrest') return;
        this.playTone(accent ? 'sawtooth' : 'triangle', freq, freq * 0.92, 0.22, accent ? 0.065 : 0.042);
        this.playNoiseBurst(0.06, 0.045);
      }, ms));
      idx++;
    }

    // Tiếng còng tay kim loại lúc 4.3s
    this.arrestTimers.push(setTimeout(() => {
      this.playTone('square', 1950, 2400, 0.05, 0.045);
      setTimeout(() => this.playTone('square', 2200, 1800, 0.07, 0.045), 90);
    }, 4300));

    // Tiếng búa & đóng sáp niêm phong lúc 8.85s - 9.4s
    this.arrestTimers.push(setTimeout(() => {
      this.playGavel();
      this.playTone('sawtooth', 98, 42, 0.65, 0.14);
    }, 8850));
    this.arrestTimers.push(setTimeout(() => {
      this.playNoiseBurst(0.18, 0.10);
      this.playTone('triangle', 260, 75, 0.22, 0.14);
    }, 9350));
  }

  endArrest10s(isCrisis = false) {
    this.clearArrestAudio();
    this.currentMood = (isCrisis || this.tension >= 65) ? 'tense' : 'normal';
    if (this.enabled) this.startBGM(this.currentMood);
  }

  // ---- SFX & NOTES ----
  playNote(freq, type = 'triangle', dur = 0.2, vol = 0.05, attack = 0.015) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.masterGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playTone(type, f1, f2, dur, vol = 0.08) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.masterGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playNoiseBurst(dur = 0.08, vol = 0.05) {
    if (!this.enabled || !this.ctx) return;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain);
    gain.connect(this.masterGain || this.ctx.destination);
    src.start();
  }

  playPaper()     { this.playNoiseBurst(0.06, 0.035); this.playTone('triangle', 880, 320, 0.07, 0.03); }
  playWhisper()   { this.playTone('sine', 1120, 620, 0.14, 0.032); }
  playAlert()     { this.playTone('triangle', 880, 1175, 0.18, 0.085); }
  playCool()      { this.playTone('sine', 660, 990, 0.25, 0.065); }
  playCoin() {
    this.playTone('sine', 987, 987, 0.10, 0.07);
    setTimeout(() => this.playTone('sine', 1318, 1318, 0.16, 0.07), 65);
  }
  playAngry()     { this.playTone('sawtooth', 165, 70, 0.26, 0.09); }
  playGavel() {
    this.playTone('triangle', 220, 52, 0.10, 0.22);
    this.playNoiseBurst(0.05, 0.09);
    setTimeout(() => {
      this.playTone('triangle', 195, 48, 0.12, 0.24);
      this.playNoiseBurst(0.05, 0.10);
    }, 190);
  }
  playFireGavel() {
    this.playTone('sawtooth', 130, 34, 0.34, 0.19);
    this.playNoiseBurst(0.09, 0.11);
    setTimeout(() => this.playTone('triangle', 180, 44, 0.22, 0.22), 140);
  }
  playSeal() {
    [261.6, 329.6, 392.0, 523.3, 659.3].forEach((f, i) =>
      setTimeout(() => this.playTone('sawtooth', f, f * 1.015, 0.32, 0.075), i * 85)
    );
  }
  playVoteCard(yes, abstain = false) {
    if (abstain) { this.playTone('sine', 420, 380, 0.14, 0.05); return; }
    this.playTone(yes ? 'sine' : 'sawtooth', yes ? 587 : 220, yes ? 880 : 140, 0.14, 0.08);
  }
  playTie() {
    this.playTone('sawtooth', 260, 260, 0.18, 0.08);
    setTimeout(() => this.playTone('sawtooth', 246, 200, 0.26, 0.09), 180);
  }
  playShutdown() {
    [196, 155.6, 130.8, 98].forEach((f, i) =>
      setTimeout(() => this.playTone('sawtooth', f, f * 0.92, 0.38, 0.11), i * 160)
    );
  }
  playWin() {
    [523.3, 659.3, 784.0, 1046.5].forEach((f, i) =>
      setTimeout(() => this.playTone('triangle', f, f, 0.28, 0.09), i * 105)
    );
  }
  playLose() {
    [329.6, 293.7, 261.6, 196.0].forEach((f, i) =>
      setTimeout(() => this.playTone('sawtooth', f, f, 0.3, 0.07), i * 145)
    );
  }
}
