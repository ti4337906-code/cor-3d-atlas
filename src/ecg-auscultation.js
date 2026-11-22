/**
 * Real-Time Cardiac Cycle ECG Monitor (Canvas) + Web Audio API Heart Sounds & Murmurs
 * 100% offline, synced with the 3D Heartbeat and 3D Conduction System (SA -> AV -> His -> Purkinje).
 */

export const AUSCULTATION_PROFILES = {
  normal: {
    id: 'normal',
    label: 'Normal S1–S2',
    focus: 'Tüm Odaklar',
    desc: 'S1 (Mitral/Triküspit kapanması) ve S2 (Aort/Pulmoner kapanması) net, üfürüm yok.'
  },
  aortic_stenosis: {
    id: 'aortic_stenosis',
    label: 'Aort Darlığı (AS)',
    focus: '2. İKA Sağ Sternal Kenar',
    desc: 'S1–S2 arasında kreşendo-dekreşendo (elmas şekilli) sistolik ejeksiyon üfürümü; karotislere yayılır.'
  },
  mitral_regurg: {
    id: 'mitral_regurg',
    label: 'Mitral Yetmezlik (MY)',
    focus: '5. İKA Sol MKH (Apeks)',
    desc: 'S1’den S2’ye kadar eşit şiddette holosistolik (pansistolik) üfürüm; aksillaya yayılır.'
  },
  s3_gallop: {
    id: 's3_gallop',
    label: 'S3 Gallop (KY)',
    focus: 'Apeks (Sol Yan Dekübit)',
    desc: 'Erken diyastolde hızlı ventriküler doluş sesi (Lub-Dub-Ta); kalp yetmezliği / hacim yüklenmesinde duyulur.'
  }
};

/**
 * Pure ECG voltage function y(phase) for phase in [0, 1).
 * mode: 'normal' | 'stemi' | 'depression'
 */
export function sampleECGVoltage(phase, mode = 'normal') {
  const p = ((phase % 1) + 1) % 1;
  let v = 0;

  // P wave (atrial depolarization): 0.08 .. 0.18
  if (p >= 0.08 && p <= 0.18) {
    v += 0.18 * Math.sin(((p - 0.08) / 0.10) * Math.PI);
  }
  // Q dip: 0.22 .. 0.24
  if (p >= 0.22 && p < 0.24) {
    v -= 0.16 * Math.sin(((p - 0.22) / 0.02) * Math.PI);
  }
  // R peak (ventricular depolarization): 0.24 .. 0.285
  if (p >= 0.24 && p < 0.285) {
    v += 1.0 * Math.sin(((p - 0.24) / 0.045) * Math.PI);
  }
  // S dip: 0.285 .. 0.315
  if (p >= 0.285 && p < 0.315) {
    v -= 0.26 * Math.sin(((p - 0.285) / 0.03) * Math.PI);
  }
  // ST segment (0.315 .. 0.44): normal isoelectric, STEMI elevated tombstone, LMCA depression
  if (p >= 0.315 && p <= 0.48) {
    const stEnv = Math.sin(((p - 0.315) / 0.165) * Math.PI);
    if (mode === 'stemi') v += 0.42 * stEnv;
    else if (mode === 'depression') v -= 0.26 * stEnv;
  }
  // T wave (ventricular repolarization): 0.42 .. 0.60
  if (p >= 0.42 && p <= 0.60) {
    const amp = mode === 'stemi' ? 0.46 : 0.30;
    v += amp * Math.sin(((p - 0.42) / 0.18) * Math.PI);
  }
  return v;
}

export function createLiveECGMonitor(canvasEl) {
  const ctx = canvasEl.getContext('2d');
  const history = new Float32Array(220);
  let lastPhase = -1;

  function render(phase, { mode = 'normal', leadLabel = 'DII (Normal Sinüs)', bpm = 70 } = {}) {
    const w = canvasEl.width;
    const h = canvasEl.height;

    // Shift trace smoothly whenever phase advances
    if (lastPhase < 0 || Math.abs(phase - lastPhase) > 0.002) {
      history.copyWithin(0, 1);
      history[history.length - 1] = sampleECGVoltage(phase, mode);
      lastPhase = phase;
    }

    ctx.fillStyle = '#0c1016';
    ctx.fillRect(0, 0, w, h);

    // Subtle ECG millimeter grid
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.10)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 18) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Waveform
    const strokeCol = mode === 'stemi' ? '#f97316' : (mode === 'depression' ? '#facc15' : '#22c55e');
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const midY = h * 0.62;
    const scaleY = h * 0.42;
    for (let i = 0; i < history.length; i++) {
      const x = (i / (history.length - 1)) * w;
      const y = midY - history[i] * scaleY;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Header label
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10px -apple-system, sans-serif';
    ctx.fillText(`${leadLabel}  •  ${bpm} bpm`, 6, 12);
  }

  return { render };
}

export function createHeartSoundEngine() {
  let audioCtx = null;
  let enabled = false;
  let profile = 'normal';
  let lastBucket = -1;

  function ensureCtx() {
    if (!audioCtx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playThump(freqStart, freqEnd, duration, gainPeak) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playMurmurNoise(duration, shape) {
    if (!audioCtx) return;
    const sampleRate = audioCtx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buf = audioCtx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = shape === 'diamond' ? Math.sin((i / len) * Math.PI) : 0.75;
      data[i] = (Math.random() * 2 - 1) * env * 0.16;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.4;
    src.connect(filter).connect(audioCtx.destination);
    src.start();
  }

  function update(phase) {
    if (!enabled) return;
    ensureCtx();
    if (!audioCtx) return;

    // Trigger S1 at phase ~0.25 (QRS), S2 at phase ~0.55 (end systole), S3 at phase ~0.68
    const b = Math.floor(phase * 20);
    if (b === lastBucket) return;
    lastBucket = b;

    if (b === 5) {
      // S1 ("Lub")
      playThump(92, 42, 0.11, 0.38);
      if (profile === 'aortic_stenosis') playMurmurNoise(0.24, 'diamond');
      else if (profile === 'mitral_regurg') playMurmurNoise(0.26, 'plateau');
    } else if (b === 11) {
      // S2 ("Dub")
      playThump(130, 58, 0.085, 0.30);
    } else if (b === 14 && profile === 's3_gallop') {
      // S3 ("Ta")
      playThump(68, 36, 0.075, 0.22);
    }
  }

  return {
    setEnabled(val) {
      enabled = !!val;
      if (enabled) ensureCtx();
    },
    setProfile(p) {
      if (AUSCULTATION_PROFILES[p]) profile = p;
    },
    getProfile() { return profile; },
    isEnabled() { return enabled; },
    update
  };
}
