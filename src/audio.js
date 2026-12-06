// 音效引擎：纯 WebAudio 实时合成（零外部文件）+ MediaStreamDestination 录屏混音 + OfflineAudioContext 离线 WAV 导出
let AC = null, master = null, recDest = null, getS = () => ({});
let noiseBuf = null;
let sfxHook = null;

export function initAudio(getSettings) {
  getS = getSettings;
  const unlock = () => { ensure(); if (AC && AC.state !== 'running') AC.resume().catch(() => {}); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));
}
function ensure() {
  if (AC) return AC;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  AC = new Ctx();
  master = AC.createGain(); master.gain.value = 1;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
  master.connect(comp); comp.connect(AC.destination);
  recDest = AC.createMediaStreamDestination(); comp.connect(recDest);
  return AC;
}
export function resumeAudio() { ensure(); return AC && AC.state !== 'running' ? AC.resume().catch(() => {}) : Promise.resolve(); }
export function audioTrack() { ensure(); return recDest ? recDest.stream.getAudioTracks()[0] : null; }
export function audioState() { return AC ? AC.state : 'none'; }
export function setSfxHook(fn) { sfxHook = fn; }

function noise() {
  if (!noiseBuf) {
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
}
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function tone(out, type, f0, f1, t, a, d, peak) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
  env(g, t, a, peak, d);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05);
}
function burst(out, t, dur, peak, type, f, q = 1, f1) {
  const n = noise(), bp = AC.createBiquadFilter(), g = AC.createGain();
  bp.type = type; bp.frequency.setValueAtTime(f, t);
  if (f1) bp.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  bp.Q.value = q;
  env(g, t, Math.min(0.004, dur * 0.2), peak, dur);
  n.connect(bp); bp.connect(g); g.connect(out); n.start(t); n.stop(t + dur + 0.05);
}

const SYNTH = {
  // 点击轻脆塑料“嗒”
  Tap(out, t) {
    tone(out, 'triangle', 760, 420, t, 0.002, 0.055, 0.28);
    burst(out, t, 0.025, 0.16, 'bandpass', 2400, 2);
  },
  // 旋转顺滑棘轮“咔哒”
  Rotate(out, t) {
    tone(out, 'sine', 620, 980, t, 0.003, 0.065, 0.24);
    burst(out, t, 0.03, 0.22, 'bandpass', 3200, 2.5, 1800);
  },
  // 银色双扣清脆金属弹开“叮咔”
  Break(out, t) {
    tone(out, 'triangle', 1480, 2240, t, 0.002, 0.14, 0.34);
    tone(out, 'sine', 2960, 2600, t + 0.015, 0.002, 0.16, 0.2);
    burst(out, t, 0.04, 0.28, 'highpass', 3800, 1);
  },
  // 解环脱离“啵叮”+ 轻上扬音
  Free(out, t) {
    tone(out, 'sine', 520, 1180, t, 0.004, 0.12, 0.36);
    tone(out, 'triangle', 1046.5, 1318.5, t + 0.04, 0.004, 0.22, 0.28);
    burst(out, t, 0.05, 0.15, 'bandpass', 1800, 1.5, 3600);
  },
  // L型插销抽出“嗖——嗒”
  Bar(out, t) {
    burst(out, t, 0.18, 0.3, 'bandpass', 1100, 1.2, 3400);
    tone(out, 'sine', 420, 880, t + 0.02, 0.005, 0.16, 0.26);
    tone(out, 'triangle', 1320, 1760, t + 0.14, 0.003, 0.12, 0.22);
  },
  // 锁死卡住“咚咚”低闷金属碰
  Lock(out, t) {
    tone(out, 'triangle', 260, 170, t, 0.002, 0.07, 0.32);
    tone(out, 'triangle', 220, 150, t + 0.075, 0.002, 0.08, 0.26);
  },
  // 连消赞美清亮琶音
  Combo(out, t) {
    [587.3, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      tone(out, 'triangle', f, f, t + i * 0.045, 0.003, 0.22, 0.24);
    });
  },
  // 提示闪光音
  Hint(out, t) {
    tone(out, 'sine', 880, 1320, t, 0.004, 0.14, 0.26);
    tone(out, 'sine', 1320, 1760, t + 0.09, 0.004, 0.18, 0.24);
  },
  // 通关胜利号角
  Win(out, t) {
    [[523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.28], [1318.5, 0.42]].forEach(([f, dt]) => {
      tone(out, 'sawtooth', f, f, t + dt, 0.01, 0.34, 0.14);
      tone(out, 'triangle', f, f, t + dt, 0.01, 0.42, 0.24);
    });
    for (let i = 0; i < 8; i++) {
      tone(out, 'sine', 2000 + i * 240, 2200 + i * 240, t + 0.3 + i * 0.055, 0.003, 0.2, 0.06);
    }
  },
  // 超时失败音
  Fail(out, t) {
    tone(out, 'sawtooth', 300, 130, t, 0.01, 0.45, 0.18);
    tone(out, 'triangle', 240, 100, t + 0.06, 0.01, 0.48, 0.24);
  },
};

export const SFX_NAMES = Object.keys(SYNTH);

export function sfx(name, opt = {}) {
  const S = getS();
  const vol = (S.sfxVolume ?? 0.8) * (S['sfx' + name + 'Vol'] ?? 1) * (opt.vol ?? 1);
  const audible = !(S.sfxMute || S['sfx' + name] === false) && vol > 0.001;
  if (sfxHook) try { sfxHook(name, vol, opt, audible); } catch (e) { console.warn(e); }
  if (!audible) return;
  if (!ensure() || AC.state !== 'running') return;
  const g = AC.createGain(); g.gain.value = vol; g.connect(master);
  try {
    const tt = AC.currentTime + 0.005 + (opt.delay || 0);
    if (SYNTH[name]) SYNTH[name](g, tt);
  } catch (e) { console.warn(e); }
  setTimeout(() => g.disconnect(), 2600);
}

export async function renderSfxOffline(events, duration, sampleRate = 44100) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Off) return null;
  const len = Math.max(1, Math.ceil((duration + 0.05) * sampleRate));
  const off = new Off(1, len, sampleRate);
  const saveAC = AC, saveNoise = noiseBuf;
  AC = off; noiseBuf = null;
  try {
    const comp = off.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.connect(off.destination);
    for (const e of events) {
      const g = off.createGain(); g.gain.value = e.vol; g.connect(comp);
      try { const tt = e.t + 0.005 + (e.delay || 0); if (SYNTH[e.name]) SYNTH[e.name](g, tt); } catch (err) { console.warn(err); }
    }
  } finally { AC = saveAC; noiseBuf = saveNoise; }
  return off.startRendering();
}

export function encodeWav(buf) {
  const ch = 1, sr = buf.sampleRate, d = buf.getChannelData(0), n = d.length;
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true);
  out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, d[i])); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
  return new Uint8Array(out.buffer);
}
