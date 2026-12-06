// 解环大师（一环套一环）· 核玩工具主程序
// 2D 显示列表合成（绘制即记录）+ 拖动/点击转环 + L型插销滑动 + 自动通关拟人手指 + 录屏 + AE / H5 试玩导出
import { DEFAULTS, SCHEMA, SETTINGS_VERSION } from './settings.js';
import { THEMES, THEME_KEYS, themeDefaults } from './themes/index.js';
import { loadFonts, FONT } from './fonts.js';
import { initAudio, sfx, resumeAudio, audioTrack, audioState, SFX_NAMES } from './audio.js';
import { createAERecorder } from './ae/recorder.js';
import {
  exportH5PlayableFromPage, applyPlayableMode, isPlayableNoHand,
  applyH5DevicePresetToSettings, markH5DeviceCustomIfSizeEdited, bindEditorDevicePreview,
} from './h5/index.js';
import { DEFAULT_HAND as __H5_DEFAULT_HAND } from './default_hand.js';
import {
  BOARD, LEVELS, PALETTE, CUSTOM, CUSTOM_DRAFT_N, customDefFor,
  makeLevel, newState, cloneState, applyRotate, applyPullBar, applyEliminate,
  canRotate, canPullBar, isLinkActive, activeAnglesOnRing, bestTapAngle, solve,
  normAng, angDiff, shortDelta, DEG,
} from './core.js';
import { createBuilder, loadCustomList } from './builder.js';
import * as ART from './art.js';

const H5_NO_HAND = isPlayableNoHand();
const LS_KEY = 'ringUntangleTool.settings.v3';
let S = loadSettings();
initAudio(() => S);

function loadSettings() {
  try {
    const j = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    if ('handImage' in j && (typeof j.handImage !== 'string' || (j.handImage && !/^data:image\/(png|webp|gif|jpe?g);/i.test(j.handImage)))) j.handImage = '';
    return { ...DEFAULTS, ...themeDefaults(DEFAULTS, j.theme), ...j, settingsVersion: SETTINGS_VERSION };
  } catch (e) { return { ...DEFAULTS, ...themeDefaults(DEFAULTS, DEFAULTS.theme) }; }
}
let saveTimer = 0;
function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = 0;
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
    catch (e) { toast('本地保存失败（图片过大），请用“导出设置”保存'); }
  }, 300);
}
window.addEventListener('pagehide', () => {
  if (!saveTimer) return; clearTimeout(saveTimer);
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { }
});

// ---------------- DOM / 画布 ----------------
const $ = s => document.querySelector(s);
const canvas = $('#stage');
let ctx = canvas.getContext('2d');
let W = 720, H = 1600, U = 1;
const IMG = {};
function loadImg(key) {
  const src = S[key];
  if (!src) { IMG[key] = null; if (key === 'handImage') { drawHandPreview(); updateCursor(); } return; }
  const im = new Image();
  im.onload = () => { if (S[key] !== src) return; IMG[key] = im; if (key === 'handImage') { drawHandPreview(); updateCursor(); } };
  im.src = src;
}
function endCardHidesHand() { return !!(S.endCard && !S.endCardHand && G && G.panel === 'end'); }
function handCursorHidden() { return !H5_NO_HAND && !!(S.hideCursor && IMG.handImage && !endCardHidesHand() && (AUTO.running ? HAND.visible : S.manualHand)); }
function updateCursor() { const c = handCursorHidden() ? 'none' : 'pointer'; if (canvas.style.cursor !== c) canvas.style.cursor = c; }
['handImage', 'h5Icon', 'endIcon'].forEach(loadImg);

function setResolution() {
  const [w, h] = String(S.recRes).split('x').map(Number);
  W = w || 720; H = h || 1600; U = W / 720;
  canvas.width = W; canvas.height = H; canvas.style.aspectRatio = W + '/' + H;
  bgKey = '';
}

const tY = y => y * U, bY = y => H - (1600 - y) * U;
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- Tweens ----------------
const tweens = [];
function tween(dur, fn, ease = easeInOut) {
  return new Promise(res => tweens.push({ t0: performance.now(), dur: Math.max(1, dur), fn, ease, res }));
}
function dropTweens() { for (const tw of tweens) tw.res(); tweens.length = 0; }

// ---------------- 对局状态 ----------------
let G = null, LV = null, ST = null;
const AUTO = { running: false, token: 0 };
const REC = { rec: null, chunks: [], mime: '', t0: 0, auto: false, list: [] };
const HAND = { x: 0, y: 0, press: 0, visible: false, alpha: 0 };
const UI = { drag: null, barDrag: null, paused: false, lastPtrX: 0, lastPtrY: 0 };
let floaterId = 0, partId = 0;

function newGame(keepSeed = true, n = null) {
  if (!keepSeed) S.seed = Math.floor(Math.random() * 1e9);
  const num = n ?? (G ? G.n : clamp(Math.round(S.startLevel), 1, 99));
  buildGame(num);
  saveSettings();
  if (controls.seed) controls.seed.el.value = S.seed;
}

function buildGame(num) {
  dropTweens();
  const gen = (G ? G.gen : 0) + 1;
  ART.setPalette(S);
  LV = makeLevel(S, num);
  ST = newState(LV);
  const timeMax = LV.def.time || S.levelTime || 150;
  G = {
    n: num, gen, lv: LV,
    viewAng: LV.pieces.map(p => p.angle), // 视觉角度（带平滑旋转动画）
    initAng: LV.pieces.map(p => p.angle),
    barPull: new Map(),     // lbar id -> 当前手动拖出位移 px
    shakes: new Map(),      // id -> { t0 }
    escapes: [],            // 脱离渐隐 / 插销滑出中的零件演出
    silverPops: [],         // 断开消失的银色扣演出
    floaters: [], parts: [], ripples: [], tips: [],
    hint: null,             // { id, angle, t0 }
    elimMode: false,
    busy: 0, combo: 0, freedCount: 0,
    timeMax, timeLeft: timeMax, paused: false,
    cleared: false, over: null, panel: null, panelT: 0,
    coins: 10, energy: 1,
    tapped: false,
  };
  if (S.showHints && LV.def.hint) {
    setTimeout(() => { if (G && G.gen === gen && !G.tapped) showTip(LV.def.hint, 3600); }, 450);
  }
  if (S.tutorialPulse && num === 1 && LV.solution && LV.solution.length) {
    const first = LV.solution[0];
    G.hint = { id: first.id, angle: first.angle, t0: performance.now(), auto: true };
  }
  updateStatus(); updateButtons();
  try { refreshLevelSelect(); } catch (e) { }
}

function updateStatus() {
  if (!G) return;
  const el = $('#status'); if (!el) return;
  const rem = ST.present.filter(Boolean).length;
  const tag = G.cleared ? '🎉 通关！' : G.over === 'timeout' ? '⏰ 超时' : G.elimMode ? '💥 消除模式（点零件移除）' : '';
  el.textContent = `${tag} 第 ${G.n} 关 · 剩余 ${rem}/${LV.pieces.length} 零件 · 套扣 ${LV.links.filter(l => isLinkActive(LV, ST, l)).length} · 步数 ${ST.moves}`;
}

// ---------------- 飘字 / 粒子 / 提示 ----------------
function showTip(text, ms = 2800) {
  if (!S.showHints || !G) return;
  G.tips = G.tips.filter(t => t.text !== text);
  G.tips.push({ text, t0: performance.now(), dur: ms });
}
function floater(text, x, y, o = {}) {
  G.floaters.push({ id: 'fl_' + (++floaterId), text, x, y, t0: performance.now(), dur: o.dur ?? S.popupMs, vy: o.vy ?? -46, size: o.size ?? 36, fill: o.fill, stroke: o.stroke, grad: o.grad, pop: o.pop ?? true });
}
const COMBO_STYLES = [
  { grad: ['#fff478', '#ff981a'], stroke: '#5a2608' },
  { grad: ['#78e6ff', '#2878eb'], stroke: '#10285a' },
  { grad: ['#ff98df', '#e03692'], stroke: '#5a103a' },
];
function spawnCombo() {
  const words = String(S.comboWords).split(',').map(x => x.trim()).filter(Boolean);
  if (!words.length) return;
  const idx = (G.combo++) % words.length, st = COMBO_STYLES[idx % COMBO_STYLES.length];
  floater(words[idx], W * 0.5, tY(440), { size: 64, grad: st.grad, stroke: st.stroke, dur: S.popupMs, vy: -30 });
  sfx('Combo');
}
function spawnSparks(x, y, color, n) {
  if (!S.sparkOnFree || !n) return;
  const P = ART.pal(color);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), sp = rand(90, 380) * U;
    G.parts.push({ id: 'p_' + (++partId), kind: 'spark', col: i % 2 ? P.light : '#fff7b0', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: rand(0, 6), vr: rand(-8, 8), t0: performance.now(), life: rand(340, 650), size: rand(0.55, 1.15) * S.particleSize, g: 480 * U });
  }
}
function rainConfetti(n) {
  const cols = ['#ff4252', '#ffe03b', '#36d6ff', '#52f06a', '#ff78b8', '#b880ff', '#ffa630'];
  for (let i = 0; i < n; i++) {
    const isRibbon = i % 3 === 0;
    G.parts.push({
      id: 'p_' + (++partId), kind: isRibbon ? 'ribbon' : 'conf', col: cols[i % cols.length],
      x: rand(20 * U, W - 20 * U), y: -rand(0, H * 0.28),
      vx: rand(-90, 90) * U, vy: rand(240, 620) * U,
      rot: rand(-0.6, 0.6), vr: isRibbon ? rand(-2.5, 2.5) : rand(-11, 11),
      t0: performance.now() + rand(0, 420), life: rand(2000, 3400),
      size: rand(0.85, 1.35) * S.particleSize, g: (isRibbon ? 95 : 140) * U,
    });
  }
}
function partState(p, now) {
  const t = (now - p.t0) / 1000; if (t < 0) return null;
  const life = p.life / 1000; if (t > life) return null;
  const x = p.x + p.vx * t, y = p.y + p.vy * t + 0.5 * p.g * t * t, k = t / life;
  const flip = p.kind === 'conf' ? (Math.abs(Math.cos(t * 9 + p.rot)) * 0.8 + 0.2) : 1;
  return { x, y, rot: p.rot + p.vr * t, sx: p.size * flip, sy: p.size, a: k > 0.7 ? (1 - k) / 0.3 : 1 };
}

// ---------------- 显示列表（仅在 AE 录制时记录，日常交互零对象分配） ----------------
let FRAME = { items: [] };
let aeRecording = false;
function put(id, A, x, y, o) {
  let sx = U, sy = U, a = 1, rot = 0, crop = 1, ax = A.ox / A.w, ay = A.oy / A.h;
  if (o) {
    if (o.sx !== undefined) { sx = o.sx * U; sy = (o.sy !== undefined ? o.sy : o.sx) * U; }
    else if (o.sy !== undefined) { sy = o.sy * U; }
    if (o.a !== undefined) a = o.a;
    if (o.rot) rot = o.rot;
    if (o.crop !== undefined) crop = o.crop;
    if (o.ax !== undefined) ax = o.ax;
    if (o.ay !== undefined) ay = o.ay;
  }
  if (a <= 0.002) return;
  const dw = A.w * sx, dh = A.h * sy;
  if (rot === 0 && a >= 0.999 && crop === 1) {
    // 热路径：无旋转/满不透明时跳过 ctx.save/restore 与矩阵变换
    ctx.drawImage(A.canvas, x - ax * dw, y - ay * dh, dw, dh);
  } else {
    ctx.save();
    if (a < 0.999) ctx.globalAlpha = a;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (crop < 1) ctx.drawImage(A.canvas, 0, 0, A.canvas.width * crop, A.canvas.height, -ax * dw, -ay * dh, dw * crop, dh);
    else ctx.drawImage(A.canvas, -ax * dw, -ay * dh, dw, dh);
    ctx.restore();
  }
  if (aeRecording) FRAME.items.push({ id, key: A.key, A, x, y, sx, sy, rot, a, ax, ay, crop });
}

// ---------------- 背景 / 零件 / 套扣 / HUD 绘制 ----------------
let bgCanvas = null, bgKey = '';
function drawBackground() {
  const key = [W, H, S.woodTop, S.woodBot, S.boardBg1, S.boardBg2, S.boardBorder, S.showPins].join('|');
  if (key !== bgKey) {
    bgCanvas = document.createElement('canvas'); bgCanvas.width = W; bgCanvas.height = H;
    ART.drawBoardBackground(bgCanvas.getContext('2d'), W, H, S); bgKey = key;
  }
  ctx.drawImage(bgCanvas, 0, 0);
}

// 缓存每个零件与套扣对应的离屏素材（按 ART.getEpoch() + 样式版本失效，避免 60fps 下每帧拼接 180+ 字符串 key）
let assetCacheEpoch = -1, assetCacheStyleKey = '';
let xfDx = new Float64Array(0), xfDy = new Float64Array(0), xfDrot = new Float64Array(0), xfAng = new Float64Array(0);
let cachedSilverSingle = null, cachedBarCollar = null;
function ensureRenderCaches() {
  const n = LV.pieces.length;
  if (xfDx.length < n) {
    xfDx = new Float64Array(n); xfDy = new Float64Array(n); xfDrot = new Float64Array(n); xfAng = new Float64Array(n);
  }
  const ep = ART.getEpoch();
  const sk = `${S.ringThickness}|${S.ringGloss}|${S.ringShadow}|${S.claspScale}`;
  if (LV._rcEpoch === ep && LV._rcSk === sk && assetCacheEpoch === ep && assetCacheStyleKey === sk) return;
  assetCacheEpoch = ep; assetCacheStyleKey = sk;
  LV._rcEpoch = ep; LV._rcSk = sk;
  cachedSilverSingle = ART.silverSingleAsset(S);
  cachedBarCollar = ART.barCollarAsset(S);
  for (let i = 0; i < n; i++) {
    const p = LV.pieces[i];
    p._A = pieceAsset(p);
  }
  for (let i = 0; i < LV.links.length; i++) {
    const l = LV.links[i];
    if (l.type === 'clasp') {
      const A = LV.pieces[l.from];
      l._A = ART.claspAsset(A.color, l.span || 14, S);
    } else if (l.type === 'silver') {
      l._A = ART.silverClaspAsset(l.span || 16, S);
    }
  }
}

function pieceAsset(p) {
  if (p.kind === 'ring') return ART.ringAsset(p.color, p.r, p.gap, S);
  if (p.kind === 'closed') return ART.closedRingAsset(p.color, p.r, S);
  if (p.kind === 'triangle') return ART.triangleAsset(p.color, p.r, S);
  if (p.kind === 'square') return ART.squareAsset(p.color, p.r, S);
  if (p.kind === 'lbar') return ART.lbarAsset(p.color, p.shaftLen, p.hookLen, p.hookDir, S);
  return null;
}

function drawPiecesAndLinks(now) {
  ensureRenderCaches();
  const pieces = LV.pieces, links = LV.links, n = pieces.length, hasShakes = G.shakes.size > 0, hasPulls = G.barPull.size > 0;
  // 0. 复用扁平 TypedArray 计算每个在场零件的实时位移与抖动（零 Map/对象分配）
  for (let i = 0; i < n; i++) {
    if (!ST.present[i]) continue;
    const p = pieces[i];
    let dx = 0, dy = 0, drot = 0;
    if (hasShakes) {
      const sh = G.shakes.get(i);
      if (sh) {
        const k = (now - sh.t0) / S.shakeMs;
        if (k >= 1) G.shakes.delete(i);
        else {
          const amp = (1 - k) * Math.sin(k * Math.PI * 5);
          if (p.kind === 'ring') drot = amp * 0.14;
          else { dx = amp * 6 * U; dy = amp * 2.5 * U; }
        }
      }
    }
    if (hasPulls && p.kind === 'lbar') {
      const pull = G.barPull.get(i) || 0;
      if (pull) {
        dx += -Math.cos(p.angle) * pull * U;
        dy += -Math.sin(p.angle) * pull * U;
      }
    }
    xfDx[i] = dx; xfDy[i] = dy; xfDrot[i] = drot;
    xfAng[i] = p.kind === 'ring' ? G.viewAng[i] + drot : p.angle + drot;
  }

  // 1. 在场零件
  const rotOpt = { rot: 0 };
  for (let i = 0; i < n; i++) {
    if (!ST.present[i]) continue;
    const p = pieces[i], A = p._A; if (!A) continue;
    rotOpt.rot = xfAng[i];
    put('piece_' + i, A, p.x * U + xfDx[i], p.y * U + xfDy[i], rotOpt);

    // 若处于“消除”道具模式，显示淡红可点圈
    if (G.elimMode) {
      const pulse = 0.55 + 0.35 * Math.sin(now / 150);
      ctx.save(); ctx.strokeStyle = `rgba(255,60,60,${pulse})`; ctx.lineWidth = 4 * U; ctx.setLineDash([8 * U, 6 * U]);
      ctx.beginPath(); ctx.arc(p.x * U + xfDx[i], p.y * U + xfDy[i], (p.r + 8) * U, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }

  // 2. 套扣与银色双扣：直接复用预计算几何与缓存素材（零 Math.hypot、零字符串 key 查找）
  for (let i = 0; i < links.length; i++) {
    const l = links[i];
    if (l.type === 'clasp') {
      const aid = l.from;
      if (!ST.present[aid]) continue;
      const A = pieces[aid];
      const deltaA = A.kind === 'ring' ? (xfAng[aid] - G.initAng[aid]) : xfDrot[aid];
      const ang = l.angleOnA + deltaA;
      const mx = A.x * U + xfDx[aid] + Math.cos(ang) * l.distFromA * U;
      const my = A.y * U + xfDy[aid] + Math.sin(ang) * l.distFromA * U;
      rotOpt.rot = ang;
      put('link_c_' + l.id, l._A, mx, my, rotOpt);
    } else if (l.type === 'silver') {
      if (ST.broken[l.id]) continue;
      const holdA = !ST.silverFreeA[l.id] && ST.present[l.a];
      const holdB = !ST.silverFreeB[l.id] && ST.present[l.b];
      if (holdA && holdB) {
        rotOpt.rot = l.angleOnA;
        put('link_s_' + l.id, l._A, l.midX * U, l.midY * U, rotOpt);
      } else if (holdA) {
        rotOpt.rot = l.angleOnA + Math.PI;
        put('link_s_' + l.id, cachedSilverSingle, l.holdAx * U, l.holdAy * U, rotOpt);
      } else if (holdB) {
        rotOpt.rot = l.angleOnB + Math.PI;
        put('link_s_' + l.id, cachedSilverSingle, l.holdBx * U, l.holdBy * U, rotOpt);
      }
    } else if (l.type === 'pin') {
      if (ST.broken[l.id]) continue;
      const B = pieces[l.bar];
      if (!ST.present[B.id]) continue;
      rotOpt.rot = B.angle;
      put('link_p_' + l.id, cachedBarCollar, l.collarX * U, l.collarY * U, rotOpt);
    }
  }

  // 3. 银扣完全解除时的轻柔原地淡出（还原 zoom_lbar s2_08→s2_09）
  for (let i = G.silverPops.length - 1; i >= 0; i--) {
    const sp = G.silverPops[i], k = (now - sp.t0) / 340;
    if (k >= 1) { G.silverPops.splice(i, 1); continue; }
    put('spop_' + sp.id, sp.A, sp.x * U, sp.y * U, { rot: sp.rot, a: 1 - k });
  }

  // 4. 脱离棋盘的零件（1:1 复刻参考视频 strip_sq / strip_tri / strip_sil / zoom_lbar：沿脱扣方向匀速/缓出直线滑离 + 平滑线性淡出，保持原尺寸与原角度！）
  for (let i = G.escapes.length - 1; i >= 0; i--) {
    const es = G.escapes[i], k = clamp((now - es.t0) / es.dur, 0, 1);
    if (k >= 1) { G.escapes.splice(i, 1); continue; }
    const e = easeOut(k);
    if (es.kind === 'lbar') {
      // 沿反杆方向抽走滑出棋盘，导向银箍原地渐隐
      const dist = e * 240;
      const x = (es.x - Math.cos(es.rot) * dist) * U;
      const y = (es.y - Math.sin(es.rot) * dist) * U;
      put('esc_' + es.id, es.A, x, y, { rot: es.rot, a: k > 0.7 ? (1 - k) / 0.3 : 1 });
      if (es.collarA) {
        put('escc_' + es.id, es.collarA, es.cx * U, es.cy * U, { rot: es.rot, a: Math.max(0, 1 - k * 1.15) });
      }
    } else {
      const x = (es.x + es.vx * e) * U, y = (es.y + es.vy * e) * U;
      const a = Math.max(0, 1 - k);
      put('esc_' + es.id, es.A, x, y, { rot: es.rot, a });
      for (const cb of es.clasps) {
        const cx = x + Math.cos(cb.ang) * cb.dist * U;
        const cy = y + Math.sin(cb.ang) * cb.dist * U;
        put(`escb_${es.id}_${cb.id}`, cb.A, cx, cy, { rot: cb.ang, a });
      }
    }
  }

  // 5. 提示高亮光圈
  if (G.hint && ST.present[G.hint.id] && !G.over && !G.panel) {
    const p = LV.pieces[G.hint.id];
    const pulse = 0.55 + 0.45 * Math.sin(now / 180);
    ctx.save();
    ctx.strokeStyle = S.hintGlowColor || '#ffd426';
    ctx.lineWidth = (5 + 3 * pulse) * U;
    ctx.globalAlpha = 0.45 + 0.5 * pulse;
    ctx.beginPath(); ctx.arc(p.x * U, p.y * U, (p.r + 12 + 4 * pulse) * U, 0, Math.PI * 2); ctx.stroke();
    // 若提示的是转环，标出目标缺口方向小黄点
    if (p.kind === 'ring' && G.hint.angle != null) {
      const tx = (p.x + Math.cos(G.hint.angle) * (p.r + 2)) * U;
      const ty = (p.y + Math.sin(G.hint.angle) * (p.r + 2)) * U;
      ctx.fillStyle = S.hintGlowColor || '#ffd426';
      ctx.beginPath(); ctx.arc(tx, ty, 9 * U, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a2c08'; ctx.lineWidth = 2.5 * U; ctx.stroke();
    }
    ctx.restore();
  }
}

function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60), r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

let lastSecInt = -1, lastSecStr = '0', lastClockStr = '00:00';
function drawHud() {
  if (!S.hudShow) return;
  if (S.showWechatCapsule && !H5_NO_HAND) put('hud_wxcap', ART.wechatCapsuleAsset(), 596 * U, tY(112));
  put('hud_pause', ART.pauseBtnAsset(), 64 * U, tY(214));
  const lvLabel = LV.def.custom ? (LV.def.name || '自定义') : `第 ${G.n} 关`;
  put('hud_plaque', ART.levelPlaqueAsset(lvLabel), 360 * U, tY(216));
  put('hud_hinge', ART.hingeDecoAsset(), 360 * U, tY(298));
  if (S.showTimer) {
    put('hud_bombbg', ART.bombBarBgAsset(), 140 * U, tY(298));
    const ratio = clamp(G.timeLeft / Math.max(1, G.timeMax), 0.01, 1);
    put('hud_bombfill', ART.bombBarFillAsset(), 60 * U, tY(298), { ax: 0, crop: ratio });
    const secInt = Math.max(0, Math.ceil(G.timeLeft));
    if (secInt !== lastSecInt) { lastSecInt = secInt; lastSecStr = String(secInt); lastClockStr = fmtClock(secInt); }
    put('hud_bombsec', ART.textAsset(lastSecStr, { size: 24, stroke: '#4a1d06', sw: 3.5, shadow: false }), 154 * U, tY(298));
    put('hud_clock', ART.textAsset(lastClockStr, { size: 23, fill: '#3d200a', stroke: '', sw: 0, shadow: false }), 616 * U, tY(252));
    put('hud_energy', ART.energyPillAsset(G.energy), 596 * U, tY(298));
  }
}

function boosterLayout() {
  const y = bY(1408);
  return [
    { k: 'reset', label: '重置', x: 174 * U, y },
    { k: 'elim',  label: '消除', x: 360 * U, y },
    { k: 'hint',  label: '提示', x: 546 * U, y },
  ];
}
function drawBoosters() {
  if (!S.showBoosters) return;
  for (const b of boosterLayout()) {
    const active = b.k === 'elim' && G.elimMode;
    put('bst_' + b.k, ART.boosterBtnAsset(b.label, active), b.x, b.y);
  }
}

function drawTips(now) {
  if (!G.tips.length) return;
  for (let i = G.tips.length - 1; i >= 0; i--) if (now - G.tips[i].t0 >= G.tips[i].dur + 280) G.tips.splice(i, 1);
  const t = G.tips[G.tips.length - 1]; if (!t) return;
  const el = now - t.t0, a = Math.min(1, el / 160) * Math.min(1, (t.dur + 280 - el) / 280);
  put('tip', ART.tipAsset(t.text), 360 * U, tY(336), { a, sx: 0.92 + 0.08 * easeBack(Math.min(1, el / 220)) });
}
function drawFloaters(now) {
  if (!G.floaters.length) return;
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i], k = (now - f.t0) / f.dur;
    if (k >= 1) { G.floaters.splice(i, 1); continue; }
    const A = ART.textAsset(f.text, { size: f.size, fill: f.fill || '#fff', stroke: f.stroke ?? '#4a260a', grad: f.grad });
    const s = f.pop ? 0.6 + 0.4 * easeBack(Math.min(1, k * 4)) : 1;
    put(f.id, A, f.x, f.y + f.vy * U * k, { sx: s, a: k > 0.7 ? (1 - k) / 0.3 : 1 });
  }
}
function drawParts(now) {
  if (!G.parts.length) return;
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    if (now - p.t0 >= p.life) { G.parts.splice(i, 1); continue; }
    const q = partState(p, now); if (!q) continue;
    const A = p.kind === 'ribbon' ? ART.ribbonAsset(p.col) : p.kind === 'conf' ? ART.confettiAsset(p.col) : ART.sparkAsset(p.col);
    put(p.id, A, q.x, q.y, { sx: q.sx, sy: q.sy, rot: q.rot, a: q.a });
  }
}

function winModalRects() {
  const cx = W / 2, cy = H * 0.485, ms = 1.12;
  const mx = cx - ART.MODAL.w * 0.5 * ms * U, my = cy - ART.MODAL.h * 0.5 * ms * U;
  return {
    cx, cy, ms,
    next:   { x: mx + (60 + 113) * ms * U,  y: my + (648 + 39) * ms * U, w: 226 * ms * U, h: 78 * ms * U },
    triple: { x: mx + (328 + 116) * ms * U, y: my + (648 + 39) * ms * U, w: 232 * ms * U, h: 78 * ms * U },
    home:   { x: cx, y: my + 498 * ms * U, w: 80 * ms * U, h: 80 * ms * U },
  };
}
function failModalBtnRect() { return { x: W / 2, y: H * 0.5 + 104 * U, w: 280 * U, h: 84 * U }; }
function endButtonRect() { return { x: W / 2, y: H * 0.69, w: W * 0.62, h: H * 0.082 }; }

function drawModalOverlay(now) {
  if (!G.panel || G.panel === 'end') return;
  const el = now - G.panelT, k = easeOut(Math.min(1, el / 280));
  ctx.save(); ctx.fillStyle = `rgba(10,12,18,${0.72 * k})`; ctx.fillRect(0, 0, W, H); ctx.restore();
  if (aeRecording) FRAME.items.push({ id: 'dim', dim: 0.72 * k });
  const sc = 0.65 + 0.35 * easeBack(Math.min(1, el / 360));
  if (G.panel === 'win') {
    const R = winModalRects();
    put('modal_win', ART.winModalAsset(S, G.timeLeft, G.coins), R.cx, R.cy, { sx: sc * R.ms, a: k });
  } else if (G.panel === 'fail') {
    put('modal_fail', ART.failModalAsset(S), W / 2, H * 0.5, { sx: sc, a: k });
  }
}

function drawEndCard(now) {
  if (G.panel !== 'end') return;
  const el = now - G.panelT, a = Math.min(1, el / 450), pul = 1 + 0.04 * Math.sin(el / 160);
  ctx.save(); ctx.globalAlpha = a;
  const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, S.endBg1); gr.addColorStop(1, S.endBg2);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
  if (aeRecording) FRAME.items.push({ id: 'end_bg', endBg: [S.endBg1, S.endBg2], a });
  const ic = IMG.endIcon || IMG.h5Icon;
  if (ic) {
    const sz = W * 0.32;
    ctx.save(); ctx.globalAlpha = a; ctx.drawImage(ic, W / 2 - sz / 2, H * 0.28 - sz / 2, sz, sz); ctx.restore();
  } else {
    put('end_ring1', ART.ringAsset('red', 72, 1.2, S), W * 0.44, H * 0.28, { rot: 0.4, a });
    put('end_ring2', ART.ringAsset('blue', 72, 1.2, S), W * 0.56, H * 0.3, { rot: -2.4, a });
  }
  put('end_title', ART.textAsset(S.endTitle, { size: 76, fill: S.endTitleColor, stroke: '#4a260a', sw: 10 }), W / 2, H * 0.48, { a });
  const b = endButtonRect();
  const A = ART.endBtnAsset(Math.round(b.w / U), Math.round(b.h / U), S.endBtnColor, S.endButton);
  put('end_btn', A, b.x, b.y, { sx: pul, a });
}

// ---------------- 玩法动作执行与动画 ----------------
function recordEscape(id, kind, dx = 0, dy = 1) {
  const p = LV.pieces[id], A = pieceAsset(p);
  if (!A) return;
  const rot = p.kind === 'ring' ? G.viewAng[id] : p.angle;
  if (kind === 'lbar') {
    const startPull = G.barPull.get(id) || 0;
    G.barPull.delete(id);
    const sx = p.x - Math.cos(p.angle) * startPull;
    const sy = p.y - Math.sin(p.angle) * startPull;
    const cx = p.x + Math.cos(p.angle) * (p.shaftLen * 0.34);
    const cy = p.y + Math.sin(p.angle) * (p.shaftLen * 0.34);
    G.escapes.push({ id: ++floaterId, kind: 'lbar', A, collarA: ART.barCollarAsset(S), x: sx, y: sy, cx, cy, rot: p.angle, t0: performance.now(), dur: S.barSlideMs });
  } else {
    // 附带此零件拥有的彩色套扣一起沿脱扣方向平滑滑离（1:1 复刻 crop_ghost / strip_sq / strip_tri / strip_sil）
    const clasps = [];
    for (const l of LV.links) {
      if (l.type === 'clasp' && l.from === id) {
        const B = LV.pieces[l.to], d = Math.hypot(B.x - p.x, B.y - p.y);
        const span = Math.max(10, d - p.r - B.r + 10);
        const dist = p.r + (d - p.r - B.r) * 0.48;
        const deltaA = p.kind === 'ring' ? (G.viewAng[id] - G.initAng[id]) : 0;
        clasps.push({ id: l.id, A: ART.claspAsset(p.color, span, S), ang: l.angleOnA + deltaA, dist });
      }
    }
    const distOut = S.escapeDist || 118;
    G.escapes.push({ id: ++floaterId, kind: p.kind, A, clasps, x: p.x, y: p.y, vx: dx * distOut, vy: dy * distOut, rot, t0: performance.now(), dur: S.escapeMs });
  }
}

async function consumeEvents(events, gen) {
  G.busy++;
  try {
    let freedThisTurn = 0;
    for (const ev of events) {
      if (gen !== G.gen) return;
      if (ev.t === 'releaseSilverEnd') {
        sfx('Break', { vol: 0.7 });
      } else if (ev.t === 'breakSilver') {
        const l = LV.links[ev.linkId], A = LV.pieces[l.a], B = LV.pieces[l.b];
        const d = Math.hypot(B.x - A.x, B.y - A.y), span = Math.max(12, d - A.r - B.r + 12);
        G.silverPops.push({ id: ++floaterId, A: ART.silverClaspAsset(span, S), x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, rot: l.angleOnA, t0: performance.now() });
        sfx('Break');
      } else if (ev.t === 'pull') {
        const p = LV.pieces[ev.id];
        recordEscape(ev.id, 'lbar');
        sfx('Bar');
        if (S.sparkOnFree) spawnSparks(p.x * U, p.y * U, p.color, S.sparkCount);
        G.freedCount++;
      } else if (ev.t === 'free' || ev.t === 'eliminate') {
        if (ev.wave > 0) await sleep(60);
        if (gen !== G.gen) return;
        const p = LV.pieces[ev.id];
        recordEscape(ev.id, p.kind, ev.dx ?? 0, ev.dy ?? 1);
        sfx('Free');
        if (S.sparkOnFree) spawnSparks(p.x * U, p.y * U, p.color, S.sparkCount);
        if (S.showScorePop) floater('+1', p.x * U, (p.y - 24) * U, { size: 32, dur: 700, vy: -48 });
        G.freedCount++; freedThisTurn++;
        if (S.comboEvery > 0 && (G.freedCount % S.comboEvery === 0 || freedThisTurn >= 3)) spawnCombo();
      } else if (ev.t === 'win') {
        await sleep(320);
        if (gen !== G.gen) return;
        onWin();
      }
    }
    updateStatus();
  } finally {
    G.busy = Math.max(0, G.busy - 1);
  }
}

async function rotateRingTo(id, targetAngle, animate = true) {
  if (!G || G.over || G.panel || !ST.present[id]) return false;
  if (!canRotate(LV, ST, id)) {
    G.shakes.set(id, { t0: performance.now() }); sfx('Lock');
    showTip('该圆环的套扣还锁在别的环上，请先转开外围环！', 2200);
    return false;
  }
  G.tapped = true; G.hint = null;
  const gen = G.gen, a0 = G.viewAng[id], delta = shortDelta(a0, targetAngle);
  sfx('Rotate');
  if (animate && Math.abs(delta) > 0.04) {
    G.busy++;
    try { await tween(S.rotateMs, k => { if (G && G.gen === gen) G.viewAng[id] = normAng(a0 + delta * k); }, easeOut); }
    finally { G.busy = Math.max(0, G.busy - 1); }
    if (gen !== G.gen) return false;
  } else {
    G.viewAng[id] = normAng(targetAngle);
  }
  const res = applyRotate(LV, ST, id, targetAngle);
  if (res.ok) await consumeEvents(res.events, gen);
  return res.ok;
}

async function pullBar(id) {
  if (!G || G.over || G.panel || !ST.present[id]) return false;
  if (!canPullBar(LV, ST, id)) {
    G.shakes.set(id, { t0: performance.now() }); sfx('Lock');
    showTip('插销被圆环挡住了，先把对应圆环缺口转过来！', 2200);
    return false;
  }
  G.tapped = true; G.hint = null;
  const gen = G.gen;
  const res = applyPullBar(LV, ST, id);
  if (res.ok) await consumeEvents(res.events, gen);
  return res.ok;
}

async function eliminatePiece(id) {
  if (!G || G.over || G.panel || !ST.present[id]) return false;
  G.elimMode = false; G.hint = null; G.tapped = true;
  const gen = G.gen;
  const res = applyEliminate(LV, ST, id);
  if (res.ok) await consumeEvents(res.events, gen);
  updateStatus();
  return res.ok;
}

function triggerHint() {
  if (!G || G.over || G.panel) return false;
  const plan = solve(LV, 12000, ST);
  if (!plan || !plan.length) { toast('当前盘面暂无提示'); return false; }
  const first = plan[0];
  G.hint = { id: first.id, angle: first.angle, t0: performance.now() };
  sfx('Hint');
  const p = LV.pieces[first.id];
  showTip(first.type === 'pull' ? '提示：点击高亮的 L 型插销抽走它！' : '提示：旋转高亮圆环，将缺口对准黄点！', 2800);
  return true;
}

function onWin() {
  if (G.cleared) return;
  G.cleared = true; G.over = 'win'; sfx('Win'); updateStatus();
  if (S.confettiOnWin) rainConfetti(S.confettiCount);
  const gen = G.gen;
  const isEnd = S.endAfterLevels > 0 && G.n < CUSTOM_DRAFT_N && G.n >= S.endAfterLevels && S.endCard;
  setTimeout(() => {
    if (!G || G.gen !== gen) return;
    if (isEnd) { G.panel = 'end'; G.panelT = performance.now(); }
    else if (S.winPanel) { G.panel = 'win'; G.panelT = performance.now(); }
    else nextLevel();
    updateStatus();
  }, isEnd ? S.endDelay + 700 : 750);

  if (REC.rec && S.autoStop && (REC.auto || AUTO.running)) {
    const wait = (isEnd ? S.endDelay + 2400 : 1800) + S.tailSec * 1000;
    const rr = REC.rec;
    setTimeout(() => { if (REC.rec === rr) stopRecording(); }, wait);
  }
}

function onTimeout() {
  if (G.over) return;
  G.over = 'timeout'; G.panel = 'fail'; G.panelT = performance.now();
  sfx('Fail'); updateStatus();
}
function nextLevel() {
  if (G.n >= CUSTOM_DRAFT_N) buildGame(G.n);
  else buildGame(G.n + 1);
}

// ---------------- 手指 / 自动通关 ----------------
function resetHand() { HAND.x = W * 0.82; HAND.y = H * 1.12; HAND.press = 0; }
function handMoveTo(x, y, dur) {
  const fx = HAND.x, fy = HAND.y, dx = x - fx, dy = y - fy, dist = Math.hypot(dx, dy) || 1;
  const bend = (Math.random() < 0.5 ? -1 : 1) * S.curve * dist * rand(0.4, 1);
  const cx = (fx + x) / 2 - dy / dist * bend, cy = (fy + y) / 2 + dx / dist * bend;
  return tween(dur, k => {
    const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
    HAND.x = a * fx + b * cx + c * x; HAND.y = a * fy + b * cy + c * y;
  }, easeInOut);
}
function addRipple(x, y) { if (G && S.tapRipple) G.ripples.push({ x, y, t0: performance.now() }); }
async function handPress(onDown, spd = 1) {
  await tween(80 / spd, k => { HAND.press = k; }, easeOut);
  addRipple(HAND.x, HAND.y);
  const r = onDown && onDown();
  await tween(110 / spd, k => { HAND.press = 1 - k; }, easeOut);
  return r;
}
function handState() {
  if (H5_NO_HAND || !IMG.handImage || HAND.alpha <= 0.01 || endCardHidesHand()) return null;
  const im = IMG.handImage, w = W * S.handSize, h = w * im.height / im.width, p = S.pressEnabled ? HAND.press * S.pressDepth : 0;
  return { x: HAND.x, y: HAND.y + p * h * 0.14, rot: S.handRotation, sx: (S.handFlip ? -1 : 1) * (1 - p * 0.48), sy: 1 - p * 0.55, alpha: HAND.alpha, press: HAND.press, w, h };
}
function drawHand() {
  if (H5_NO_HAND) return;
  const q = handState(); if (!q) return;
  const im = IMG.handImage, ax = S.handAnchorX * q.w, ay = S.handAnchorY * q.h;
  ctx.save(); ctx.globalAlpha = q.alpha; ctx.translate(q.x, q.y); ctx.rotate(q.rot * Math.PI / 180); ctx.scale(q.sx, q.sy);
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16 * U; ctx.shadowOffsetX = 7 * U * (1 - q.press); ctx.shadowOffsetY = 9 * U * (1 - q.press);
  ctx.drawImage(im, -ax, -ay, q.w, q.h); ctx.restore();
}
function stopAuto(silent) { AUTO.token++; if (AUTO.running) { AUTO.running = false; if (!silent) toast('已停止自动通关'); } updateButtons(); }

async function autoSolve() {
  if (AUTO.running) { stopAuto(); return; }
  if (!G) return;
  const tok = ++AUTO.token; AUTO.running = true; updateButtons();
  const alive = () => tok === AUTO.token && AUTO.running;
  const spd = S.autoSpeed || 1;
  if (S.autoRec && !REC.rec) startRecording(true);
  HAND.visible = true; if (HAND.y > H) resetHand();

  // 缓存求解计划：避免每走一步就全盘重新跑 solve()，仅在换关或计划失效时重算
  let planCache = null, planGen = -1;
  while (alive()) {
    if (G.panel === 'win') {
      planCache = null;
      await sleep(rand(450, 750) / spd); if (!alive()) break;
      if (S.autoNext) {
        const R = winModalRects();
        await handMoveTo(R.next.x, R.next.y, rand(S.moveMin, S.moveMax) / spd); if (!alive()) break;
        await handPress(() => { if (G.panel === 'win') nextLevel(); }, spd);
        await sleep(500 / spd); continue;
      } else break;
    }
    if (G.panel === 'end') {
      if (S.endCardHand) { const b = endButtonRect(); await handMoveTo(b.x, b.y, 480 / spd); await handPress(null, spd); }
      break;
    }
    if (G.panel === 'fail') {
      planCache = null;
      const b = failModalBtnRect();
      await handMoveTo(b.x, b.y, 420 / spd); if (!alive()) break;
      await handPress(() => newGame(true, G.n), spd);
      await sleep(400 / spd); continue;
    }
    if (G.over || G.cleared || G.busy > 0) { await sleep(50); continue; }

    if (planGen !== G.gen) {
      planGen = G.gen;
      planCache = (ST.moves === 0 && LV.solution && LV.solution.length) ? LV.solution.slice() : null;
    }
    let act = null;
    while (planCache && planCache.length) {
      const cand = planCache.shift();
      if (cand.type === 'pull' ? canPullBar(LV, ST, cand.id) : canRotate(LV, ST, cand.id)) {
        act = cand; break;
      }
    }
    if (!act) {
      const fresh = solve(LV, 16000, ST);
      if (!fresh || !fresh.length) { toast('当前盘面无解，自动通关已停止'); break; }
      planCache = fresh;
      act = planCache.shift();
    }
    const p = LV.pieces[act.id];
    const jit = S.jitter * U;

    if (act.type === 'pull') {
      // 真实拖动管道手势：手指落到 L 型管道上，按住并沿抽出方向平滑拖出直至脱出消除
      const sx = p.x * U, sy = p.y * U;
      const pullDist = S.barPullDist || 62;
      const ox = -Math.cos(p.angle), oy = -Math.sin(p.angle);
      await handMoveTo(sx, sy, rand(S.moveMin, S.moveMax) / spd); if (!alive()) break;
      if (Math.random() < S.thinkChance) await sleep(rand(80, S.thinkMax) / spd); if (!alive()) break;
      await tween(70 / spd, k => { HAND.press = k; }, easeOut);
      addRipple(HAND.x, HAND.y);
      const gen = G.gen;
      const dragDur = Math.max(180, 300 / spd);
      await tween(dragDur, k => {
        if (!alive() || gen !== G.gen) return;
        const px = pullDist * k;
        G.barPull.set(p.id, px);
        HAND.x = sx + ox * px * U;
        HAND.y = sy + oy * px * U;
      }, easeInOut);
      await tween(80 / spd, k => { HAND.press = 1 - k; }, easeOut);
      if (!alive() || gen !== G.gen) break;
      await pullBar(p.id);
    } else if (act.type === 'rotate') {
      const a0 = G.viewAng[p.id], delta = shortDelta(a0, act.angle);
      if (S.autoDragGesture && Math.abs(delta) > 0.15) {
        // 真实手势：手指落到环身一侧，按住并沿圆弧拖动旋转圆环
        const grabAng = normAng(a0 + Math.PI); // 抓在缺口对侧的实体环身上
        const rad = p.r * U;
        const sx = p.x * U + Math.cos(grabAng) * rad, sy = p.y * U + Math.sin(grabAng) * rad;
        await handMoveTo(sx, sy, rand(S.moveMin, S.moveMax) / spd); if (!alive()) break;
        if (Math.random() < S.thinkChance) await sleep(rand(80, S.thinkMax) / spd); if (!alive()) break;
        await tween(70 / spd, k => { HAND.press = k; }, easeOut);
        addRipple(HAND.x, HAND.y); sfx('Rotate');
        const dragDur = Math.max(150, Math.min(440, Math.abs(delta) * 180)) / spd;
        const gen = G.gen;
        await tween(dragDur, k => {
          if (!alive() || gen !== G.gen) return;
          const curA = normAng(a0 + delta * k);
          G.viewAng[p.id] = curA;
          const ha = grabAng + delta * k;
          HAND.x = p.x * U + Math.cos(ha) * rad;
          HAND.y = p.y * U + Math.sin(ha) * rad;
        }, easeInOut);
        await tween(90 / spd, k => { HAND.press = 1 - k; }, easeOut);
        if (!alive() || gen !== G.gen) break;
        await rotateRingTo(p.id, act.angle, false);
      } else {
        const tx = p.x * U + rand(-jit, jit) * 0.25, ty = p.y * U + rand(-jit, jit) * 0.25;
        await handMoveTo(tx, ty, rand(S.moveMin, S.moveMax) / spd); if (!alive()) break;
        await handPress(() => rotateRingTo(p.id, act.angle, true), spd);
      }
    }
    await sleep(rand(S.delayMin, S.delayMax) / spd);
  }
  if (AUTO.token === tok) { AUTO.running = false; updateButtons(); }
}

// ---------------- 交互输入（拖动转环 / 点击转环 / 拔插销 / 道具 / 弹窗） ----------------
function canvasPoint(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function hitRect(p, x, y, w, h) { return Math.abs(p.x - x) <= w / 2 && Math.abs(p.y - y) <= h / 2; }
function pickPieceAt(px, py) {
  const bx = px / U, by = py / U;
  // 先测 L 型插销（细杆扩大命中）
  for (let i = LV.pieces.length - 1; i >= 0; i--) {
    const p = LV.pieces[i]; if (!ST.present[p.id] || p.kind !== 'lbar') continue;
    const dx = bx - p.x, dy = by - p.y;
    const c = Math.cos(-p.angle), s = Math.sin(-p.angle);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const onShaft = lx >= -22 && lx <= p.shaftLen + 14 && Math.abs(ly) <= 28;
    const onHook = Math.abs(lx) <= 28 && ly * p.hookDir >= -16 && ly * p.hookDir <= p.hookLen + 20;
    if (onShaft || onHook) return p.id;
  }
  // 再测圆环与多边形（优先环身附近）
  let best = -1, bestD = 1e9;
  for (const p of LV.pieces) {
    if (!ST.present[p.id] || p.kind === 'lbar') continue;
    const d = Math.hypot(bx - p.x, by - p.y);
    if (d <= p.r + 16 && d < bestD) { bestD = d; best = p.id; }
  }
  return best;
}

function triggerCTA() {
  try {
    if (H5_NO_HAND) {
      if (typeof window.__h5Install === 'function') window.__h5Install();
      else if (typeof window.openAppStore === 'function') window.openAppStore();
    }
  } catch (e) { }
}

canvas.addEventListener('pointerdown', e => {
  if (AUTO.running || !G) return;
  const p = canvasPoint(e); resumeAudio();
  if (S.manualHand) { HAND.x = p.x; HAND.y = p.y; HAND.visible = true; if (S.hideCursor) HAND.alpha = 1; HAND.press = 1; }
  addRipple(p.x, p.y);

  // 弹窗点击
  if (G.panel === 'end') { triggerCTA(); return; }
  if (G.panel === 'win') {
    const R = winModalRects();
    if (hitRect(p, R.next.x, R.next.y, R.next.w, R.next.h) || hitRect(p, R.triple.x, R.triple.y, R.triple.w, R.triple.h)) { sfx('Tap'); nextLevel(); }
    else if (hitRect(p, R.home.x, R.home.y, R.home.w, R.home.h)) { sfx('Tap'); newGame(true, 1); }
    return;
  }
  if (G.panel === 'fail') {
    const b = failModalBtnRect();
    if (hitRect(p, b.x, b.y, b.w, b.h)) { sfx('Tap'); newGame(true, G.n); }
    return;
  }

  // 顶栏暂停按钮
  if (S.hudShow && hitRect(p, 64 * U, tY(214), 84 * U, 84 * U)) {
    G.paused = !G.paused; sfx('Tap'); toast(G.paused ? '已暂停计时' : '继续计时'); return;
  }

  // 底部道具栏
  if (S.showBoosters) {
    for (const b of boosterLayout()) {
      if (hitRect(p, b.x, b.y, ART.BOOSTER.w * U, ART.BOOSTER.h * U)) {
        sfx('Tap');
        if (b.k === 'reset') { newGame(true, G.n); toast('已重置当前关卡'); }
        else if (b.k === 'elim') { G.elimMode = !G.elimMode; updateStatus(); if (G.elimMode) showTip('消除模式：点击任意零件直接移除！', 3000); }
        else if (b.k === 'hint') { triggerHint(); }
        return;
      }
    }
  }

  if (G.over || G.busy > 0) return;
  const hit = pickPieceAt(p.x, p.y);
  if (hit < 0) return;
  if (G.elimMode) { eliminatePiece(hit); return; }

  const pc = LV.pieces[hit];
  UI.lastPtrX = p.x; UI.lastPtrY = p.y;
  // 1. L 型管道：不可点击直接消除！必须按住沿管身向外拖动到阈值才抽离消除
  if (pc.kind === 'lbar') {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    UI.barDrag = {
      id: hit, startX: p.x, startY: p.y,
      unlocked: canPullBar(LV, ST, hit),
      pullPx: G.barPull.get(hit) || 0, moved: false,
    };
    sfx('Tap');
    return;
  }
  if (pc.kind !== 'ring') {
    G.shakes.set(hit, { t0: performance.now() }); sfx('Lock');
    showTip('闭口形状不能旋转，请先转开套住它的圆环！', 2200);
    return;
  }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  const startPtrAng = Math.atan2(p.y - pc.y * U, p.x - pc.x * U);
  const locked = !canRotate(LV, ST, hit);
  UI.drag = { id: hit, startPtrAng, baseAng: G.viewAng[hit], moved: false, lastTick: G.viewAng[hit], locked };
  sfx('Tap');
});

canvas.addEventListener('pointermove', e => {
  const p = canvasPoint(e);
  UI.lastPtrX = p.x; UI.lastPtrY = p.y;
  if (!AUTO.running && S.manualHand) { HAND.x = p.x; HAND.y = p.y; HAND.visible = true; if (S.hideCursor) HAND.alpha = 1; }

  // 1. 手动拖动 L 型管道（1:1 跟随拖出，超过阈值则真正抽离消除）
  if (UI.barDrag && G) {
    const bd = UI.barDrag, pc = LV.pieces[bd.id];
    if (!ST.present[bd.id]) { UI.barDrag = null; return; }
    // 抽出方向 = 管道反方向（往弯柄外侧拉）
    const ox = -Math.cos(pc.angle), oy = -Math.sin(pc.angle);
    const proj = ((p.x - bd.startX) * ox + (p.y - bd.startY) * oy) / U;
    if (Math.abs(proj) > 4) bd.moved = true;
    const thresh = S.barPullDist || 62;
    if (bd.unlocked) {
      const pull = clamp(proj, -6, thresh + 30);
      bd.pullPx = pull;
      G.barPull.set(bd.id, pull);
      if (pull >= thresh) {
        UI.barDrag = null;
        pullBar(bd.id);
      }
    } else {
      // 被卡住时只能微动，给足物理阻尼手感
      const resist = clamp(proj * 0.14, -4, 9);
      bd.pullPx = resist;
      G.barPull.set(bd.id, resist);
    }
    return;
  }

  // 2. 手动拖动圆环旋转（1:1 跟随，套扣焊在环身上完全同步旋转）
  if (!UI.drag || !G || !S.dragToRotate) return;
  const d = UI.drag, pc = LV.pieces[d.id];
  if (!ST.present[d.id]) { UI.drag = null; return; }
  const curPtrAng = Math.atan2(p.y - pc.y * U, p.x - pc.x * U);
  const diff = shortDelta(d.startPtrAng, curPtrAng);
  if (Math.abs(diff) > 0.06) d.moved = true;
  if (!d.moved) return;

  if (d.locked) {
    // 被锁死时仅轻微弹性形变（±5.5°），松手弹回并提示卡住
    const flex = clamp(diff * 0.18, -0.1, 0.1);
    G.viewAng[d.id] = normAng(d.baseAng + flex);
    return;
  }

  let nextAng = normAng(d.baseAng + diff);
  const snapRad = (S.snapDeg || 0) * DEG;
  if (snapRad > 0) {
    const active = activeAnglesOnRing(LV, ST, d.id);
    for (const tg of active) {
      if (angDiff(nextAng, tg.angle) <= snapRad * 0.65) { nextAng = tg.angle; break; }
    }
  }
  G.viewAng[d.id] = nextAng;
  if (angDiff(d.lastTick, nextAng) > 0.35) { d.lastTick = nextAng; sfx('Rotate', { vol: 0.55 }); }
  const res = applyRotate(LV, ST, d.id, nextAng);
  if (res.ok && res.events.some(ev => ev.t !== 'rotate')) {
    consumeEvents(res.events, G.gen);
    if (!ST.present[d.id]) UI.drag = null;
  }
});

function endDrag() {
  if (!AUTO.running && S.manualHand) HAND.press = 0;

  // 1. 结束 L 型管道拖动：若未拉到消除阈值，平滑弹回原位（点击不直接消除！）
  if (UI.barDrag && G) {
    const bd = UI.barDrag; UI.barDrag = null;
    if (ST.present[bd.id]) {
      const startP = G.barPull.get(bd.id) || 0, gen = G.gen;
      if (!bd.unlocked && bd.moved) { sfx('Lock'); showTip('管道被圆环挡住了，请先转开缺口再拖出！', 2200); }
      else if (!bd.moved) { G.shakes.set(bd.id, { t0: performance.now() }); showTip('请按住管道向外拖动抽离！', 2000); }
      if (Math.abs(startP) > 0.5) {
        tween(160, k => { if (G && G.gen === gen) G.barPull.set(bd.id, startP * (1 - k)); }, easeOut)
          .then(() => { if (G && G.gen === gen) G.barPull.delete(bd.id); });
      } else {
        G.barPull.delete(bd.id);
      }
    }
    return;
  }

  // 2. 结束圆环拖动
  if (!UI.drag || !G) { UI.drag = null; return; }
  const d = UI.drag; UI.drag = null;
  if (!ST.present[d.id]) return;
  if (d.locked) {
    // 锁死环弹回原位 + 卡住音效
    const aNow = G.viewAng[d.id], a0 = d.baseAng, gen = G.gen;
    sfx('Lock');
    if (angDiff(aNow, a0) > 0.01) {
      const dl = shortDelta(aNow, a0);
      tween(140, k => { if (G && G.gen === gen) G.viewAng[d.id] = normAng(aNow + dl * k); }, easeOut);
    } else {
      G.shakes.set(d.id, { t0: performance.now() });
    }
    showTip('该圆环被套扣或管道锁住，请先解开外围！', 2000);
    return;
  }
  if (!d.moved) {
    // 默认 tapToRotate = false：单纯点击圆环不会自动弹出消除，仅在用户主动开启辅助开关时才点击自动转
    if (S.tapToRotate) {
      const tgt = bestTapAngle(LV, ST, d.id);
      rotateRingTo(d.id, tgt, true);
    }
    return;
  }
  // 拖动松手：如在吸附范围内则顺滑对齐
  let a = G.viewAng[d.id];
  const snapRad = (S.snapDeg || 0) * DEG;
  if (snapRad > 0) {
    for (const tg of activeAnglesOnRing(LV, ST, d.id)) {
      if (angDiff(a, tg.angle) <= snapRad) { a = tg.angle; break; }
    }
  }
  rotateRingTo(d.id, a, true);
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => { if (!AUTO.running && !UI.drag) HAND.visible = false; });

// ---------------- 主循环 ----------------
let lastFrame = performance.now();
function frame() {
  try { frameBody(); } catch (e) { if (!frame.err) { frame.err = 1; console.error('frame error', e); } }
  requestAnimationFrame(frame);
}
function frameBody() {
  const now = performance.now(), dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], k = Math.min(1, (now - tw.t0) / tw.dur);
    tw.fn(tw.ease(k), k);
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  aeRecording = AE.active();
  if (aeRecording) FRAME = { items: [] };
  if (G && S.timerEnabled && !G.paused && !G.over && !G.panel) {
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    if (G.timeLeft <= 0) onTimeout();
  }
  updateCursor();
  if (endCardHidesHand()) { HAND.visible = false; HAND.alpha = 0; }
  else HAND.alpha += ((HAND.visible ? 1 : 0) - HAND.alpha) * Math.min(1, dt * 12);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawBackground(); if (aeRecording) FRAME.items.push({ id: 'bg', bg: true });
  if (G) {
    if (G.panel !== 'end') {
      drawPiecesAndLinks(now);
      drawHud();
      drawBoosters();
      drawTips(now);
      if (G.panel !== 'win') drawParts(now);
      drawFloaters(now);
      drawModalOverlay(now);
      if (G.panel === 'win') drawParts(now);
    }
    drawEndCard(now);
    // 触控波纹圈（原地倒序清理，避免空数组每帧 .filter 分配）
    if (G.ripples.length) {
      for (let i = G.ripples.length - 1; i >= 0; i--) {
        const r = G.ripples[i], k = (now - r.t0) / S.rippleDuration;
        if (k >= 1) { G.ripples.splice(i, 1); continue; }
        ctx.save(); ctx.globalAlpha = (1 - k) * 0.72;
        ctx.fillStyle = S.rippleColor; ctx.beginPath(); ctx.arc(r.x, r.y, W * S.rippleSize * (0.35 + 0.65 * k), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = S.rippleColor; ctx.lineWidth = S.rippleWidth * U; ctx.stroke(); ctx.restore();
      }
    }
  }
  drawHand();
  // 参考视频同款白色半透触控白点（拖动或按压时显示在触点处）
  if (S.showTouchDot && !H5_NO_HAND && (HAND.press > 0.2 || UI.drag || UI.barDrag)) {
    const tx = (UI.drag || UI.barDrag) ? UI.lastPtrX : HAND.x, ty = (UI.drag || UI.barDrag) ? UI.lastPtrY : HAND.y;
    if (tx > 0 && ty > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.strokeStyle = 'rgba(180,180,180,0.65)';
      ctx.lineWidth = 2.5 * U;
      ctx.beginPath(); ctx.arc(tx, ty, 20 * U, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  if (REC.rec) updateRecTime();
  if (AE.active()) { AE.sample(now, FRAME); updateAEButtons(); }
}

// ---------------- 录制 ----------------
function pickMime(audio = false) {
  const mp4 = [...(audio ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus'] : []), 'video/mp4;codecs=avc1.42E01E', 'video/mp4'];
  const webm = [...(audio ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] : []), 'video/webm;codecs=vp9', 'video/webm'];
  const order = S.recFormat === 'webm' ? webm.concat(mp4) : mp4.concat(webm);
  return order.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
function startRecording(auto = false) {
  if (REC.rec) return;
  if (!window.MediaRecorder || !canvas.captureStream) { toast('当前浏览器不支持录制'); return; }
  const stream = canvas.captureStream(+S.recFps); resumeAudio();
  const at = audioTrack(); if (at) stream.addTrack(at);
  const mime = pickMime(!!at);
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: Math.round(S.recBitrate * 1e6), audioBitsPerSecond: 128000 }); }
  catch (e) { toast('录制启动失败：' + e.message); return; }
  REC.rec = rec; REC.chunks = []; REC.mime = rec.mimeType || mime; REC.t0 = performance.now(); REC.auto = auto;
  REC.ae = false; if (S.aeWithRec && !AE.active()) { aeStart(); REC.ae = true; }
  rec.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  rec.onstop = () => {
    const type = REC.mime || 'video/webm', blob = new Blob(REC.chunks, { type }), ext = type.includes('mp4') ? 'mp4' : 'webm';
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `ringuntangle_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}_${W}x${H}.${ext}`;
    const url = URL.createObjectURL(blob); REC.list.unshift({ name, url, size: blob.size }); window.__lastRecording = { name, url, size: blob.size, type };
    downloadUrl(url, name);
    REC.rec = null; renderRecList(); updateButtons();
    if (REC.ae && AE.active()) { REC.ae = false; aeStopAndExport(); }
    toast(`录制完成：${name}（${(blob.size / 1048576).toFixed(1)} MB）`);
  };
  rec.start(250); updateButtons(); toast('开始录制（' + (REC.mime || 'default') + '）');
}
function stopRecording() { if (REC.rec && REC.rec.state !== 'inactive') REC.rec.stop(); }
function downloadUrl(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function downloadBlob(blob, name) { const url = URL.createObjectURL(blob); downloadUrl(url, name); return url; }

// ---------------- Schema 驱动控制面板 ----------------
const panelBody = $('#panelBody'), controls = {};
let regenTimer = 0;
function scheduleRegen() { clearTimeout(regenTimer); regenTimer = setTimeout(() => newGame(true), 180); }
function themeDiff(id) { const d = themeDefaults(DEFAULTS, id), o = {}; for (const k of THEME_KEYS) if (JSON.stringify(S[k]) !== JSON.stringify(d[k])) o[k] = S[k]; return o; }
function setTheme(id) {
  if (!THEMES[id]) id = 'parchment'; const old = S.theme || 'parchment';
  if (id !== old) { S.themeStore = { ...(S.themeStore || {}), [old]: themeDiff(old) }; Object.assign(S, themeDefaults(DEFAULTS, id), S.themeStore[id] || {}); S.theme = id; }
  ART.setPalette(S); bgKey = ''; saveSettings(); syncPanel();
}
function resetTheme() {
  Object.assign(S, themeDefaults(DEFAULTS, S.theme)); S.themeStore = { ...(S.themeStore || {}) }; delete S.themeStore[S.theme];
  ART.setPalette(S); bgKey = ''; saveSettings(); syncPanel(); toast('已恢复主题默认外观');
}
function onSetting(item, v) {
  if (item.k === 'theme') { setTheme(v); return; }
  if (item.k === 'h5Device') { S.h5Device = v; applyH5DevicePresetToSettings(S); saveSettings(); syncPanel(); try { if (window.__h5EditorDeviceFit) window.__h5EditorDeviceFit(); } catch (e) { } return; }
  if (item.k === 'h5DeviceW' || item.k === 'h5DeviceH') { S[item.k] = v; markH5DeviceCustomIfSizeEdited(S); saveSettings(); syncPanel(); try { if (window.__h5EditorDeviceFit) window.__h5EditorDeviceFit(); } catch (e) { } return; }
  S[item.k] = v; saveSettings();
  if (item.type === 'file') loadImg(item.k);
  if (item.kind === 'regen') scheduleRegen();
  else if (item.kind === 'art') { ART.setPalette(S); bgKey = ''; }
  else if (item.kind === 'res') { if (REC.rec) { toast('录制中不能改分辨率'); return; } setResolution(); }
  if (item.k.startsWith('hand')) drawHandPreview();
  if (item.k === 'manualHand' || item.k === 'hideCursor') updateCursor();
}
function fmt(v, step) { return step && step < 1 ? (+v).toFixed(String(step).split('.')[1].length) : v; }
const PANEL_OPEN_KEY = 'ringUntangleTool.panelOpen.v1';
const PANEL_ICONS = [['主题', '🎨'], ['关卡', '🧩'], ['零件', '🔗'], ['棋盘', '🪧'], ['动画', '✨'], ['音效', '🔊'], ['手指', '👆'], ['录制', '⏺'], ['导出 AE', '🎞'], ['导出 H5', '📱'], ['结束页', '🏁']];
const PANEL_CATS = [['主题', '🎮 玩法 · 关卡'], ['零件', '🖼 画面 · 材质'], ['动画', '🎵 动效 · 音效'], ['手指', '🎬 演示 · 录制 · 导出']];

function filterPanel(q) {
  q = String(q || '').trim().toLowerCase(); let cur = null, catVis = false;
  const flush = () => { if (cur) cur.classList.toggle('hidden-by-filter', !!q && !catVis); };
  for (const el of panelBody.children) {
    if (el.classList.contains('pcat')) { flush(); cur = el; catVis = false; continue; }
    if (el.tagName !== 'DETAILS') continue;
    const gname = (el.dataset.group || '').toLowerCase(), gHit = !q || gname.includes(q); let any = false;
    for (const r of el.querySelectorAll('.row')) { const hit = gHit || r.textContent.toLowerCase().includes(q); r.classList.toggle('hidden-by-filter', !hit); any = any || hit; }
    el.classList.toggle('hidden-by-filter', !any);
    if (q && any && !el.open) { el.dataset.autoOpen = '1'; el.open = true; } else if (!q && el.dataset.autoOpen) { delete el.dataset.autoOpen; el.open = false; }
    catVis = catVis || any;
  }
  flush();
}

function buildPanel() {
  panelBody.innerHTML = '';
  let openState = {}; try { openState = JSON.parse(localStorage.getItem(PANEL_OPEN_KEY) || '{}') || {}; } catch (e) { }
  for (const grp of SCHEMA) {
    const cat = PANEL_CATS.find(c => grp.group.startsWith(c[0]));
    if (cat) { const h = document.createElement('div'); h.className = 'pcat'; h.textContent = cat[1]; panelBody.appendChild(h); }
    const det = document.createElement('details'); det.open = grp.group in openState ? !!openState[grp.group] : !!grp.open; det.dataset.group = grp.group;
    det.addEventListener('toggle', () => { try { const o = JSON.parse(localStorage.getItem(PANEL_OPEN_KEY) || '{}') || {}; o[grp.group] = det.open; localStorage.setItem(PANEL_OPEN_KEY, JSON.stringify(o)); } catch (e) { } });
    const sum = document.createElement('summary'); const ic = (PANEL_ICONS.find(x => grp.group.startsWith(x[0])) || [0, '⚙'])[1];
    sum.innerHTML = `<span class="gi">${ic}</span><span class="gn"></span><span class="gc">${grp.items.length}</span>`; sum.querySelector('.gn').textContent = grp.group; det.appendChild(sum);
    for (const it of grp.items) {
      const row = document.createElement('div'); row.className = 'row';
      const lab = document.createElement('label'); lab.textContent = it.label; row.appendChild(lab);
      let el, val;
      if (it.type === 'range') {
        el = document.createElement('input'); el.type = 'range'; el.min = it.min; el.max = it.max; el.step = it.step;
        val = document.createElement('input'); val.type = 'number'; val.className = 'val'; val.step = it.step;
        el.oninput = () => { val.value = fmt(el.value, it.step); onSetting(it, +el.value); };
        val.onchange = () => { el.value = val.value; onSetting(it, +val.value); };
        row.appendChild(el); row.appendChild(val);
      } else if (it.type === 'number') {
        el = document.createElement('input'); el.type = 'number'; el.onchange = () => onSetting(it, +el.value); row.appendChild(el);
        if (it.k === 'seed') { const b = document.createElement('button'); b.textContent = '随机'; b.onclick = () => newGame(false); row.appendChild(b); }
      } else if (it.type === 'color') { el = document.createElement('input'); el.type = 'color'; el.oninput = () => onSetting(it, el.value); row.appendChild(el); }
      else if (it.type === 'checkbox') { el = document.createElement('input'); el.type = 'checkbox'; el.onchange = () => onSetting(it, el.checked); row.appendChild(el); }
      else if (it.type === 'switch') {
        el = document.createElement('input'); el.type = 'checkbox'; el.className = 'switch-input';
        const wrap = document.createElement('label'); wrap.className = 'switch'; const slider = document.createElement('span'); slider.className = 'slider'; wrap.appendChild(el); wrap.appendChild(slider);
        el.onchange = () => onSetting(it, el.checked); row.appendChild(wrap);
      } else if (it.type === 'select') {
        el = document.createElement('select'); it.options.forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; el.appendChild(o); });
        el.onchange = () => onSetting(it, it.num ? +el.value : el.value); row.appendChild(el);
      } else if (it.type === 'text') { el = document.createElement('input'); el.type = 'text'; el.onchange = () => onSetting(it, el.value); row.appendChild(el); }
      else if (it.type === 'button') {
        el = document.createElement('button'); el.textContent = it.text || '▶ 试听'; if (it.action) el.id = 'btn_' + it.action;
        el.onclick = it.action ? () => BUTTON_ACTIONS[it.action]() : () => { resumeAudio().then(() => SFX_NAMES.forEach((n, i) => setTimeout(() => sfx(n), i * 550))); };
        row.appendChild(el);
      } else if (it.type === 'file') {
        el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*';
        el.onchange = () => { const f = el.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => onSetting(it, fr.result); fr.readAsDataURL(f); };
        const clr = document.createElement('button'); clr.textContent = '清除'; clr.onclick = () => { el.value = ''; onSetting(it, ''); };
        row.appendChild(el); row.appendChild(clr);
      }
      row.classList.add('t-' + it.type); controls[it.k] = { it, el, val }; det.appendChild(row);
      if (it.k === 'handImage') {
        const pr = document.createElement('div'); pr.className = 'row handprev';
        pr.innerHTML = '<label>手指预览（点击设指尖锚点）</label><canvas id="handPrev" width="150" height="190"></canvas>';
        det.appendChild(pr);
      }
    }
    if (grp.group.startsWith('导出 H5')) det.insertAdjacentHTML('beforeend', '<div class="tip">支持 AppLovin / Meta / Google / Mintegral / Moloco / TikTok / Unity / Generic 8 大渠道，导出时自动移除编辑器与手指。</div>');
    panelBody.appendChild(det);
  }
  syncPanel();
  const hp = $('#handPrev');
  if (hp) hp.addEventListener('click', e => {
    const im = IMG.handImage; if (!im) return; const r = hp.getBoundingClientRect(), box = handPrevBox();
    const x = (e.clientX - r.left) * hp.width / r.width, y = (e.clientY - r.top) * hp.height / r.height;
    S.handAnchorX = clamp((x - box.x) / box.w, 0, 1); S.handAnchorY = clamp((y - box.y) / box.h, 0, 1);
    saveSettings(); syncPanel(); drawHandPreview();
  });
}
function handPrevBox() { const hp = $('#handPrev'), im = IMG.handImage; const k = Math.min(hp.width / im.width, hp.height / im.height); return { x: (hp.width - im.width * k) / 2, y: (hp.height - im.height * k) / 2, w: im.width * k, h: im.height * k }; }
function drawHandPreview() {
  const hp = $('#handPrev'); if (!hp) return; const c = hp.getContext('2d'); c.clearRect(0, 0, hp.width, hp.height); c.fillStyle = '#333'; c.fillRect(0, 0, hp.width, hp.height);
  if (!IMG.handImage) { c.fillStyle = '#aaa'; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('未上传手指', hp.width / 2, hp.height / 2); return; }
  const b = handPrevBox(); c.drawImage(IMG.handImage, b.x, b.y, b.w, b.h);
  const x = b.x + S.handAnchorX * b.w, y = b.y + S.handAnchorY * b.h;
  c.strokeStyle = '#0f0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + 8, y); c.moveTo(x, y - 8); c.lineTo(x, y + 8); c.stroke();
  c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke();
}
function syncPanel() {
  for (const k in controls) {
    const { it, el, val } = controls[k], v = S[k];
    if (it.type === 'checkbox' || it.type === 'switch') el.checked = !!v;
    else if (it.type !== 'file' && it.type !== 'button') el.value = v;
    if (val) val.value = fmt(v, it.step);
  }
}
function updateButtons() {
  $('#btnAuto').textContent = AUTO.running ? '⏹ 停止自动通关' : '▶ 自动通关'; $('#btnAuto').classList.toggle('on', AUTO.running);
  $('#btnRec').textContent = REC.rec ? '⏹ 停止录制' : '⏺ 开始录制'; $('#btnRec').classList.toggle('on', !!REC.rec);
}
function updateRecTime() { $('#recInfo').textContent = `录制中 ${((performance.now() - REC.t0) / 1000).toFixed(1)}s · ${W}×${H}@${S.recFps}`; }
function renderRecList() {
  const box = $('#recList'); box.innerHTML = ''; $('#recInfo').textContent = REC.list.length ? '' : '';
  REC.list.forEach(r => { const a = document.createElement('a'); a.href = r.url; a.download = r.name; a.textContent = `⬇ ${r.name} (${(r.size / 1048576).toFixed(1)}MB)`; box.appendChild(a); });
}
let toastTimer = 0;
function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2500); }

$('#btnNew').onclick = () => newGame(true, G ? G.n : null);
$('#btnSeed').onclick = () => newGame(false, G ? G.n : null);
$('#btnAuto').onclick = () => { resumeAudio(); autoSolve(); };
$('#btnRec').onclick = () => REC.rec ? stopRecording() : startRecording(false);
$('#btnShot').onclick = () => canvas.toBlob(b => downloadBlob(b, 'ringuntangle_screenshot.png'));
$('#btnExport').onclick = () => downloadBlob(new Blob([JSON.stringify({ app: 'ring-untangle-tool', version: SETTINGS_VERSION, settings: S }, null, 2)], { type: 'application/json' }), 'ringuntangle-settings.json');
function importJSON(txt) { const j0 = JSON.parse(txt), j = j0 && j0.settings ? j0.settings : j0; S = { ...DEFAULTS, ...themeDefaults(DEFAULTS, j.theme), ...j }; ART.setPalette(S); bgKey = ''; saveSettings(); syncPanel(); ['handImage', 'h5Icon', 'endIcon'].forEach(loadImg); setResolution(); newGame(true, null); }
$('#btnImport').onclick = () => $('#importFile').click();
$('#importFile').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(txt => { try { importJSON(txt); toast('设置已导入'); } catch (err) { toast('导入失败：' + err.message); } }); e.target.value = ''; };
$('#btnReset').onclick = () => { if (!confirm('确定恢复全部默认设置？')) return; S = { ...DEFAULTS, ...themeDefaults(DEFAULTS, S.theme), theme: S.theme, themeStore: {} }; ART.setPalette(S); bgKey = ''; saveSettings(); syncPanel(); setResolution(); newGame(true, null); toast('已恢复默认'); };

// ---------------- 导出 AE / H5 ----------------
const AE = createAERecorder({
  env: () => ({ S, G, W, H, U, IMG }),
  handState,
  withCtx(c2d, fn) { const old = ctx; ctx = c2d; try { fn(); } finally { ctx = old; } },
  drawBackground: () => { const o = FRAME; FRAME = { items: [] }; try { drawBackground(); } finally { FRAME = o; } },
});
let aeLastRec = null;
function aeStart() { AE.start(); updateAEButtons(); toast('开始记录 AE 时间轴'); }
async function aeStopAndExport() {
  const rec = AE.stop(); updateAEButtons();
  if (!rec || !rec.frames) { toast('没有记录到内容'); return null; }
  aeLastRec = rec; return aeExport(rec);
}
async function aeExport(rec = aeLastRec) {
  if (!rec) { toast('请先点击「开始记录」录制一段演示'); return null; }
  toast('正在生成纯 2D 原生图层 AE 工程包…');
  try {
    const r = await AE.exportZip(S, rec), url = downloadBlob(r.blob, r.name);
    window.__lastAEExport = { name: r.name, url, size: r.blob.size, stats: r.stats };
    toast(`AE 工程已导出：${r.name}（${(r.blob.size / 1048576).toFixed(2)} MB，${r.stats.layers} 图层）`);
    return window.__lastAEExport;
  } catch (e) { console.error(e); toast('AE 导出失败：' + e.message); return null; }
}
async function exportH5Zip() {
  try { return await exportH5PlayableFromPage({ toolId: 'ring-untangle-tool', S, stripDataUrls: [__H5_DEFAULT_HAND], status: m => toast(m), toast }); }
  catch (e) { console.error(e); toast('H5 导出失败：' + e.message); return null; }
}
const BUTTON_ACTIONS = { exportH5: () => exportH5Zip(), aeToggle: () => AE.active() ? aeStopAndExport() : aeStart(), aeExport: () => aeExport(), resetTheme: () => resetTheme() };
function updateAEButtons() {
  const b = document.getElementById('btn_aeToggle'); if (!b) return;
  b.textContent = AE.active() ? `■ 停止并导出（${AE.elapsed().toFixed(1)}s）` : '● 开始记录';
  b.classList.toggle('on', AE.active());
}

// ---------------- 选关 + 关卡搭建器 ----------------
CUSTOM.list = loadCustomList();
function refreshLevelSelect() {
  const sel = $('#levelSel'); if (!sel) return;
  const cur = G ? G.n : S.startLevel;
  sel.replaceChildren();
  LEVELS.forEach(l => sel.append(new Option(`第 ${l.id} 关 · ${l.name}`, String(l.id))));
  CUSTOM.list.forEach((o, i) => sel.append(new Option('★ ' + o.name, String(CUSTOM_DRAFT_N + 1 + i))));
  if (cur === CUSTOM_DRAFT_N && CUSTOM.draft) sel.append(new Option('✎ 试玩：' + CUSTOM.draft.name, String(CUSTOM_DRAFT_N)));
  sel.value = String(cur);
}
const BUILDER = createBuilder({
  get S() { return S; },
  play(def, n) { const d = JSON.parse(JSON.stringify(def)); if (n === CUSTOM_DRAFT_N) CUSTOM.draft = d; else CUSTOM.list[n - CUSTOM_DRAFT_N - 1] = d; stopAuto(true); newGame(true, n); },
  onListChange() { refreshLevelSelect(); },
  toast,
});
$('#btnBuilder').onclick = () => BUILDER.open();
$('#levelSel').onchange = e => { stopAuto(true); newGame(true, +e.target.value); };
{
  const ps = $('#panelSearch'); if (ps) ps.oninput = () => filterPanel(ps.value);
  const setAll = on => panelBody.querySelectorAll('details').forEach(d => { if (!d.classList.contains('hidden-by-filter')) d.open = on; });
  if ($('#btnExpandAll')) $('#btnExpandAll').onclick = () => setAll(true);
  if ($('#btnCollapseAll')) $('#btnCollapseAll').onclick = () => setAll(false);
}

// ---------------- 测试句柄与 H5 试玩模式 ----------------
window.__app = {
  BUILDER, refreshLevelSelect, setTheme, resetTheme, THEMES,
  AE, aeStart, aeStopAndExport, aeExport, exportH5Zip, get aeLastRec() { return aeLastRec; },
  get S() { return S; }, get G() { return G; }, get LV() { return LV; }, get ST() { return ST; },
  get HAND() { return HAND; }, get AUTO() { return AUTO; }, get REC() { return REC; },
  setSetting(k, v) { const it = SCHEMA.flatMap(g => g.items).find(i => i.k === k); if (it) { onSetting(it, v); syncPanel(); } else S[k] = v; },
  newGame, autoSolve, stopAuto, startRecording, stopRecording, rotateRingTo, pullBar, eliminatePiece, triggerHint, nextLevel, importJSON, audioState, sfx,
  core: { LEVELS, solve, canRotate, canPullBar, isLinkActive, applyRotate, applyPullBar, applyEliminate },
  idle: () => !!G && G.busy === 0 && !tweens.length && !G.escapes.length,
};

const __h5 = applyPlayableMode({
  applySettings: ps => { Object.assign(S, ps); },
  autoPlay: () => { try { autoSolve(); } catch (e) { } },
  state: () => { try { return G ? JSON.stringify([G.n, ST.cleared, ST.moves, G.over, G.panel]) : ''; } catch (e) { return ''; } },
  isEnded: () => { try { return !!(G && (G.panel === 'end' || G.panel === 'win' || G.panel === 'fail')); } catch (e) { return false; } },
  onResize: () => { },
});
if (__h5) { try { const panel = document.getElementById('panel'); if (panel) panel.style.display = 'none'; } catch (e) { } }
if (!__h5) bindEditorDevicePreview(() => S);

buildPanel(); drawHandPreview(); setResolution(); resetHand(); newGame(true, S.startLevel); renderRecList(); updateButtons(); refreshLevelSelect();
requestAnimationFrame(frame);
loadFonts().then(() => { window.__fontsReady = true; ART.clearArt(); bgKey = ''; });
