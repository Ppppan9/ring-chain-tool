// 解环大师 · 工作室级可视化关卡搭建器
// 核心体验：大画布直操 + 磁吸相切自动对齐 + 画布金色拖拽旋转手柄 + 滚轮微调角度 + 右键快删 + L型管道一键吸附放置
//           + 拖线连扣/点扣选中反转方向/切换银扣 + 「智能连扣(保可解)」 + 「一键修死锁」 + 「显示解序」 + 参数化随机生成
import {
  PALETTE, BOARD, CUSTOM, makeLevel, buildLevel, validateCustom,
  autoWireCustom, fixDeadlocksCustom, linkAnchorAngles, normAng, DEG,
} from './core.js';
import * as ART from './art.js';
import { FONT } from './fonts.js';

const LSK = 'ringUntangle.customLevels.v1';
const ALL_COLORS = Object.keys(PALETTE);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}

export function loadCustomList() {
  try {
    const a = JSON.parse(localStorage.getItem(LSK) || '[]');
    return Array.isArray(a) ? a.filter(x => x && Array.isArray(x.pieces)) : [];
  } catch (e) { return []; }
}
export function saveCustomList() {
  try { localStorage.setItem(LSK, JSON.stringify(CUSTOM.list)); } catch (e) { }
}
export function templateFromLevel(S, n) {
  const lv = makeLevel(S, n);
  return {
    v: 1, name: n === 1 ? '视频第1关副本' : `第 ${n} 关副本`,
    time: lv.def.time || 143, gapDeg: S.gapDeg || 68,
    pieces: lv.pieces.map(p => ({ ...p })),
    links: lv.links.map(l => ({ ...l })),
  };
}

const CSS = `
#ru-modal{position:fixed;inset:0;z-index:100;display:none;align-items:center;justify-content:center;background:rgba(28,16,6,.72);backdrop-filter:blur(4px);font-family:${FONT};color:#4a2a10}
#ru-modal.open{display:flex}#ru-modal *{box-sizing:border-box}
.ru-win{width:min(1260px,97vw);height:min(870px,96vh);display:flex;flex-direction:column;background:linear-gradient(#fff6dc,#ffe9b8);border:5px solid #8a5426;border-radius:22px;box-shadow:0 14px 0 #5d3615,0 24px 54px rgba(0,0,0,.5);overflow:hidden}
.ru-head{display:flex;align-items:center;gap:8px;padding:8px 14px;background:linear-gradient(#c68c4e,#945d2a);border-bottom:4px solid #6b3f16}
.ru-title{font-size:19px;font-weight:800;color:#fff;text-shadow:0 2px 0 #5a310e;white-space:nowrap}
.ru-name{width:210px;font:inherit;font-size:14px;font-weight:700;padding:4px 10px;border-radius:10px;border:3px solid #6b3f16;background:#fffaf0;color:#4a2a10}
.ru-sp{flex:1}
.ru-toolbar{display:flex;align-items:center;gap:5px;padding:6px 12px;background:#f5dfad;border-bottom:3px solid #c9995a;flex-wrap:wrap}
.ru-tool{font:inherit;font-weight:800;font-size:12px;color:#5a3414;background:linear-gradient(#fffaf0,#f3dca8);border:2.5px solid #9e6b35;border-bottom-width:4px;border-radius:10px;padding:4px 9px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.ru-tool:hover{filter:brightness(1.05)}.ru-tool.on{color:#fff;background:linear-gradient(#ff9b38,#d9620e);border-color:#7a3304;text-shadow:0 1px 0 rgba(0,0,0,.35)}
.ru-tool kbd{font:700 10px monospace;opacity:.7;background:rgba(0,0,0,.08);padding:0 4px;border-radius:4px}
.ru-tool.on kbd{background:rgba(255,255,255,.22);opacity:1}
.ru-btn{font:inherit;font-weight:800;font-size:13px;color:#fff;background:linear-gradient(#b98652,#8a5426);border:2.5px solid #5d3615;border-bottom-width:4px;border-radius:10px;padding:4px 10px;cursor:pointer;text-shadow:0 1px 0 rgba(0,0,0,.3);white-space:nowrap}
.ru-btn:hover{filter:brightness(1.08)}.ru-btn:active{transform:translateY(1px);border-bottom-width:2.5px}
.ru-btn.green{background:linear-gradient(#7ee063,#3fa83a);border-color:#256d24}
.ru-btn.blue{background:linear-gradient(#6db8ff,#3a7fd6);border-color:#245a9c}
.ru-btn.orange{background:linear-gradient(#ffc36b,#e8861f);border-color:#9a5310}
.ru-btn.red{background:linear-gradient(#ff8080,#d63a3a);border-color:#8f2222}
.ru-btn.ghost{background:linear-gradient(#fff8e6,#f0d8a2);color:#6e3f14;border-color:#b08046;text-shadow:none}
.ru-btn.sm{font-size:12px;padding:3px 8px}
.ru-btn.on{outline:3px solid #ffd02a}
.ru-btn[disabled]{opacity:.45;pointer-events:none}
.ru-body{flex:1;min-height:0;display:flex;gap:10px;padding:10px}
.ru-stage{flex:1 1 62%;min-width:0;display:flex;flex-direction:column;gap:6px}
.ru-view{position:relative;flex:1;min-height:0;border-radius:16px;border:4px solid #8a5426;background:#e8d2a2;overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 18px rgba(90,50,10,.15)}
.ru-view canvas{max-width:100%;max-height:100%;aspect-ratio:688/928;display:block;touch-action:none}
.ru-cbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 8px;background:#fff8e6;border:2.5px solid #d4ab66;border-radius:12px}
.ru-cbar .sep{width:2px;height:18px;background:#e0c084;margin:0 2px}
.ru-side{flex:0 0 365px;min-width:0;display:flex;flex-direction:column;gap:0}
.ru-tabs{display:flex;gap:4px;padding-left:6px}
.ru-tab{font:inherit;font-weight:800;font-size:13px;color:#7a4a1c;background:#ecd29c;border:3px solid #8a5426;border-bottom:none;border-radius:12px 12px 0 0;padding:5px 12px;cursor:pointer}
.ru-tab.on{background:#fffaf0;color:#c95e0c;position:relative;top:3px;padding-bottom:8px}
.ru-pane{flex:1;min-height:0;overflow:auto;background:#fffaf0;border:3.5px solid #8a5426;border-radius:0 14px 14px 14px;padding:10px}
.ru-card{background:#fff;border:2.5px solid #e3c486;border-radius:12px;padding:8px 10px;margin-bottom:8px}
.ru-sub{font-size:12px;font-weight:800;color:#9a5a20;margin:0 0 6px;display:flex;align-items:center;justify-content:space-between}
.ru-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:5px 0}
.ru-row label{font-size:12px;font-weight:700;color:#5a3414;min-width:86px}
.ru-row input[type=range]{flex:1;min-width:70px;accent-color:#d97518}
.ru-sw{width:28px;height:28px;border-radius:9px;border:2.5px solid #4a2a10;cursor:pointer;padding:0;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)}
.ru-sw.sel{outline:3px solid #ffba00;outline-offset:1.5px;transform:scale(1.12)}
.ru-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:10px;font-size:12px;font-weight:800;border:2px solid}
.ru-chip.ok{background:#e0f8dc;color:#1f751b;border-color:#68c45e}.ru-chip.warn{background:#fff3cc;color:#8a6200;border-color:#e6b93a}.ru-chip.err{background:#ffe0e0;color:#a12020;border-color:#e07070}
.ru-lib{display:flex;align-items:center;gap:5px;padding:5px 8px;margin:5px 0;background:#fff4d8;border:2px solid #d9b26a;border-radius:10px;flex-wrap:wrap}
.ru-lib b{flex:1 1 95px;font-size:13px}
.ru-foot{display:flex;gap:8px;padding:7px 14px;background:#f3d9a4;border-top:4px solid #8a5426;align-items:center;flex-wrap:wrap}
.ru-foot .st{flex:1;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.ru-ta{width:100%;height:76px;font:11.5px monospace;border:2px solid #b5864c;border-radius:8px;padding:5px;background:#fffdf7}
.ru-help{font-size:11.5px;color:#7a5328;line-height:1.65;margin:0;padding-left:16px}
@media(max-width:900px){.ru-body{flex-direction:column;overflow:auto}.ru-stage{flex:none;height:440px}.ru-side{flex:none;width:100%}}
`;

export function createBuilder(app) {
  let def = null, editId = null, hist = [], fut = [];
  let tool = 'select'; // select | ring | closed | triangle | square | lbar | clasp | silver | paint | del
  let sideTab = 'props'; // props | gen | lib
  let brush = 'red', defR = 44;
  let snapOn = true, gridOn = false, showOrder = false;
  let selPiece = -1, selLink = -1;
  let hoverPt = null, linkStart = -1;
  let dragMode = null; // null | { kind:'move', id, ox, oy, moved } | { kind:'rot', id } | { kind:'link', from }
  let valRes = null, valTimer = 0;
  let genCfg = { count: 16, closed: 2, tri: 1, sq: 1, lbars: 1, silverRate: 0.25 };

  const stEl = document.createElement('style'); stEl.textContent = CSS; document.head.append(stEl);
  const modal = h('div', { id: 'ru-modal' }); document.body.append(modal);
  let headEl, barEl, cbarEl, sideTabsEl, paneEl, footEl, canvas, ctx;

  const snapState = () => JSON.stringify({ def, editId });
  function pushHist() { hist.push(snapState()); if (hist.length > 100) hist.shift(); fut.length = 0; }
  function mutate(fn) { pushHist(); fn(def); changed(); }
  function undo() { if (!hist.length) return; fut.push(snapState()); const o = JSON.parse(hist.pop()); def = o.def; editId = o.editId; selPiece = -1; selLink = -1; linkStart = -1; changed(); }
  function redo() { if (!fut.length) return; hist.push(snapState()); const o = JSON.parse(fut.pop()); def = o.def; editId = o.editId; selPiece = -1; selLink = -1; linkStart = -1; changed(); }

  function reindex() {
    def.pieces.forEach((p, i) => { p.id = i; });
    def.links = (def.links || []).filter(l => {
      if (l.type === 'clasp') return l.from >= 0 && l.to >= 0 && l.from < def.pieces.length && l.to < def.pieces.length && l.from !== l.to;
      if (l.type === 'silver') return l.a >= 0 && l.b >= 0 && l.a < def.pieces.length && l.b < def.pieces.length && l.a !== l.b;
      if (l.type === 'pin') return l.bar >= 0 && l.ring >= 0 && l.bar < def.pieces.length && l.ring < def.pieces.length;
      return false;
    });
    def.links.forEach((l, i) => {
      l.id = i;
      const ang = linkAnchorAngles(def.pieces, l);
      if (l.type === 'clasp' || l.type === 'silver') { l.angleOnA = ang.a; l.angleOnB = ang.b; }
      else if (l.type === 'pin') { l.angleOnRing = ang.b; }
    });
    if (selPiece >= def.pieces.length) selPiece = -1;
    if (selLink >= def.links.length) selLink = -1;
  }

  function changed() {
    reindex();
    valRes = null;
    renderChrome();
    drawPreview();
    clearTimeout(valTimer);
    valTimer = setTimeout(() => {
      valRes = validateCustom(app.S, def);
      renderFoot();
      if (showOrder) drawPreview();
    }, 180);
  }

  // ---- 几何与磁吸计算 ----
  function boardPt(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: BOARD.x + (e.clientX - r.left) / r.width * BOARD.w,
      y: BOARD.y + (e.clientY - r.top) / r.height * BOARD.h,
    };
  }
  // 磁吸相切位置：靠近已有圆环时，自动吸附到 rA + rB + 14px 的干净切点（每 15° 一档）
  function snapPos(pt, rSelf, ignoreId = -1) {
    let x = clamp(pt.x, BOARD.x + rSelf + 8, BOARD.x + BOARD.w - rSelf - 8);
    let y = clamp(pt.y, BOARD.y + rSelf + 8, BOARD.y + BOARD.h - rSelf - 8);
    let guide = null;
    if (snapOn) {
      let best = null, bestErr = 26;
      for (const q of def.pieces) {
        if (q.id === ignoreId || q.kind === 'lbar') continue;
        const targetD = (q.r || 44) + rSelf + 14;
        const d = Math.hypot(x - q.x, y - q.y);
        const err = Math.abs(d - targetD);
        if (err < bestErr) {
          bestErr = err;
          // 角度按 15° 吸附，排布整洁漂亮
          const rawA = Math.atan2(y - q.y, x - q.x);
          const snapA = Math.round(rawA / (15 * DEG)) * (15 * DEG);
          best = {
            x: clamp(q.x + Math.cos(snapA) * targetD, BOARD.x + rSelf + 8, BOARD.x + BOARD.w - rSelf - 8),
            y: clamp(q.y + Math.sin(snapA) * targetD, BOARD.y + rSelf + 8, BOARD.y + BOARD.h - rSelf - 8),
            ref: q,
          };
        }
      }
      if (best) { x = best.x; y = best.y; guide = best.ref; }
      else if (gridOn) {
        const gs = 32;
        x = Math.round((x - BOARD.x) / gs) * gs + BOARD.x;
        y = Math.round((y - BOARD.y) / gs) * gs + BOARD.y;
      }
    }
    return { x: Math.round(x), y: Math.round(y), guide };
  }

  // L 型管道智能吸附到最近 C 环的左/右/下/上四侧
  function previewLbarAt(pt) {
    let bestR = null, bestD = 150;
    for (const q of def.pieces) {
      if (q.kind !== 'ring') continue;
      const d = Math.hypot(pt.x - q.x, pt.y - q.y);
      if (d < bestD) { bestD = d; bestR = q; }
    }
    if (!bestR) return null;
    const dx = pt.x - bestR.x, dy = pt.y - bestR.y;
    const r = bestR.r || 44, shaftLen = Math.round(r * 2.65), hookLen = Math.round(r * 1.35);
    let x, y, angle, hookDir, dir, angleOnRing;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx <= 0) { // 左侧水平抽
        x = Math.max(BOARD.x + 18, Math.round(bestR.x - r * 2.35)); y = bestR.y;
        angle = 0; hookDir = 1; dir = 'left'; angleOnRing = Math.PI;
      } else { // 右侧水平抽
        x = Math.min(BOARD.x + BOARD.w - 18, Math.round(bestR.x + r * 2.35)); y = bestR.y;
        angle = Math.PI; hookDir = -1; dir = 'right'; angleOnRing = 0;
      }
    } else {
      if (dy >= 0) { // 下侧垂直抽
        x = bestR.x; y = Math.min(BOARD.y + BOARD.h - 18, Math.round(bestR.y + r * 2.35));
        angle = -Math.PI / 2; hookDir = -1; dir = 'down'; angleOnRing = Math.PI / 2;
      } else { // 上侧垂直抽
        x = bestR.x; y = Math.max(BOARD.y + 18, Math.round(bestR.y - r * 2.35));
        angle = Math.PI / 2; hookDir = 1; dir = 'up'; angleOnRing = -Math.PI / 2;
      }
    }
    return { kind: 'lbar', x, y, r: 14, color: 'purple', angle, gap: 0, shaftLen, hookLen, hookDir, targetId: bestR.id, dir, angleOnRing };
  }

  function linkCenter(l) {
    if (l.type === 'clasp') {
      const A = def.pieces[l.from], B = def.pieces[l.to]; if (!A || !B) return null;
      const d = Math.hypot(B.x - A.x, B.y - A.y), distFromA = A.r + (d - A.r - B.r) * 0.48;
      const ang = Math.atan2(B.y - A.y, B.x - A.x);
      return { x: A.x + Math.cos(ang) * distFromA, y: A.y + Math.sin(ang) * distFromA, ang, span: Math.max(10, d - A.r - B.r + 10) };
    }
    if (l.type === 'silver') {
      const A = def.pieces[l.a], B = def.pieces[l.b]; if (!A || !B) return null;
      const d = Math.hypot(B.x - A.x, B.y - A.y), ang = Math.atan2(B.y - A.y, B.x - A.x);
      return { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, ang, span: Math.max(12, d - A.r - B.r + 12) };
    }
    if (l.type === 'pin') {
      const B = def.pieces[l.bar]; if (!B) return null;
      return { x: B.x + Math.cos(B.angle) * (B.shaftLen * 0.34), y: B.y + Math.sin(B.angle) * (B.shaftLen * 0.34), ang: B.angle, span: 20 };
    }
    return null;
  }

  function rotHandlePos(p) {
    if (!p || p.kind === 'lbar' || p.kind === 'closed') return null;
    const rad = (p.r || 44) + 18;
    return { x: p.x + Math.cos(p.angle || 0) * rad, y: p.y + Math.sin(p.angle || 0) * rad };
  }

  function pickLink(pt) {
    for (let i = def.links.length - 1; i >= 0; i--) {
      const c = linkCenter(def.links[i]);
      if (c && Math.hypot(pt.x - c.x, pt.y - c.y) <= 18) return i;
    }
    return -1;
  }
  function pickPiece(pt) {
    for (let i = def.pieces.length - 1; i >= 0; i--) {
      const p = def.pieces[i];
      if (p.kind === 'lbar') {
        const dx = pt.x - p.x, dy = pt.y - p.y, c = Math.cos(-p.angle), s = Math.sin(-p.angle);
        const lx = dx * c - dy * s, ly = dx * s + dy * c;
        if ((lx >= -18 && lx <= p.shaftLen + 10 && Math.abs(ly) <= 22) || (Math.abs(lx) <= 22 && ly * p.hookDir >= -14 && ly * p.hookDir <= p.hookLen + 14)) return i;
      } else if (Math.hypot(pt.x - p.x, pt.y - p.y) <= (p.r || 44) + 10) return i;
    }
    return -1;
  }

  function removePiece(idx) {
    mutate(d => {
      d.pieces.splice(idx, 1);
      d.links = d.links.filter(l => {
        if (l.type === 'clasp') return l.from !== idx && l.to !== idx;
        if (l.type === 'silver') return l.a !== idx && l.b !== idx;
        if (l.type === 'pin') return l.bar !== idx && l.ring !== idx;
        return false;
      }).map(l => {
        const x = { ...l };
        if (x.type === 'clasp') { if (x.from > idx) x.from--; if (x.to > idx) x.to--; }
        if (x.type === 'silver') { if (x.a > idx) x.a--; if (x.b > idx) x.b--; }
        if (x.type === 'pin') { if (x.bar > idx) x.bar--; if (x.ring > idx) x.ring--; }
        return x;
      });
    });
    if (selPiece === idx) selPiece = -1;
    else if (selPiece > idx) selPiece--;
    selLink = -1;
  }
  function removeLink(idx) {
    mutate(d => { d.links.splice(idx, 1); });
    if (selLink === idx) selLink = -1;
  }

  function addLinkBetween(a, b, kind) {
    if (a < 0 || b < 0 || a === b) return;
    // 防重复边
    const dup = def.links.findIndex(l =>
      (l.type === 'clasp' && ((l.from === a && l.to === b) || (l.from === b && l.to === a))) ||
      (l.type === 'silver' && ((l.a === a && l.b === b) || (l.a === b && l.b === a)))
    );
    mutate(d => {
      if (dup >= 0) d.links.splice(dup, 1);
      if (kind === 'clasp') d.links.push({ id: d.links.length, type: 'clasp', from: a, to: b });
      else d.links.push({ id: d.links.length, type: 'silver', a, b });
    });
    selLink = def.links.length - 1; selPiece = -1;
  }

  // ---- 画布渲染（2x 超清 + 离屏缓存菱格网格底图 + rAF 合并防高频重绘） ----
  let bBgCanvas = null, bBgKey = '', drawRaf = 0;
  function drawPreview() {
    if (drawRaf) return;
    drawRaf = requestAnimationFrame(() => { drawRaf = 0; drawPreviewNow(); });
  }
  function drawPreviewNow() {
    if (!ctx || !def) return;
    const CW = canvas.width, CH = canvas.height;
    const bgKey = `${CW}|${CH}|${app.S.boardBg1}|${app.S.boardBg2}|${gridOn}`;
    if (bgKey !== bBgKey) {
      bBgKey = bgKey;
      if (!bBgCanvas) bBgCanvas = document.createElement('canvas');
      bBgCanvas.width = CW; bBgCanvas.height = CH;
      const bg = bBgCanvas.getContext('2d');
      bg.save(); bg.scale(CW / BOARD.w, CH / BOARD.h); bg.translate(-BOARD.x, -BOARD.y);
      bg.fillStyle = app.S.boardBg1 || '#f5e7c2'; bg.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
      bg.fillStyle = app.S.boardBg2 || '#efe0b7';
      const dw = 68, dh = 90;
      for (let r = -1; r < BOARD.h / dh + 2; r++) {
        for (let c = -1; c < BOARD.w / dw + 2; c++) {
          const cx = BOARD.x + (c + (r % 2) * 0.5) * dw, cy = BOARD.y + r * dh;
          bg.beginPath(); bg.moveTo(cx, cy - dh * 0.49); bg.lineTo(cx + dw * 0.49, cy); bg.lineTo(cx, cy + dh * 0.49); bg.lineTo(cx - dw * 0.49, cy); bg.closePath(); bg.fill();
        }
      }
      if (gridOn) {
        bg.strokeStyle = 'rgba(138,84,38,0.14)'; bg.lineWidth = 1;
        bg.beginPath();
        for (let x = BOARD.x + 32; x < BOARD.x + BOARD.w; x += 32) { bg.moveTo(x, BOARD.y); bg.lineTo(x, BOARD.y + BOARD.h); }
        for (let y = BOARD.y + 32; y < BOARD.y + BOARD.h; y += 32) { bg.moveTo(BOARD.x, y); bg.lineTo(BOARD.x + BOARD.w, y); }
        bg.stroke();
      }
      bg.restore();
    }
    ctx.drawImage(bBgCanvas, 0, 0);
    const sx = CW / BOARD.w, sy = CH / BOARD.h;
    ctx.save(); ctx.scale(sx, sy); ctx.translate(-BOARD.x, -BOARD.y);

    // 零件
    for (const p of def.pieces) {
      let A;
      if (p.kind === 'ring') A = ART.ringAsset(p.color, p.r, p.gap || (app.S.gapDeg || 68) * DEG, app.S);
      else if (p.kind === 'closed') A = ART.closedRingAsset(p.color, p.r, app.S);
      else if (p.kind === 'triangle') A = ART.triangleAsset(p.color, p.r, app.S);
      else if (p.kind === 'square') A = ART.squareAsset(p.color, p.r, app.S);
      else if (p.kind === 'lbar') A = ART.lbarAsset(p.color, p.shaftLen || 110, p.hookLen || 56, p.hookDir || 1, app.S);
      if (!A) continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle || 0);
      ctx.drawImage(A.canvas, -A.ox, -A.oy, A.w, A.h);
      ctx.restore();
    }

    // 套扣
    for (const l of def.links) {
      const c = linkCenter(l); if (!c) continue;
      let C;
      if (l.type === 'clasp') C = ART.claspAsset(def.pieces[l.from].color, c.span, app.S);
      else if (l.type === 'silver') C = ART.silverClaspAsset(c.span, app.S);
      else if (l.type === 'pin') C = ART.barCollarAsset(app.S);
      if (C) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang);
        ctx.drawImage(C.canvas, -C.w / 2, -C.h / 2, C.w, C.h);
        ctx.restore();
      }
      // 选中的扣高亮 + 方向箭头
      if (l.id === selLink) {
        ctx.save();
        ctx.strokeStyle = '#ff6a00'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(c.x, c.y, 19, 0, Math.PI * 2); ctx.stroke();
        if (l.type === 'clasp') {
          const A = def.pieces[l.from], B = def.pieces[l.to];
          drawArrow(ctx, A.x, A.y, B.x, B.y, '#ff5500');
        }
        ctx.restore();
      }
    }

    // 选中零件高亮 + 金色直接拖拽旋转手柄
    if (selPiece >= 0 && def.pieces[selPiece]) {
      const p = def.pieces[selPiece];
      ctx.save();
      ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.r || 44) + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const rh = rotHandlePos(p);
      if (rh) {
        ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.angle) * (p.r - 4), p.y + Math.sin(p.angle) * (p.r - 4)); ctx.lineTo(rh.x, rh.y); ctx.stroke();
        ctx.fillStyle = '#ffd426'; ctx.strokeStyle = '#6b3604'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rh.x, rh.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6b3604'; ctx.font = `800 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↻', rh.x, rh.y + 0.5);
      }
      ctx.restore();
    }

    // 悬停放置幽灵预览 & 磁吸引导线
    if (hoverPt && !dragMode) {
      if (['ring', 'closed', 'triangle', 'square'].includes(tool)) {
        const sp = snapPos(hoverPt, defR);
        if (sp.guide) {
          ctx.save(); ctx.strokeStyle = 'rgba(255,140,0,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(sp.guide.x, sp.guide.y); ctx.lineTo(sp.x, sp.y); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(sp.x, sp.y);
        const A = tool === 'ring' ? ART.ringAsset(brush, defR, (app.S.gapDeg || 68) * DEG, app.S)
          : tool === 'closed' ? ART.closedRingAsset(brush, defR, app.S)
          : tool === 'triangle' ? ART.triangleAsset(brush, defR, app.S)
          : ART.squareAsset(brush, defR, app.S);
        ctx.drawImage(A.canvas, -A.ox, -A.oy, A.w, A.h);
        ctx.restore();
      } else if (tool === 'lbar') {
        const lb = previewLbarAt(hoverPt);
        if (lb) {
          ctx.save(); ctx.globalAlpha = 0.65; ctx.translate(lb.x, lb.y); ctx.rotate(lb.angle);
          const A = ART.lbarAsset('purple', lb.shaftLen, lb.hookLen, lb.hookDir, app.S);
          ctx.drawImage(A.canvas, -A.ox, -A.oy, A.w, A.h);
          ctx.restore();
        }
      }
    }

    // 正在连扣时的动态橡皮筋箭头
    const fromId = (dragMode && dragMode.kind === 'link') ? dragMode.from : linkStart;
    if (fromId >= 0 && def.pieces[fromId] && hoverPt && (tool === 'clasp' || tool === 'silver')) {
      const A = def.pieces[fromId];
      ctx.save();
      drawArrow(ctx, A.x, A.y, hoverPt.x, hoverPt.y, tool === 'clasp' ? PALETTE[A.color].main : '#6b7b8c');
      ctx.restore();
    }

    // 显示解序编号徽章（直观查看每一环的解法先后顺序）
    if (showOrder && valRes && valRes.solution) {
      const stepOf = new Map();
      valRes.solution.forEach((act, idx) => { if (!stepOf.has(act.id)) stepOf.set(act.id, idx + 1); });
      for (const [id, step] of stepOf) {
        const p = def.pieces[id]; if (!p) continue;
        ctx.save();
        ctx.fillStyle = '#1f751b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(step), p.x, p.y + 1);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawArrow(g, x0, y0, x1, y1, col) {
    const a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 8) return;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.beginPath(); g.moveTo(x1, y1);
    g.lineTo(x1 - Math.cos(a - 0.45) * 16, y1 - Math.sin(a - 0.45) * 16);
    g.lineTo(x1 - Math.cos(a + 0.45) * 16, y1 - Math.sin(a + 0.45) * 16);
    g.closePath(); g.fill();
  }

  // ---- 画布交互 ----
  function onPointerDown(e) {
    if (e.button === 2) return; // 右键由 contextmenu 负责快删
    const pt = boardPt(e); hoverPt = pt;

    // 1. 删除工具：优先删点中的扣，其次删点中的零件
    if (tool === 'del') {
      const hl = pickLink(pt); if (hl >= 0) { removeLink(hl); return; }
      const hp = pickPiece(pt); if (hp >= 0) { removePiece(hp); return; }
      return;
    }

    // 2. 刷色工具
    if (tool === 'paint') {
      const hp = pickPiece(pt);
      if (hp >= 0) mutate(d => { d.pieces[hp].color = brush; });
      return;
    }

    // 3. 放置圆形/多边形零件（带磁吸相切对齐！）
    if (['ring', 'closed', 'triangle', 'square'].includes(tool)) {
      const sp = snapPos(pt, defR);
      mutate(d => {
        const id = d.pieces.length;
        d.pieces.push({ id, kind: tool, x: sp.x, y: sp.y, r: defR, color: brush, angle: 0, gap: (app.S.gapDeg || 68) * DEG });
        selPiece = id; selLink = -1;
      });
      return;
    }

    // 4. 一键吸附放置 L 型管道（自动对齐目标环缺口 + 生成 pin 扣！）
    if (tool === 'lbar') {
      const lb = previewLbarAt(pt);
      if (!lb) { app.toast('请把鼠标移到某个开口圆环旁边再点击放置 L 型管道'); return; }
      mutate(d => {
        const barId = d.pieces.length;
        const { angleOnRing, ...barData } = lb;
        d.pieces.push({ id: barId, ...barData });
        d.pieces[lb.targetId].angle = normAng(angleOnRing);
        d.links.push({ id: d.links.length, type: 'pin', bar: barId, ring: lb.targetId, angleOnRing });
        selPiece = barId; selLink = -1;
      });
      return;
    }

    // 5. 连扣模式（支持「按住从 A 拖到 B」或「先点 A 再点 B」双方式！）
    if (tool === 'clasp' || tool === 'silver') {
      const hp = pickPiece(pt);
      if (hp < 0) { linkStart = -1; drawPreview(); return; }
      if (linkStart >= 0 && linkStart !== hp) {
        addLinkBetween(linkStart, hp, tool);
        linkStart = -1;
        return;
      }
      linkStart = hp;
      dragMode = { kind: 'link', from: hp };
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
      drawPreview();
      return;
    }

    // 6. 选择/移动/直接拖拽金色手柄旋转
    if (selPiece >= 0 && def.pieces[selPiece]) {
      const rh = rotHandlePos(def.pieces[selPiece]);
      if (rh && Math.hypot(pt.x - rh.x, pt.y - rh.y) <= 18) {
        pushHist();
        dragMode = { kind: 'rot', id: selPiece };
        try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
        return;
      }
    }
    const hitL = pickLink(pt);
    if (hitL >= 0) {
      selLink = hitL; selPiece = -1;
      renderChrome(); drawPreview();
      return;
    }
    const hitP = pickPiece(pt);
    selPiece = hitP; selLink = -1;
    if (hitP >= 0) {
      pushHist();
      dragMode = { kind: 'move', id: hitP, ox: def.pieces[hitP].x - pt.x, oy: def.pieces[hitP].y - pt.y, moved: false };
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { }
    }
    renderChrome(); drawPreview();
  }

  function onPointerMove(e) {
    const pt = boardPt(e); hoverPt = pt;
    if (!dragMode) { drawPreview(); return; }
    if (dragMode.kind === 'rot') {
      const p = def.pieces[dragMode.id];
      const rawA = Math.atan2(pt.y - p.y, pt.x - p.x);
      p.angle = snapOn ? normAng(Math.round(rawA / (15 * DEG)) * (15 * DEG)) : normAng(rawA);
      drawPreview();
      return;
    }
    if (dragMode.kind === 'move') {
      const p = def.pieces[dragMode.id];
      const target = { x: pt.x + dragMode.ox, y: pt.y + dragMode.oy };
      const sp = p.kind === 'lbar'
        ? { x: Math.round(clamp(target.x, BOARD.x + 18, BOARD.x + BOARD.w - 18)), y: Math.round(clamp(target.y, BOARD.y + 18, BOARD.y + BOARD.h - 18)) }
        : snapPos(target, p.r || 44, p.id);
      if (Math.hypot(sp.x - p.x, sp.y - p.y) > 1) dragMode.moved = true;
      p.x = sp.x; p.y = sp.y;
      reindex(); drawPreview();
      return;
    }
    if (dragMode.kind === 'link') { drawPreview(); }
  }

  function onPointerUp(e) {
    if (!dragMode) return;
    const dm = dragMode; dragMode = null;
    if (dm.kind === 'link') {
      const pt = boardPt(e), hp = pickPiece(pt);
      if (hp >= 0 && hp !== dm.from) { addLinkBetween(dm.from, hp, tool); linkStart = -1; }
      drawPreview();
      return;
    }
    if (dm.kind === 'rot' || (dm.kind === 'move' && dm.moved)) {
      changed();
    } else if (dm.kind === 'move' && !dm.moved) {
      hist.pop(); // 没拖动就不占撤销步
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const pt = boardPt(e);
    const hp = pickPiece(pt);
    const id = hp >= 0 ? hp : selPiece;
    if (id < 0 || !def.pieces[id]) return;
    const p = def.pieces[id];
    if (p.kind === 'lbar' || p.kind === 'closed') return;
    mutate(d => { d.pieces[id].angle = normAng((d.pieces[id].angle || 0) + (e.deltaY > 0 ? 15 : -15) * DEG); });
  }

  function onContextMenu(e) {
    e.preventDefault();
    const pt = boardPt(e);
    const hl = pickLink(pt); if (hl >= 0) { removeLink(hl); return; }
    const hp = pickPiece(pt); if (hp >= 0) { removePiece(hp); return; }
  }

  // ---- UI 渲染 ----
  const TOOLS = [
    ['select', '👆 选择/旋转', 'V'],
    ['ring',   '⭕ 开口环', '1'],
    ['closed', '⚪ 闭口环', '2'],
    ['triangle','🔺 三角', '3'],
    ['square', '🟦 方块', '4'],
    ['lbar',   '🪝 L管道', '5'],
    ['clasp',  '🔗 彩色扣', '6'],
    ['silver', '⛓ 银色双扣', '7'],
    ['paint',  '🎨 刷色', '8'],
    ['del',    '🗑 删除', '9'],
  ];

  function renderChrome() {
    if (!headEl || !def) return;
    // 顶栏
    headEl.replaceChildren(
      h('div', { class: 'ru-title' }, '🛠 解环关卡搭建器'),
      h('input', { class: 'ru-name', id: 'ru-name', value: def.name, maxlength: 24, placeholder: '输入关卡名', oninput: e => { def.name = e.target.value; } }),
      h('span', { class: 'ru-sp' }),
      h('button', { class: 'ru-btn sm', disabled: !hist.length, onclick: undo, title: 'Ctrl/Cmd+Z' }, '↶ 撤销'),
      h('button', { class: 'ru-btn sm', disabled: !fut.length, onclick: redo, title: 'Ctrl/Cmd+Shift+Z' }, '↷ 重做'),
      h('button', { class: 'ru-btn red sm', onclick: close }, '✕ 关闭'),
    );
    // 工具条
    barEl.replaceChildren(...TOOLS.map(([k, lb, key]) =>
      h('button', { class: 'ru-tool' + (tool === k ? ' on' : ''), onclick: () => { tool = k; linkStart = -1; renderChrome(); drawPreview(); } }, lb, h('kbd', null, key))
    ));
    // 画布下方快捷操作条
    cbarEl.replaceChildren(
      h('button', { class: 'ru-btn sm ' + (snapOn ? 'orange' : 'ghost'), onclick: () => { snapOn = !snapOn; renderChrome(); drawPreview(); } }, snapOn ? '🧲 磁吸:开' : '🧲 磁吸:关'),
      h('button', { class: 'ru-btn sm ' + (gridOn ? 'blue' : 'ghost'), onclick: () => { gridOn = !gridOn; renderChrome(); drawPreview(); } }, gridOn ? '📐 网格:开' : '📐 网格:关'),
      h('button', { class: 'ru-btn sm ' + (showOrder ? 'green' : 'ghost'), onclick: () => { showOrder = !showOrder; renderChrome(); drawPreview(); } }, showOrder ? '👁 解序:开' : '👁 显示解序'),
      h('span', { class: 'sep' }),
      h('button', { class: 'ru-btn sm blue', onclick: () => { mutate(d => { const r = autoWireCustom(d, { gapDeg: app.S.gapDeg || 68 }); d.pieces = r.pieces; d.links = r.links; }); app.toast('已为相邻零件智能连扣并保证可解！'); } }, '🔗 智能连扣(保可解)'),
      h('button', { class: 'ru-btn sm green', onclick: () => { mutate(d => { const r = fixDeadlocksCustom(d, app.S.gapDeg || 68); d.pieces = r.pieces; d.links = r.links; }); app.toast('已自动修复死锁方向与缺口！'); } }, '✨ 一键修死锁'),
    );
    // 右侧 Tab
    sideTabsEl.replaceChildren(...[['props', '⚙ 属性'], ['gen', '🎲 生成/模板'], ['lib', `📁 关卡库(${CUSTOM.list.length})`]].map(([k, t]) =>
      h('button', { class: 'ru-tab' + (sideTab === k ? ' on' : ''), onclick: () => { sideTab = k; renderChrome(); } }, t)
    ));
    renderSidePane();
    renderFoot();
  }

  function renderSidePane() {
    paneEl.replaceChildren();
    if (sideTab === 'props') {
      // 1. 颜色画笔 + 默认半径
      paneEl.append(
        h('div', { class: 'ru-card' },
          h('div', { class: 'ru-sub' }, '🎨 颜色画笔（选中零件时点击立即换色）'),
          h('div', { class: 'ru-row' }, ALL_COLORS.map(c => h('button', {
            class: 'ru-sw' + (brush === c ? ' sel' : ''), style: `background:${PALETTE[c].main}`, title: PALETTE[c].name,
            onclick: () => { brush = c; if (selPiece >= 0 && def.pieces[selPiece]) mutate(d => { d.pieces[selPiece].color = c; }); else renderChrome(); },
          }))),
          h('div', { class: 'ru-row' },
            h('label', null, `新零件半径 (${defR})`),
            h('input', { type: 'range', min: 32, max: 58, step: 1, value: defR, oninput: e => { defR = +e.target.value; renderChrome(); drawPreview(); } }),
          ),
        ),
      );

      // 2. 当前选中零件或套扣属性
      if (selPiece >= 0 && def.pieces[selPiece]) {
        const p = def.pieces[selPiece];
        const deg = Math.round((p.angle || 0) / DEG);
        paneEl.append(
          h('div', { class: 'ru-card' },
            h('div', { class: 'ru-sub' }, `已选中零件 #${p.id}`, h('button', { class: 'ru-btn red sm', onclick: () => removePiece(selPiece) }, '🗑 删除')),
            p.kind !== 'lbar' ? h('div', { class: 'ru-row' },
              h('label', null, '零件形态'),
              [['ring', '开口环'], ['closed', '闭口环'], ['triangle', '三角'], ['square', '方块']].map(([k, lb]) =>
                h('button', { class: 'ru-btn sm ' + (p.kind === k ? 'orange' : 'ghost'), onclick: () => mutate(d => { d.pieces[selPiece].kind = k; d.pieces[selPiece].gap = k === 'ring' ? (app.S.gapDeg || 68) * DEG : 0; }) }, lb)
              ),
            ) : null,
            p.kind !== 'lbar' && p.kind !== 'closed' ? [
              h('div', { class: 'ru-row' },
                h('label', null, `缺口/角度 (${deg}°)`),
                h('input', { type: 'range', min: -180, max: 180, step: 5, value: deg, oninput: e => { p.angle = normAng(+e.target.value * DEG); drawPreview(); }, onchange: () => changed() }),
              ),
              h('div', { class: 'ru-row' },
                [-90, -45, 45, 90].map(da => h('button', { class: 'ru-btn sm ghost', onclick: () => mutate(d => { d.pieces[selPiece].angle = normAng((d.pieces[selPiece].angle || 0) + da * DEG); }) }, (da > 0 ? '+' : '') + da + '°')),
              ),
            ] : null,
            p.kind !== 'lbar' ? h('div', { class: 'ru-row' },
              h('label', null, `半径 (${p.r})`),
              h('input', { type: 'range', min: 30, max: 60, step: 1, value: p.r, oninput: e => { p.r = +e.target.value; reindex(); drawPreview(); }, onchange: () => changed() }),
            ) : null,
            h('div', { class: 'ru-row' },
              h('button', { class: 'ru-btn sm blue', onclick: () => mutate(d => { const c = clone(p); c.id = d.pieces.length; c.x = clamp(c.x + 28, BOARD.x + 50, BOARD.x + BOARD.w - 50); c.y = clamp(c.y + 28, BOARD.y + 50, BOARD.y + BOARD.h - 50); d.pieces.push(c); selPiece = c.id; }) }, '📋 复制一份'),
              h('button', { class: 'ru-btn sm ghost', onclick: () => mutate(d => { d.links = d.links.filter(l => !(l.from === selPiece || l.to === selPiece || l.a === selPiece || l.b === selPiece || l.bar === selPiece || l.ring === selPiece)); }) }, '✂ 断开此件所有扣'),
            ),
          ),
        );
      } else if (selLink >= 0 && def.links[selLink]) {
        const l = def.links[selLink];
        paneEl.append(
          h('div', { class: 'ru-card' },
            h('div', { class: 'ru-sub' }, `已选中套扣 #${l.id}（${l.type === 'clasp' ? '彩色单向扣' : l.type === 'silver' ? '银色双扣' : '管道插销'}）`),
            l.type === 'clasp' ? h('div', { class: 'ru-row' }, h('span', { style: 'font-size:12px;font-weight:700' }, `母环 #${l.from} ──锁住──▶ 目标环 #${l.to}`)) : null,
            l.type === 'clasp' ? h('div', { class: 'ru-row' },
              h('button', { class: 'ru-btn sm orange', onclick: () => mutate(d => { const lk = d.links[selLink]; const t = lk.from; lk.from = lk.to; lk.to = t; }) }, '⇄ 反转锁定方向'),
              h('button', { class: 'ru-btn sm blue', onclick: () => mutate(d => { const lk = d.links[selLink]; d.links[selLink] = { id: selLink, type: 'silver', a: lk.from, b: lk.to }; }) }, '⛓ 改为银色双扣'),
            ) : null,
            l.type === 'silver' ? h('div', { class: 'ru-row' },
              h('button', { class: 'ru-btn sm orange', onclick: () => mutate(d => { const lk = d.links[selLink]; d.links[selLink] = { id: selLink, type: 'clasp', from: lk.a, to: lk.b }; }) }, '🔗 改为彩色单向扣'),
            ) : null,
            h('div', { class: 'ru-row' }, h('button', { class: 'ru-btn sm red', onclick: () => removeLink(selLink) }, '🗑 删除此扣')),
          ),
        );
      } else {
        paneEl.append(
          h('div', { class: 'ru-card' },
            h('div', { class: 'ru-sub' }, '⚡ 快捷操作提示'),
            h('ul', { class: 'ru-help' },
              h('li', null, '选「开口环」后直接点画布，会自动磁吸到邻环相切位'),
              h('li', null, '摆好环后点画布下方「🔗 智能连扣」一键生成 100% 可解套扣'),
              h('li', null, '选中零件后直接拖金色 ↻ 手柄旋转缺口，或悬停滚轮微调'),
              h('li', null, '选「彩色扣/银色双扣」可按住从 A 拖到 B 连线，点扣可反转方向'),
              h('li', null, '在任意工具下右键点击零件或套扣即可快速删除'),
            ),
          ),
        );
      }
    } else if (sideTab === 'gen') {
      const sliderRow = (label, key, min, max, step = 1) => h('div', { class: 'ru-row' },
        h('label', null, `${label} (${genCfg[key]})`),
        h('input', { type: 'range', min, max, step, value: genCfg[key], oninput: e => { genCfg[key] = +e.target.value; renderSidePane(); } }),
      );
      paneEl.append(
        h('div', { class: 'ru-card' },
          h('div', { class: 'ru-sub' }, '🎲 参数化一键生成可解盘'),
          sliderRow('零件总数', 'count', 10, 52),
          sliderRow('闭口圆环', 'closed', 0, 6),
          sliderRow('三角形', 'tri', 0, 5),
          sliderRow('方块', 'sq', 0, 5),
          sliderRow('L型管道', 'lbars', 0, 6),
          sliderRow('银扣比例', 'silverRate', 0, 0.7, 0.05),
          h('div', { class: 'ru-row' },
            h('button', { class: 'ru-btn green', style: 'flex:1', onclick: () => {
              try {
                const c = genCfg.count, dense = c >= 32;
                const cols = c <= 12 ? 4 : c <= 28 ? 5 : c <= 48 ? 6 : 7;
                const rows = dense ? 10 : Math.min(8, Math.max(4, Math.ceil(c / cols) + 1));
                const r = c <= 14 ? 48 : c <= 26 ? 43 : c <= 42 ? 40 : 38;
                const lv = buildLevel({ id: 99, dense, cols, rows, ...genCfg, maxDeg: dense ? 5 : 4, r, time: 180 }, Math.floor(Math.random() * 1e6), { gapDeg: app.S.gapDeg || 68 });
                mutate(d => { d.pieces = lv.pieces; d.links = lv.links; selPiece = -1; selLink = -1; });
                app.toast(`已生成 ${lv.pieces.length} 零件可解盘！`);
              } catch (err) { app.toast('生成失败，请适当减少不可旋转形状数量'); }
            } }, '🎲 一键生成可解新盘'),
          ),
        ),
        h('div', { class: 'ru-card' },
          h('div', { class: 'ru-sub' }, '🧩 载入内置 11 关模板（1=视频原版，2~11=极难10关）'),
          h('div', { class: 'ru-row' },
            [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => h('button', { class: 'ru-btn sm', onclick: () => { def = templateFromLevel(app.S, n); editId = null; hist = []; fut = []; selPiece = -1; selLink = -1; changed(); app.toast(`已载入第 ${n} 关模板`); } }, n === 1 ? 'L1 视频44环' : `极难${String(n - 1).padStart(2, '0')}`)),
            h('button', { class: 'ru-btn sm red', onclick: () => mutate(d => { d.pieces = []; d.links = []; selPiece = -1; selLink = -1; }) }, '🧹 清空画板'),
          ),
        ),
      );
    } else if (sideTab === 'lib') {
      const ta = h('textarea', { class: 'ru-ta', placeholder: '粘贴关卡 JSON 后点导入' });
      paneEl.append(
        h('div', { class: 'ru-card' },
          h('div', { class: 'ru-sub' }, `🗂 已保存关卡（${CUSTOM.list.length}）`),
          !CUSTOM.list.length ? h('div', { style: 'font-size:12px;color:#8a6a40' }, '还没有保存的关卡，编辑好后点右下角「💾 保存」。')
            : CUSTOM.list.map((o, i) => h('div', { class: 'ru-lib' },
              h('b', null, (editId === o.id ? '✎ ' : '') + o.name),
              h('span', { style: 'font-size:11px;color:#7a4a1c' }, `${o.pieces.length}件`),
              h('button', { class: 'ru-btn sm blue', onclick: () => { def = clone(o); editId = o.id; hist = []; fut = []; selPiece = -1; selLink = -1; sideTab = 'props'; changed(); } }, '编辑'),
              h('button', { class: 'ru-btn sm green', onclick: () => { app.play(clone(o), 101 + i); close(); } }, '试玩'),
              h('button', { class: 'ru-btn sm red', onclick: () => { CUSTOM.list.splice(i, 1); saveCustomList(); app.onListChange(); renderChrome(); } }, '删'),
            )),
        ),
        h('div', { class: 'ru-card' },
          h('div', { class: 'ru-sub' }, '📤 JSON 导入 / 导出'),
          ta,
          h('div', { class: 'ru-row' },
            h('button', { class: 'ru-btn sm blue', onclick: () => { try { const o = JSON.parse(ta.value); if (!o.pieces) throw new Error('缺少 pieces'); def = o; editId = null; changed(); app.toast('导入成功'); } catch (err) { app.toast('导入失败：' + err.message); } } }, '导入 JSON'),
            h('button', { class: 'ru-btn sm ghost', onclick: () => { ta.value = JSON.stringify(def, null, 1); } }, '导出到框'),
            h('button', { class: 'ru-btn sm ghost', onclick: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(def, null, 1)], { type: 'application/json' })); a.download = (def.name || 'level') + '.json'; a.click(); } }, '下载 .json'),
          ),
        ),
      );
    }
  }

  function renderFoot() {
    if (!footEl || !def) return;
    const v = valRes;
    const chip = !v ? h('span', { class: 'ru-chip warn' }, '可解性校验中…')
      : v.solvable ? h('span', { class: 'ru-chip ok' }, `✓ 100% 可解（${v.steps} 步）`)
      : h('span', { class: 'ru-chip err' }, '✖ 存在死锁');
    footEl.replaceChildren(
      h('div', { class: 'st' },
        h('span', { class: 'ru-chip ok' }, `${def.pieces.length} 零件 · ${def.links.length} 套扣`),
        chip,
        v && !v.solvable ? h('button', { class: 'ru-btn sm orange', onclick: () => { mutate(d => { const r = fixDeadlocksCustom(d, app.S.gapDeg || 68); d.pieces = r.pieces; d.links = r.links; }); app.toast('已一键修复死锁！'); } }, '✨ 一键修复') : null,
      ),
      h('button', { class: 'ru-btn blue', onclick: save }, '💾 保存'),
      h('button', { class: 'ru-btn green', onclick: playNow }, '▶ 立即试玩'),
    );
  }

  function save() {
    def.name = (document.getElementById('ru-name') || { value: def.name }).value.trim() || '我的解环关';
    const o = clone(def);
    if (editId) {
      const idx = CUSTOM.list.findIndex(x => x.id === editId);
      if (idx >= 0) { o.id = editId; CUSTOM.list[idx] = o; } else { o.id = editId; CUSTOM.list.push(o); }
    } else {
      o.id = 'r' + Date.now().toString(36); editId = o.id; CUSTOM.list.push(o);
    }
    saveCustomList(); app.onListChange(); app.toast('已保存：' + o.name); renderChrome();
  }
  function playNow() {
    def.name = (document.getElementById('ru-name') || { value: def.name }).value.trim() || def.name;
    app.play(clone(def), 100); close();
  }

  function build() {
    headEl = h('div', { class: 'ru-head' });
    barEl = h('div', { class: 'ru-toolbar' });
    cbarEl = h('div', { class: 'ru-cbar' });
    sideTabsEl = h('div', { class: 'ru-tabs' });
    paneEl = h('div', { class: 'ru-pane' });
    footEl = h('div', { class: 'ru-foot' });
    canvas = h('canvas', { id: 'ru-canvas', width: 688, height: 928 });
    ctx = canvas.getContext('2d');
    canvas.onpointerdown = onPointerDown;
    canvas.onpointermove = onPointerMove;
    canvas.onpointerup = onPointerUp;
    canvas.onpointerleave = () => { hoverPt = null; if (!dragMode) drawPreview(); };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);

    const stageCol = h('div', { class: 'ru-stage' }, h('div', { class: 'ru-view' }, canvas), cbarEl);
    const sideCol = h('div', { class: 'ru-side' }, sideTabsEl, paneEl);
    modal.replaceChildren(h('div', { class: 'ru-win' }, headEl, barEl, h('div', { class: 'ru-body' }, stageCol, sideCol), footEl));
  }

  function open() {
    if (!headEl) build();
    if (!def) def = templateFromLevel(app.S, 3);
    modal.classList.add('open');
    changed();
  }
  function close() { modal.classList.remove('open'); }
  modal.addEventListener('pointerdown', e => { if (e.target === modal) close(); });

  // 键盘快捷键（V / 1~9 切换工具，Delete/Backspace 删除选中，Cmd/Ctrl+Z 撤销）
  document.addEventListener('keydown', e => {
    if (!modal.classList.contains('open')) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { close(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (selLink >= 0) removeLink(selLink);
      else if (selPiece >= 0) removePiece(selPiece);
      return;
    }
    const k = e.key.toUpperCase();
    const hit = TOOLS.find(t => t[2] === k);
    if (hit) { tool = hit[0]; linkStart = -1; renderChrome(); drawPreview(); }
  });

  return { open, close, isOpen: () => modal.classList.contains('open'), get def() { return def; } };
}
