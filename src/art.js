// 解环大师 · 2D 程序化素材（1:1 对齐参考视频 f_001.jpg / crop_top.jpg / f_145.jpg）
// 2x 超采样离屏 Canvas + 按 key 缓存，画布渲染与 AE 导出复用同一份素材
import { PALETTE, BOARD } from './core.js';
import { FONT } from './fonts.js';

export const AS = 2;
const cache = new Map();
const MAX_CACHE = 420;
let artEpoch = 1;
let measureCtx = null;
function getMeasureCtx() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return measureCtx;
}
export function getEpoch() { return artEpoch; }
export function clearArt() { cache.clear(); artEpoch++; }

export function hexRgb(h) { const n = parseInt(String(h || '#888888').replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export function rgbHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function shade(h, k) { const [r, g, b] = hexRgb(h); return k >= 0 ? rgbHex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k) : rgbHex(r * (1 + k), g * (1 + k), b * (1 + k)); }
export function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

let PAL = {};
export function setPalette(S = {}) {
  PAL = {};
  for (const k of Object.keys(PALETTE)) {
    const base = PALETTE[k], main = S['col_' + k] || base.main;
    PAL[k] = { ...base, main, light: shade(main, 0.45), dark: shade(main, -0.32), rim: shade(main, -0.48) };
  }
  clearArt();
}
export const pal = k => PAL[k] || PALETTE[k] || PALETTE.red;
setPalette({});

export function mk(w, h, fn, ox = w / 2, oy = h / 2) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * AS); c.height = Math.ceil(h * AS);
  const g = c.getContext('2d'); g.scale(AS, AS); fn(g, w, h);
  return { canvas: c, w, h, ox, oy };
}
function memo(key, fn) {
  let a = cache.get(key);
  if (!a) {
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    a = fn();
    a.key = key;
    cache.set(key, a);
  }
  return a;
}

// ---- 1:1 参考视频糖果塑料管状立体着色（暖影 + 同色深边 + 饱和体 + 柔滑内高光） ----
function strokeGlossyTube(g, drawPath, P, thick, gloss, shadowAlpha) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (shadowAlpha > 0.01) {
    g.save(); g.translate(1.5, 4.2);
    g.strokeStyle = `rgba(92,58,18,${shadowAlpha})`; g.lineWidth = thick + 1.5; drawPath(g); g.stroke();
    g.restore();
  }
  // 细同色暗轮廓
  g.strokeStyle = P.rim; g.lineWidth = thick + 2.4; drawPath(g); g.stroke();
  // 深体
  g.strokeStyle = P.dark; g.lineWidth = thick; drawPath(g); g.stroke();
  // 亮主体
  g.strokeStyle = P.main; g.lineWidth = thick * 0.82; drawPath(g); g.stroke();
  // 光泽立体高光丝
  if (gloss > 0.01) {
    g.save(); g.translate(-thick * 0.06, -thick * 0.12);
    g.strokeStyle = P.light; g.globalAlpha = 0.78 * gloss; g.lineWidth = thick * 0.44; drawPath(g); g.stroke();
    g.strokeStyle = '#ffffff'; g.globalAlpha = 0.62 * gloss; g.lineWidth = thick * 0.18; drawPath(g); g.stroke();
    g.restore();
  }
}

export function ringAsset(color, r, gap, S) {
  const th = S.ringThickness || 13, gl = S.ringGloss ?? 0.78, sh = S.ringShadow ?? 0.24;
  const key = ['ring', color, Math.round(r), Math.round(gap * 100), th, gl, sh].join('|');
  return memo(key, () => {
    const pad = th + 10, sz = Math.ceil((r + pad) * 2), cx = sz / 2, cy = sz / 2;
    const P = pal(color);
    return mk(sz, sz, g => {
      const a0 = gap * 0.5, a1 = Math.PI * 2 - gap * 0.5;
      strokeGlossyTube(g, ctx => { ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); }, P, th, gl, sh);
    });
  });
}

export function closedRingAsset(color, r, S) {
  const th = S.ringThickness || 13, gl = S.ringGloss ?? 0.78, sh = S.ringShadow ?? 0.24;
  const key = ['closed', color, Math.round(r), th, gl, sh].join('|');
  return memo(key, () => {
    const pad = th + 10, sz = Math.ceil((r + pad) * 2), cx = sz / 2, cy = sz / 2;
    const P = pal(color);
    return mk(sz, sz, g => {
      strokeGlossyTube(g, ctx => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); }, P, th, gl, sh);
    });
  });
}

export function triangleAsset(color, r, S) {
  const th = S.ringThickness || 13, gl = S.ringGloss ?? 0.78, sh = S.ringShadow ?? 0.24;
  const key = ['tri', color, Math.round(r), th, gl, sh].join('|');
  return memo(key, () => {
    const rad = r * 1.14, pad = th + 12, sz = Math.ceil((rad + pad) * 2), cx = sz / 2, cy = sz / 2;
    const P = pal(color);
    return mk(sz, sz, g => {
      const pts = [0, 1, 2].map(i => {
        const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
        return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
      });
      strokeGlossyTube(g, ctx => {
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath();
      }, P, th, gl, sh);
    });
  });
}

export function squareAsset(color, r, S) {
  const th = S.ringThickness || 13, gl = S.ringGloss ?? 0.78, sh = S.ringShadow ?? 0.24;
  const key = ['sq', color, Math.round(r), th, gl, sh].join('|');
  return memo(key, () => {
    const half = r * 0.80, pad = th + 12, sz = Math.ceil((half * 1.45 + pad) * 2), cx = sz / 2, cy = sz / 2;
    const P = pal(color);
    return mk(sz, sz, g => {
      strokeGlossyTube(g, ctx => { rr(ctx, cx - half, cy - half, half * 2, half * 2, 5); }, P, th, gl, sh);
    });
  });
}

export function lbarAsset(color, shaftLen, hookLen, hookDir, S) {
  const th = (S.ringThickness || 13) * 1.02, gl = S.ringGloss ?? 0.78, sh = S.ringShadow ?? 0.24;
  const key = ['lbar', color, Math.round(shaftLen), Math.round(hookLen), hookDir, th, gl, sh].join('|');
  return memo(key, () => {
    const pad = th + 14;
    const w = Math.ceil(shaftLen + pad * 2), h = Math.ceil(hookLen + pad * 2);
    const ox = pad, oy = hookDir > 0 ? pad : h - pad;
    const P = pal(color);
    return mk(w, h, g => {
      const cr = 13;
      strokeGlossyTube(g, ctx => {
        ctx.beginPath();
        ctx.moveTo(ox, oy + hookDir * hookLen);
        ctx.lineTo(ox, oy + hookDir * cr);
        ctx.quadraticCurveTo(ox, oy, ox + cr, oy);
        ctx.lineTo(ox + shaftLen, oy);
      }, P, th, gl, sh);
    }, ox, oy);
  });
}

// ---- 紧凑精致彩色单向套扣（还原 crop_top.jpg：小巧抱箍紧密贴合在两环相切处） ----
export function claspAsset(color, span, S) {
  const sc = S.claspScale ?? 1.0;
  const cw = Math.max(18, Math.min(28, Math.round((span + 6) * sc)));
  const ch = Math.round(23 * sc);
  const key = ['clasp2', color, cw, ch].join('|');
  return memo(key, () => {
    const P = pal(color);
    return mk(cw + 8, ch + 8, (g, W, H) => {
      const cy = H / 2, x0 = 4;
      // 柔和投影
      g.fillStyle = 'rgba(70,38,10,0.22)'; rr(g, x0 + cw * 0.36, cy - ch * 0.44 + 2.5, cw * 0.62, ch * 0.88, 4); g.fill();
      const gr = g.createLinearGradient(0, cy - ch * 0.48, 0, cy + ch * 0.48);
      gr.addColorStop(0, P.light); gr.addColorStop(0.35, P.main); gr.addColorStop(0.85, P.dark); gr.addColorStop(1, P.rim);
      // 极短连接颈（连向母环）
      rr(g, x0, cy - ch * 0.24, cw * 0.56, ch * 0.48, 3);
      g.fillStyle = gr; g.fill(); g.lineWidth = 1.4; g.strokeStyle = P.rim; g.stroke();
      // 右侧紧凑抱箍（包住目标环管身）
      const bx = x0 + cw * 0.38, bw = cw * 0.62;
      rr(g, bx, cy - ch * 0.48, bw, ch * 0.96, 4.5);
      g.fillStyle = gr; g.fill(); g.stroke();
      // 顶部白亮光条
      g.fillStyle = 'rgba(255,255,255,0.58)'; rr(g, bx + 2, cy - ch * 0.36, bw - 4, ch * 0.22, 2); g.fill();
    });
  });
}

// ---- 紧凑银色双环铁扣（双端都还在时：像 crop_top.jpg 精致银灰双箍 + 细微铆钉） ----
export function silverClaspAsset(span, S) {
  const sc = S.claspScale ?? 1.0;
  const cw = Math.max(24, Math.min(34, Math.round((span + 8) * sc)));
  const ch = Math.round(24 * sc);
  const key = ['silver2', cw, ch].join('|');
  return memo(key, () => mk(cw + 8, ch + 8, (g, W, H) => {
    const cy = H / 2, x0 = 4;
    g.fillStyle = 'rgba(45,32,16,0.24)'; rr(g, x0, cy - ch * 0.46 + 2.5, cw, ch * 0.92, 5); g.fill();
    const gr = g.createLinearGradient(0, cy - ch * 0.48, 0, cy + ch * 0.48);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.32, '#dfe6ee'); gr.addColorStop(0.72, '#a3b0be'); gr.addColorStop(1, '#778594');
    // 中间短桥
    rr(g, x0 + cw * 0.26, cy - ch * 0.22, cw * 0.48, ch * 0.44, 2.5);
    g.fillStyle = gr; g.fill(); g.lineWidth = 1.3; g.strokeStyle = '#5a6775'; g.stroke();
    // 左右紧致银箍
    const bw = cw * 0.38;
    for (const bx of [x0, x0 + cw - bw]) {
      rr(g, bx, cy - ch * 0.48, bw, ch * 0.96, 4);
      g.fillStyle = gr; g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.78)'; rr(g, bx + 1.5, cy - ch * 0.34, bw - 3, ch * 0.2, 1.5); g.fill();
      for (const ry of [cy - ch * 0.22, cy + ch * 0.22]) {
        g.beginPath(); g.arc(bx + bw / 2, ry, 1.8 * sc, 0, Math.PI * 2); g.fillStyle = '#5d6b7a'; g.fill();
      }
    }
  }));
}

// ---- 单端留存银色铁扣（一端环已滑出、另一端环仍被铁扣卡住，还原 zoom_vlbar s3_01 与 strip_win win_01） ----
export function silverSingleAsset(S) {
  const sc = S.claspScale ?? 1.0;
  const cw = Math.round(24 * sc), ch = Math.round(24 * sc);
  return memo('silver1|' + cw, () => mk(cw + 8, ch + 8, (g, W, H) => {
    const cy = H / 2, x0 = 4;
    const gr = g.createLinearGradient(0, cy - ch * 0.48, 0, cy + ch * 0.48);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#dfe6ee'); gr.addColorStop(0.75, '#a3b0be'); gr.addColorStop(1, '#778594');
    // 左侧空耳 + 右侧仍套在环上的银箍
    rr(g, x0, cy - ch * 0.34, cw * 0.42, ch * 0.68, 3.5);
    g.fillStyle = gr; g.fill(); g.lineWidth = 1.3; g.strokeStyle = '#5a6775'; g.stroke();
    rr(g, x0 + cw * 0.36, cy - ch * 0.48, cw * 0.62, ch * 0.96, 4);
    g.fillStyle = gr; g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, x0 + cw * 0.42, cy - ch * 0.34, cw * 0.5, ch * 0.2, 1.5); g.fill();
    for (const ry of [cy - ch * 0.22, cy + ch * 0.22]) {
      g.beginPath(); g.arc(x0 + cw * 0.67, ry, 1.8 * sc, 0, Math.PI * 2); g.fillStyle = '#5d6b7a'; g.fill();
    }
  }));
}

// ---- L 型插销导向银箍 ----
export function barCollarAsset(S) {
  const sc = S.claspScale ?? 1.0;
  return memo('bcol2|' + sc, () => mk(22 * sc, 30 * sc, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.38, '#dce4ec'); gr.addColorStop(1, '#8594a3');
    rr(g, 3, 3, w - 6, h - 6, 4); g.fillStyle = gr; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#566473'; g.stroke();
    for (const ry of [8 * sc, h - 8 * sc]) {
      g.beginPath(); g.arc(w / 2, ry, 1.8 * sc, 0, Math.PI * 2); g.fillStyle = '#566473'; g.fill();
    }
  }));
}

// ---- 背景：1:1 复刻 f_001.jpg 顶部木栏 + 分隔线 + 羊皮菱格纸板 + 叠纸底边 + 倾斜银图钉 + 底部木托盘 ----
export function drawBoardBackground(g, W, H, S) {
  const U = W / 720;
  // 1. 整体淡暖米底（纸板外侧）
  g.fillStyle = '#f2ddae'; g.fillRect(0, 0, W, H);

  // 2. 顶部木质 HUD 区（0..326）
  const topG = g.createLinearGradient(0, 0, 0, 326 * U);
  topG.addColorStop(0, S.woodTop || '#b58756');
  topG.addColorStop(1, S.woodBot || '#9e7042');
  g.fillStyle = topG; g.fillRect(0, 0, W, 322 * U);
  // 顶栏底边木线槽
  g.fillStyle = '#754c24'; g.fillRect(0, 318 * U, W, 5 * U);
  g.fillStyle = '#cfa776'; g.fillRect(0, 323 * U, W, 4 * U);

  // 3. 底部木质托盘区（1314..1600）
  const botG = g.createLinearGradient(0, 1314 * U, 0, H);
  botG.addColorStop(0, S.woodTop || '#b08253');
  botG.addColorStop(1, S.woodBot || '#8f6338');
  rr(g, 0, 1312 * U, W, H - 1312 * U, 18 * U); g.fillStyle = botG; g.fill();
  g.fillStyle = '#d4ae7e'; g.fillRect(0, 1312 * U, W, 4 * U);

  // 4. 羊皮菱格纸板（x=16, y=358, w=688, h=928，与 grid_L1.jpg 完全一致）
  const bx = BOARD.x * U, by = BOARD.y * U, bw = BOARD.w * U, bh = BOARD.h * U;
  // 底部叠纸页边（3 层细线，参考视频最下沿）
  for (let i = 3; i >= 1; i--) {
    const oy = i * 5 * U;
    g.fillStyle = i % 2 ? '#ebd9b2' : '#d8c090';
    g.fillRect(bx + i * 1 * U, by + bh + oy - 6 * U, bw - i * 2 * U, 7 * U);
    g.strokeStyle = S.boardBorder || '#b59260'; g.lineWidth = 1.4 * U;
    g.strokeRect(bx + i * 1 * U, by + bh + oy - 6 * U, bw - i * 2 * U, 7 * U);
  }
  // 主纸面 + 低对比度柔和菱格
  g.save();
  g.beginPath(); g.rect(bx, by, bw, bh); g.fillStyle = S.boardBg1 || '#f5e7c2'; g.fill(); g.clip();
  const dw = 68 * U, dh = 90 * U;
  g.fillStyle = S.boardBg2 || '#efe0b7';
  for (let r = -1; r < bh / dh + 2; r++) {
    for (let c = -1; c < bw / dw + 2; c++) {
      const cx = bx + (c + (r % 2) * 0.5) * dw, cy = by + r * dh;
      g.beginPath(); g.moveTo(cx, cy - dh * 0.49); g.lineTo(cx + dw * 0.49, cy); g.lineTo(cx, cy + dh * 0.49); g.lineTo(cx - dw * 0.49, cy); g.closePath(); g.fill();
    }
  }
  // 顶部极淡内投影
  const ig = g.createLinearGradient(0, by, 0, by + 20 * U);
  ig.addColorStop(0, 'rgba(130,90,40,0.14)'); ig.addColorStop(1, 'rgba(130,90,40,0)');
  g.fillStyle = ig; g.fillRect(bx, by, bw, 20 * U);
  g.restore();

  // 纸板双线装订框
  g.strokeStyle = '#fff6dc'; g.lineWidth = 5 * U; g.strokeRect(bx, by, bw, bh);
  g.strokeStyle = S.boardBorder || '#b59260'; g.lineWidth = 2.2 * U; g.strokeRect(bx - 2 * U, by - 2 * U, bw + 4 * U, bh + 4 * U);
  g.strokeStyle = '#d4b888'; g.lineWidth = 1.4 * U; g.strokeRect(bx + 4 * U, by + 4 * U, bw - 8 * U, bh - 8 * U);

  // 左右上角倾斜银色小图钉（还原 f_001.jpg）
  if (S.showPins !== false) {
    for (const [px, side] of [[bx + 10 * U, -1], [bx + bw - 10 * U, 1]]) {
      const py = by + 12 * U;
      g.save(); g.translate(px, py); g.rotate(side * -0.5);
      // 针脚
      g.strokeStyle = '#738291'; g.lineWidth = 3 * U; g.beginPath(); g.moveTo(0, 4 * U); g.lineTo(0, 15 * U); g.stroke();
      // 钉帽
      g.fillStyle = 'rgba(50,30,10,0.22)'; g.beginPath(); g.ellipse(2 * U, 4 * U, 11 * U, 6 * U, 0, 0, Math.PI * 2); g.fill();
      const pg = g.createLinearGradient(-10 * U, -4 * U, 10 * U, 6 * U);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.5, '#d6e2ed'); pg.addColorStop(1, '#8ea1b5');
      g.fillStyle = pg; g.beginPath(); g.ellipse(0, 0, 11 * U, 6 * U, 0, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.4 * U; g.strokeStyle = '#607387'; g.stroke();
      g.restore();
    }
  }
}

// ---- 文本 ----
export function textAsset(str, o = {}) {
  const size = o.size || 38, fill = o.fill || '#fff', stroke = o.stroke === undefined ? '#4a260a' : o.stroke, sw = o.sw ?? size * 0.14, shadow = o.shadow ?? true;
  const key = ['txt', str, size, fill, stroke, sw, shadow, o.grad || ''].join('|');
  return memo(key, () => {
    const m = getMeasureCtx(); m.font = `800 ${size}px ${FONT}`;
    const tw = Math.ceil(m.measureText(str).width + sw * 2 + 12), th = Math.ceil(size * 1.5 + sw * 2 + 8);
    return mk(tw, th, (g, w, h) => {
      g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const cy = h / 2 + size * 0.04;
      if (shadow) {
        g.fillStyle = 'rgba(0,0,0,.25)';
        if (stroke && sw) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = sw * 2; g.strokeText(str, w / 2, cy + size * 0.07); }
        g.fillText(str, w / 2, cy + size * 0.07);
      }
      if (stroke && sw) { g.strokeStyle = stroke; g.lineWidth = sw * 2; g.strokeText(str, w / 2, cy); }
      if (o.grad) {
        const gr = g.createLinearGradient(0, cy - size * 0.5, 0, cy + size * 0.5);
        gr.addColorStop(0, o.grad[0]); gr.addColorStop(1, o.grad[1]); g.fillStyle = gr;
      } else g.fillStyle = fill;
      g.fillText(str, w / 2, cy);
    });
  });
}

// ---- 顶栏元素（像素对齐 f_001.jpg） ----
export function wechatCapsuleAsset() {
  return memo('wxcap', () => mk(190, 62, (g, w, h) => {
    rr(g, 2, 2, w - 4, h - 4, 29); g.fillStyle = 'rgba(72,46,24,0.34)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(w / 2, 16); g.lineTo(w / 2, h - 16); g.stroke();
    // 三点
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(46, h / 2, 4, 0, Math.PI * 2); g.arc(62, h / 2, 6, 0, Math.PI * 2); g.arc(78, h / 2, 4, 0, Math.PI * 2); g.fill();
    // 右侧同心圆
    g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.beginPath(); g.arc(140, h / 2, 13, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(140, h / 2, 5, 0, Math.PI * 2); g.fill();
  }));
}

export function pauseBtnAsset() {
  return memo('pauseBtn2', () => mk(78, 78, (g, w, h) => {
    rr(g, 3, 7, w - 6, h - 10, 16); g.fillStyle = '#1263a8'; g.fill();
    const gr = g.createLinearGradient(0, 3, 0, h - 10); gr.addColorStop(0, '#62d7ff'); gr.addColorStop(1, '#1d90e6');
    rr(g, 3, 3, w - 6, h - 12, 16); g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#0e4c80'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.42)'; rr(g, 11, 8, w - 22, 12, 6); g.fill();
    for (const x of [24, 43]) {
      rr(g, x, 20, 12, 34, 5); g.fillStyle = '#ffe052'; g.fill(); g.lineWidth = 2.2; g.strokeStyle = '#874c08'; g.stroke();
    }
  }));
}

export function levelPlaqueAsset(label) {
  return memo('plaque2|' + label, () => mk(296, 62, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8f643d'); gr.addColorStop(1, '#a6794f');
    rr(g, 2, 2, w - 4, h - 4, 16); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(70,40,14,0.35)'; g.lineWidth = 2; g.stroke();
    g.font = `800 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 5.5; g.strokeStyle = '#4a260a'; g.strokeText(label, w / 2, h / 2 + 1);
    g.fillStyle = '#fffcf5'; g.fillText(label, w / 2, h / 2 + 1);
  }));
}

export function bombBarBgAsset() {
  return memo('bombBg2', () => mk(238, 66, (g, w, h) => {
    // 槽底
    rr(g, 32, 18, 198, 28, 14); g.fillStyle = '#381e0b'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#633c1c'; g.stroke();
    // 左侧炸药筒（倾斜红白捆绑 + 燃烧引信火花）
    g.save(); g.translate(28, 34); g.rotate(-0.32);
    rr(g, -14, -20, 28, 38, 6); g.fillStyle = '#e03326'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = '#5c100a'; g.stroke();
    // 交叉白绷带
    g.strokeStyle = '#f8ead0'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-12, -8); g.lineTo(12, 8); g.moveTo(12, -8); g.lineTo(-12, 8); g.stroke();
    // 引信 + 火花
    g.strokeStyle = '#ffd24a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(8, -32, 18, -28); g.stroke();
    g.fillStyle = '#fff066'; g.beginPath(); g.arc(18, -28, 6.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff6d1f'; g.beginPath(); g.arc(18, -28, 3.2, 0, Math.PI * 2); g.fill();
    g.restore();
  }));
}

// 红橙黄斜条纹进度填充（1:1 还原 f_001.jpg 炸弹条）
export function bombBarFillAsset() {
  return memo('bombFill2', () => mk(190, 22, (g, w, h) => {
    g.save(); rr(g, 0, 0, w, h, 11); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffe35c'); gr.addColorStop(0.55, '#ff8e1c'); gr.addColorStop(1, '#d93818');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,210,0.34)';
    for (let x = -20; x < w + 20; x += 22) {
      g.beginPath(); g.moveTo(x, h); g.lineTo(x + 10, h); g.lineTo(x + 20, 0); g.lineTo(x + 10, 0); g.closePath(); g.fill();
    }
    g.restore();
  }));
}

export function energyPillAsset(val) {
  return memo('energy2|' + val, () => mk(206, 62, (g, w, h) => {
    rr(g, 28, 12, 172, 38, 12); g.fillStyle = '#875c36'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = '#472a12'; g.stroke();
    // 蓝色闪电
    g.save(); g.translate(28, 32);
    g.beginPath(); g.moveTo(-4, -22); g.lineTo(14, -22); g.lineTo(3, -3); g.lineTo(15, -3); g.lineTo(-10, 24); g.lineTo(-4, 3); g.lineTo(-14, 3); g.closePath();
    const lg = g.createLinearGradient(0, -22, 0, 24); lg.addColorStop(0, '#78eeff'); lg.addColorStop(1, '#1298e6');
    g.fillStyle = lg; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0c436b'; g.stroke();
    g.restore();
    // 数值
    g.font = `800 26px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffaf0';
    g.fillText(String(val), 108, 32);
    // 加号格
    rr(g, 156, 13, 42, 36, 10); g.fillStyle = '#9e6f44'; g.fill(); g.strokeStyle = '#472a12'; g.lineWidth = 2.4; g.stroke();
    g.strokeStyle = '#3b1e08'; g.lineWidth = 4.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(169, 31); g.lineTo(185, 31); g.moveTo(177, 23); g.lineTo(177, 39); g.stroke();
  }));
}

export function hingeDecoAsset() {
  return memo('hinge2', () => mk(126, 34, (g, w, h) => {
    rr(g, 8, 4, 110, 26, 13); g.fillStyle = '#4a2a12'; g.fill();
    g.fillStyle = '#cfa776'; g.fillRect(34, 12, 58, 10);
    for (const cx of [30, 96]) { g.beginPath(); g.arc(cx, 17, 11, 0, Math.PI * 2); g.fillStyle = '#cfa776'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#4a2a12'; g.stroke(); }
  }));
}

// ---- 底部金色按钮（重置 / 消除 / 提示，精确比例 168×68） ----
export const BOOSTER = { w: 168, h: 68 };
export function boosterBtnAsset(label, active = false) {
  return memo('bst2|' + label + '|' + active, () => mk(BOOSTER.w + 8, BOOSTER.h + 12, (g, w, h) => {
    const x0 = 4, y0 = 4;
    rr(g, x0, y0 + 5, BOOSTER.w, BOOSTER.h, 14); g.fillStyle = '#7d480a'; g.fill();
    const gr = g.createLinearGradient(0, y0, 0, y0 + BOOSTER.h);
    if (active) { gr.addColorStop(0, '#9bff7a'); gr.addColorStop(1, '#3ec238'); }
    else { gr.addColorStop(0, '#ffea75'); gr.addColorStop(0.55, '#ffc530'); gr.addColorStop(1, '#e69412'); }
    rr(g, x0, y0, BOOSTER.w, BOOSTER.h, 14); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = '#6b3a08'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.42)'; rr(g, x0 + 9, y0 + 4, BOOSTER.w - 18, 13, 6); g.fill();
    // 摄像机图标
    rr(g, x0 + 15, y0 + 18, 32, 28, 6); g.fillStyle = '#4a2608'; g.fill();
    g.beginPath(); g.moveTo(x0 + 47, y0 + 25); g.lineTo(x0 + 57, y0 + 19); g.lineTo(x0 + 57, y0 + 45); g.lineTo(x0 + 47, y0 + 39); g.closePath(); g.fill();
    g.fillStyle = '#ffe873'; g.beginPath(); g.moveTo(x0 + 26, y0 + 25); g.lineTo(x0 + 38, y0 + 32); g.lineTo(x0 + 26, y0 + 39); g.closePath(); g.fill();
    // 粗描边白字
    g.font = `800 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 6.5; g.strokeStyle = '#4a2608'; g.strokeText(label, x0 + 112, y0 + 35);
    g.fillStyle = '#ffffff'; g.fillText(label, x0 + 112, y0 + 35);
  }));
}

export function tipAsset(str) {
  return memo('tip2|' + str, () => {
    const m = getMeasureCtx(); m.font = `800 22px ${FONT}`;
    const tw = Math.min(640, Math.ceil(m.measureText(str).width) + 48), th = 46;
    return mk(tw, th + 6, (g, w, h) => {
      rr(g, 0, 3, w, th, 23); g.fillStyle = 'rgba(0,0,0,.2)'; g.fill();
      rr(g, 0, 0, w, th, 23); g.fillStyle = '#5c3312'; g.fill(); rr(g, 3, 3, w - 6, th - 6, 20); g.fillStyle = '#fff6e0'; g.fill();
      g.font = `800 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5c3312';
      g.fillText(str, w / 2, th / 2 + 1, w - 28);
    });
  });
}

// ---- 1:1 复刻「恭喜通关」弹窗（f_145.jpg：羽翼金冠 + 飘带红幅 + 统计卡 + 蓝下一关 / 橙[▶]三倍领取） ----
export const MODAL = { w: 620, h: 780 };
export function winModalAsset(S, remainSec, coins) {
  const key = ['winM2', S.winTitle, S.winNextBtn, S.winTripleBtn, Math.round(remainSec), coins].join('|');
  return memo(key, () => mk(MODAL.w, MODAL.h, (g, w, h) => {
    const cx = w / 2;
    // 主卡片（厚黄框 + 奶白底）
    rr(g, 52, 174, w - 104, 434, 20); g.fillStyle = '#c99024'; g.fill();
    rr(g, 52, 166, w - 104, 434, 20); g.fillStyle = '#f5cb5c'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#7a4810'; g.stroke();
    rr(g, 70, 202, w - 140, 378, 14); g.fillStyle = '#fff7e0'; g.fill();
    // 内统计框
    rr(g, 92, 226, w - 184, 212, 10); g.fillStyle = '#f2e0ba'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#d4ba88'; g.stroke();
    g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a2a10';
    g.fillText(`剩余时间：${Math.max(0, Math.round(remainSec))} 秒`, cx, 290);
    // 金币
    g.beginPath(); g.arc(cx - 42, 364, 22, 0, Math.PI * 2); g.fillStyle = '#ffd238'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#9c6208'; g.stroke();
    g.beginPath(); g.arc(cx - 42, 364, 14, 0, Math.PI * 2); g.strokeStyle = '#d48d14'; g.lineWidth = 2.2; g.stroke();
    g.font = `800 36px ${FONT}`; g.fillStyle = '#4a260a'; g.textAlign = 'left'; g.fillText(String(coins), cx - 8, 366);
    // 首页图标
    rr(g, cx - 32, 466, 64, 64, 10); g.fillStyle = '#f5a938'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#5a310e'; g.stroke();
    g.strokeStyle = '#4a260a'; g.lineWidth = 4.5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - 18, 498); g.lineTo(cx, 480); g.lineTo(cx + 18, 498); g.lineTo(cx + 13, 498); g.lineTo(cx + 13, 516); g.lineTo(cx - 13, 516); g.lineTo(cx - 13, 498); g.closePath(); g.stroke();
    g.font = `700 22px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#4a2a10'; g.fillText('首页', cx, 552);

    // 顶部白羽翼（多层羽毛细节）
    for (const s of [-1, 1]) {
      g.save(); g.translate(cx + s * 110, 88); g.scale(s, 1);
      g.fillStyle = '#fffdf7'; g.strokeStyle = '#c4a87a'; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-42, 28); g.quadraticCurveTo(6, -24, 68, -46); g.quadraticCurveTo(60, 0, 26, 20); g.quadraticCurveTo(54, 14, 60, 6); g.quadraticCurveTo(42, 30, 14, 34); g.quadraticCurveTo(36, 36, 42, 28); g.quadraticCurveTo(10, 48, -36, 42); g.closePath();
      g.fill(); g.stroke();
      g.restore();
    }
    // 金皇冠
    g.beginPath(); g.moveTo(cx - 60, 120); g.lineTo(cx - 72, 58); g.lineTo(cx - 30, 84); g.lineTo(cx, 42); g.lineTo(cx + 30, 84); g.lineTo(cx + 72, 58); g.lineTo(cx + 60, 120); g.closePath();
    const cg = g.createLinearGradient(0, 42, 0, 120); cg.addColorStop(0, '#fff48a'); cg.addColorStop(0.55, '#ffc224'); cg.addColorStop(1, '#cf750a');
    g.fillStyle = cg; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#7a4508'; g.stroke();
    g.fillStyle = '#e83830'; g.beginPath(); g.arc(cx, 94, 7.5, 0, Math.PI * 2); g.fill();

    // 红丝带横幅
    const rg = g.createLinearGradient(0, 120, 0, 200); rg.addColorStop(0, '#ed3838'); rg.addColorStop(1, '#9e1010');
    g.fillStyle = '#780b0b';
    g.beginPath(); g.moveTo(14, 140); g.lineTo(86, 140); g.lineTo(86, 206); g.lineTo(14, 206); g.lineTo(40, 173); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(w - 14, 140); g.lineTo(w - 86, 140); g.lineTo(w - 86, 206); g.lineTo(w - 14, 206); g.lineTo(w - 40, 173); g.closePath(); g.fill();
    rr(g, 72, 124, w - 144, 80, 16); g.fillStyle = rg; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#630808'; g.stroke();
    g.font = `800 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 8; g.strokeStyle = '#5e1408'; g.strokeText(S.winTitle || '恭喜通关', cx, 166);
    const tg = g.createLinearGradient(0, 138, 0, 192); tg.addColorStop(0, '#fff7ad'); tg.addColorStop(1, '#ffb82e');
    g.fillStyle = tg; g.fillText(S.winTitle || '恭喜通关', cx, 166);

    // 底部双按钮：蓝「下一关」 + 橙「[▶] 三倍领取」（参考视频 f_145.jpg 同款）
    const drawBtn = (x, y, bw, bh, c1, c2, bd, txt, withAdIcon) => {
      rr(g, x, y + 6, bw, bh, 22); g.fillStyle = bd; g.fill();
      const bg2 = g.createLinearGradient(0, y, 0, y + bh); bg2.addColorStop(0, c1); bg2.addColorStop(1, c2);
      rr(g, x, y, bw, bh, 22); g.fillStyle = bg2; g.fill(); g.lineWidth = 3; g.strokeStyle = bd; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.34)'; rr(g, x + 14, y + 6, bw - 28, 14, 7); g.fill();
      if (withAdIcon) {
        rr(g, x + 18, y + 25, 30, 26, 5); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = bd; g.stroke();
        g.fillStyle = bd; g.beginPath(); g.moveTo(x + 28, y + 31); g.lineTo(x + 39, y + 38); g.lineTo(x + 28, y + 45); g.closePath(); g.fill();
      }
      g.font = `800 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 6; g.strokeStyle = bd;
      const tx = withAdIcon ? x + bw / 2 + 18 : x + bw / 2;
      g.strokeText(txt, tx, y + bh / 2 + 1);
      g.fillStyle = '#fff'; g.fillText(txt, tx, y + bh / 2 + 1);
    };
    drawBtn(60, 648, 226, 78, '#66b8ff', '#266de0', '#163f8c', S.winNextBtn || '下一关', false);
    drawBtn(328, 648, 232, 78, '#ffb940', '#eb7a12', '#8a3e06', S.winTripleBtn || '三倍领取', true);
  }));
}

export function failModalAsset(S) {
  const key = ['failM2', S.failTitle, S.failBtn].join('|');
  return memo(key, () => mk(540, 440, (g, w, h) => {
    const cx = w / 2;
    rr(g, 16, 16, w - 32, h - 32, 24); g.fillStyle = '#f5cb5c'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#7a4810'; g.stroke();
    rr(g, 34, 34, w - 68, h - 68, 18); g.fillStyle = '#fff7e0'; g.fill();
    rr(g, 90, 48, w - 180, 72, 16); g.fillStyle = '#e04238'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#6e110c'; g.stroke();
    g.font = `800 42px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 6; g.strokeStyle = '#5c100a'; g.strokeText(S.failTitle || '时间到啦', cx, 85); g.fillStyle = '#fff'; g.fillText(S.failTitle || '时间到啦', cx, 85);
    g.font = `700 28px ${FONT}`; g.fillStyle = '#6b4018'; g.fillText('差一点就全部解开了，再试一次吧！', cx, 198);
    rr(g, 130, 290, w - 260, 78, 20); g.fillStyle = '#256d24'; g.fill();
    const bg2 = g.createLinearGradient(0, 284, 0, 362); bg2.addColorStop(0, '#7ee063'); bg2.addColorStop(1, '#38a632');
    rr(g, 130, 284, w - 260, 78, 20); g.fillStyle = bg2; g.fill(); g.lineWidth = 3; g.strokeStyle = '#256d24'; g.stroke();
    g.font = `800 34px ${FONT}`; g.lineWidth = 6; g.strokeStyle = '#1d541c'; g.strokeText(S.failBtn || '重新挑战', cx, 324); g.fillStyle = '#fff'; g.fillText(S.failBtn || '重新挑战', cx, 324);
  }));
}

// ---- 粒子（参考视频通关时的彩色长飘带 + 亮色彩纸） ----
export function confettiAsset(col) { return memo('conf|' + col, () => mk(16, 10, (g, w, h) => { rr(g, 0, 0, w, h, 1.5); g.fillStyle = col; g.fill(); })); }
export function ribbonAsset(col) {
  return memo('rib|' + col, () => mk(14, 72, (g, w, h) => {
    g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, 4); g.bezierCurveTo(w, h * 0.35, 0, h * 0.65, w / 2, h - 4); g.stroke();
  }));
}
export function endBtnAsset(bw, bh, color, label) {
  const key = ['endbtn', bw, bh, color, label].join('|');
  return memo(key, () => mk(bw, bh, (g, w, h) => {
    rr(g, 0, 8, w, h - 8, 28); g.fillStyle = shade(color, -0.35); g.fill();
    rr(g, 0, 0, w, h - 8, 28); g.fillStyle = color; g.fill();
    g.font = `800 ${Math.round(h * 0.42)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.lineJoin = 'round';
    g.strokeStyle = '#1f5a1d'; g.strokeText(label, w / 2, h * 0.46); g.fillStyle = '#fff'; g.fillText(label, w / 2, h * 0.46);
  }));
}

export function sparkAsset(col) {
  return memo('spk|' + col, () => mk(24, 24, (g, w, h) => {
    g.translate(12, 12); g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 3 : 11; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  }));
}
