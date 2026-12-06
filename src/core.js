// 解环大师（一环套一环）· 核心逻辑（纯 JS，无 DOM，1:1 对齐参考视频规则）
// 精确规则（逐帧核对参考视频）：
// 1. 开口圆环 (ring)：无有效向外彩色套扣、且无插销卡在缺口内时，可自由拖动/点击旋转。
// 2. 闭口圆环 (closed) / 三角 (triangle) / 方块 (square)：不可旋转；所有相连约束解除即沿脱扣方向滑出消失。
// 3. 彩色单向套扣 (clasp: from -> to)：焊在 from 上套住 to。当 to 离开、或 to 的缺口对准扣位时松脱；
//    若多个环同时把缺口对准同一个母环 from 的全部套扣，from 会立刻整体脱扣滑出（带走自身的彩色套扣）。
// 4. 银色铆钉双扣 (silver: a <-> b)：钉在棋盘上的独立双端铁扣，不阻挡 a/b 旋转；
//    a 缺口扫过即释放 a 端（silverFreeA），b 缺口扫过即释放 b 端（silverFreeB）；
//    若仅释放一端，铁扣留在另一端继续卡住剩余环，直到另一端也转开缺口才彻底消失（完全对齐视频结尾 02:21~02:24）。
// 5. L 型插销 (lbar)：由银箍导向并插入目标圆环缺口，锁死该环；当目标环缺口对准插销且无外部套扣时，点击沿弯柄方向抽出滑离屏幕。

export const mulberry = a => () => {
  a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

// 棋盘羊皮纸区域（720 × 1600 设计坐标系，与参考视频 f_001.jpg 像素级对齐）
export const BOARD = { x: 16, y: 358, w: 688, h: 928 };

// 参考视频高饱和糖果塑料色板（直接从 f_001.jpg 吸色校对）
export const PALETTE = {
  red:    { name: '红', main: '#e62e3d', light: '#ff7885', dark: '#a31420', rim: '#780b14' },
  orange: { name: '橙', main: '#f29b1d', light: '#ffd066', dark: '#b56308', rim: '#7d4004' },
  yellow: { name: '黄', main: '#e6e025', light: '#ffff88', dark: '#a69e0c', rim: '#6e6804' },
  green:  { name: '绿', main: '#38d13b', light: '#8aff8c', dark: '#178a1b', rim: '#0b5c0e' },
  teal:   { name: '碧', main: '#14c986', light: '#70f5c0', dark: '#098756', rim: '#045937' },
  cyan:   { name: '青', main: '#17d4eb', light: '#82f6ff', dark: '#0a8fa3', rim: '#055e6b' },
  blue:   { name: '蓝', main: '#1f87e8', light: '#75c0ff', dark: '#0e52a3', rim: '#08336b' },
  purple: { name: '紫', main: '#9b3ee8', light: '#d48cff', dark: '#5f19a1', rim: '#3d0c6e' },
};
export const COLOR_KEYS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple'];

export const DEG = Math.PI / 180;
export function normAng(a) {
  let x = (a + Math.PI) % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x - Math.PI;
}
export function angDiff(a, b) { return Math.abs(normAng(a - b)); }
export function shortDelta(from, to) { return normAng(to - from); }
// 真实物理脱扣容差：计入圆环管壁圆头与套扣自身宽度，只有缺口真正正对扣位（默认 68° 时约 ±20°）才算脱扣；
// 严格小于六角密排相邻套扣 60° 夹角的一半（30°），彻底杜绝把缺口转到两扣中间同时穿过两个扣的穿模 bug！
export function inGap(ang, gapAngle, gapWidth, tol = 0) {
  const halfClear = Math.min(gapWidth * 0.30, 0.35) + tol;
  return angDiff(ang, gapAngle) <= halfClear;
}

// ---------- 参考视频第 1 关 1:1 逐像素复刻（44 零件 · 45 套扣，含双 L 型插销、双三角、双方块、三闭口环、银色铁扣链） ----------
export function buildReferenceLevel1(gapDeg = 68) {
  const g = gapDeg * DEG;
  const R = 44;
  // [id, kind, x, y, color, deg, extra]
  const rawP = [
    [0,  'ring',     112, 496, 'purple', -90],
    [1,  'ring',     202, 438, 'red',    180],
    [2,  'ring',     306, 438, 'cyan',   0],
    [3,  'ring',     414, 438, 'purple', 180],
    [4,  'ring',     536, 444, 'green',  90],
    [5,  'ring',     622, 502, 'red',    0],
    [6,  'ring',     204, 540, 'orange', 0],
    [7,  'ring',     360, 526, 'yellow', 90],
    [8,  'triangle', 474, 506, 'blue',   0],
    [9,  'ring',     474, 598, 'blue',   180],
    [10, 'ring',     584, 598, 'teal',   0],
    [11, 'ring',     100, 646, 'purple', 180],
    [12, 'closed',   204, 646, 'green',  0],
    [13, 'ring',     306, 646, 'blue',   0],
    [14, 'ring',     430, 684, 'yellow', 180],
    [15, 'triangle', 582, 686, 'red',    180],
    [16, 'closed',   100, 746, 'yellow', 0],
    [17, 'ring',     204, 746, 'cyan',   90],
    [18, 'closed',   306, 746, 'purple', 0],
    [19, 'ring',     514, 742, 'blue',   90],
    [20, 'ring',     646, 742, 'green',  0],
    [21, 'ring',     226, 846, 'green',  -60],
    [22, 'ring',     328, 874, 'orange', -90],
    [23, 'ring',     442, 816, 'purple', -120],
    [24, 'ring',     540, 840, 'orange', -140],
    [25, 'square',   630, 862, 'blue',   18],
    [26, 'ring',     148, 912, 'orange', 180],
    [27, 'ring',     426, 916, 'purple', 180],
    [28, 'ring',     594, 954, 'orange', 0],
    [29, 'ring',     296, 976, 'purple', 15],
    [30, 'square',   396, 1004,'blue',   18],
    [31, 'ring',     94,  1024,'teal',   -155],
    [32, 'ring',     198, 1012,'blue',   -60],
    [33, 'ring',     482, 1034,'cyan',   -170],
    [34, 'ring',     584, 1054,'blue',   70],
    [35, 'ring',     156, 1110,'yellow', 90],
    [36, 'ring',     262, 1094,'red',    0],
    [37, 'ring',     374, 1118,'yellow', -90],
    [38, 'closed',   474, 1134,'red',    0],
    [39, 'ring',     574, 1152,'purple', 90],
    [40, 'ring',     222, 1192,'orange', -140],
    [41, 'ring',     402, 1218,'green',  90],
    [42, 'lbar',     42,  904, 'purple', 0,   { shaftLen: 120, hookLen: 60, hookDir: 1,  targetId: 26, dir: 'left' }],
    [43, 'lbar',     146, 1244,'purple', -90, { shaftLen: 130, hookLen: 64, hookDir: -1, targetId: 35, dir: 'down' }],
  ];
  const pieces = rawP.map(([id, kind, x, y, color, deg, extra]) => ({
    id, kind, x, y, r: kind === 'lbar' ? 14 : R, color,
    angle: normAng(deg * DEG), gap: kind === 'ring' ? g : 0,
    ...(extra || {}),
  }));

  // 逐扣核对 f_001.jpg：['clasp', from, to] | ['silver', a, b] | ['pin', bar, ring]
  const rawL = [
    ['clasp', 6, 0], ['clasp', 6, 1], ['silver', 1, 2], ['clasp', 7, 2], ['clasp', 7, 3],
    ['clasp', 8, 3], ['clasp', 8, 4], ['clasp', 5, 4], ['clasp', 8, 9], ['clasp', 5, 10],
    ['clasp', 12, 6], ['clasp', 12, 11], ['clasp', 12, 13],
    ['clasp', 16, 11], ['clasp', 16, 17], ['clasp', 18, 17], ['clasp', 18, 13],
    ['clasp', 14, 9], ['clasp', 15, 10], ['clasp', 14, 19], ['clasp', 15, 19], ['clasp', 15, 20],
    ['clasp', 23, 19], ['clasp', 23, 24], ['clasp', 23, 27],
    ['clasp', 25, 24], ['clasp', 25, 28],
    ['clasp', 26, 21], ['clasp', 29, 22],
    ['clasp', 30, 27], ['clasp', 30, 33],
    ['clasp', 34, 28], ['clasp', 34, 33],
    ['clasp', 38, 33], ['clasp', 38, 37], ['clasp', 38, 39], ['clasp', 41, 37],
    ['silver', 26, 32], ['silver', 29, 32], ['clasp', 31, 35], ['silver', 32, 35],
    ['clasp', 36, 35], ['clasp', 36, 40],
    ['pin', 42, 26], ['pin', 43, 35],
  ];

  const links = rawL.map((row, id) => {
    if (row[0] === 'clasp') {
      const l = { id, type: 'clasp', from: row[1], to: row[2] };
      const ang = linkAnchorAngles(pieces, l);
      return { ...l, angleOnA: ang.a, angleOnB: ang.b };
    }
    if (row[0] === 'silver') {
      const l = { id, type: 'silver', a: row[1], b: row[2] };
      const ang = linkAnchorAngles(pieces, l);
      return { ...l, angleOnA: ang.a, angleOnB: ang.b };
    }
    const l = { id, type: 'pin', bar: row[1], ring: row[2] };
    const ang = linkAnchorAngles(pieces, l);
    return { ...l, angleOnRing: ang.b };
  });

  const lv = indexLevel({ def: LEVELS[0], seed: 1, attempt: 0, pieces, links });
  lv.solution = solve(lv, 25000);
  return lv;
}

// 11 个内置关卡：第 1 关 = 参考视频 1:1 复刻；第 2~11 关 = 10 关极难满屏壁到壁高密度关卡（48~64 零件、4~8 根四向 L 管道、四角全满无留白）
export const LEVELS = [
  { id: 1,  name: '视频 1:1 复刻',       ref1: true, time: 143, hint: '' },
  { id: 2,  name: '极难01 · 铁壁密阵',   dense: true, r: 45, closed: 3, tri: 2, sq: 2, lbars: 4, lockedBars: 1, silverRate: 0.24, maxDeg: 4, flow: 'inward',     fixedSeed: 1011, time: 165, hint: '' },
  { id: 3,  name: '极难02 · 蛇形长链',   dense: true, r: 44, closed: 3, tri: 3, sq: 2, lbars: 5, lockedBars: 2, silverRate: 0.24, maxDeg: 4, flow: 'snake',      fixedSeed: 2027, time: 175, hint: '' },
  { id: 4,  name: '极难03 · 银扣矩阵',   dense: true, r: 44, closed: 3, tri: 2, sq: 3, lbars: 5, lockedBars: 2, silverRate: 0.65, maxDeg: 4, flow: 'diagonal',   fixedSeed: 3037, time: 180, hint: '' },
  { id: 5,  name: '极难04 · 多边形要塞', dense: true, r: 43, closed: 4, tri: 4, sq: 4, lbars: 6, lockedBars: 2, silverRate: 0.24, maxDeg: 4, flow: 'inward',     fixedSeed: 4049, time: 185, hint: '' },
  { id: 6,  name: '极难05 · 四面管道牢', dense: true, r: 43, closed: 3, tri: 3, sq: 3, lbars: 8, lockedBars: 3, silverRate: 0.28, maxDeg: 4, flow: 'cage',       fixedSeed: 5059, time: 195, hint: '' },
  { id: 7,  name: '极难06 · 螺旋迷宫',   dense: true, r: 42, closed: 4, tri: 3, sq: 3, lbars: 6, lockedBars: 3, silverRate: 0.30, maxDeg: 4, flow: 'spiral',     fixedSeed: 6067, time: 200, hint: '' },
  { id: 8,  name: '极难07 · 双核绞索',   dense: true, r: 42, closed: 4, tri: 4, sq: 4, lbars: 6, lockedBars: 3, silverRate: 0.32, maxDeg: 5, flow: 'twinCore',   fixedSeed: 7079, time: 205, hint: '' },
  { id: 9,  name: '极难08 · 对角绝境',   dense: true, r: 41, closed: 4, tri: 4, sq: 4, lbars: 7, lockedBars: 3, silverRate: 0.34, maxDeg: 5, flow: 'diagonal',   fixedSeed: 8089, time: 215, hint: '' },
  { id: 10, name: '极难09 · 沙漏咽喉',   dense: true, r: 41, closed: 5, tri: 4, sq: 4, lbars: 7, lockedBars: 4, silverRate: 0.36, maxDeg: 5, flow: 'bottleneck', fixedSeed: 9091, time: 225, hint: '' },
  { id: 11, name: '极难10 · 终极深渊',   dense: true, r: 40, closed: 5, tri: 5, sq: 4, lbars: 8, lockedBars: 4, silverRate: 0.38, maxDeg: 5, flow: 'spiral',     fixedSeed: 10103, time: 240, hint: '' },
];

export const CUSTOM = { list: [], draft: null };
export const CUSTOM_DRAFT_N = 100;
export const isCustomN = n => n >= CUSTOM_DRAFT_N;
export function customDefFor(n) {
  return n === CUSTOM_DRAFT_N ? CUSTOM.draft : (CUSTOM.list[n - CUSTOM_DRAFT_N - 1] || null);
}

// ---------- 几何与约束判定 ----------
export function linkAnchorAngles(pieces, link) {
  if (link.type === 'clasp') {
    const A = pieces[link.from], B = pieces[link.to];
    return { a: Math.atan2(B.y - A.y, B.x - A.x), b: Math.atan2(A.y - B.y, A.x - B.x) };
  }
  if (link.type === 'silver') {
    const A = pieces[link.a], B = pieces[link.b];
    return { a: Math.atan2(B.y - A.y, B.x - A.x), b: Math.atan2(A.y - B.y, A.x - B.x) };
  }
  if (link.type === 'pin') {
    const B = pieces[link.bar], R = pieces[link.ring];
    return { a: B.angle, b: Math.atan2(B.y - R.y, B.x - R.x) };
  }
  return { a: 0, b: 0 };
}

// ---------- 邻接索引与静态几何预计算（将 O(N×L) 全盘扫描降为 O(deg)，同时消除 60fps 渲染里的每帧 Math.hypot） ----------
export function indexLevel(lv) {
  const n = lv.pieces.length;
  const adjLinks = Array.from({ length: n }, () => []);
  const outClasps = Array.from({ length: n }, () => []);
  const inLinks = Array.from({ length: n }, () => []);
  const pinOfRing = new Array(n).fill(null);
  const pinOfBar = new Array(n).fill(null);
  const silvers = [];
  const pins = [];
  const bars = [];
  for (const p of lv.pieces) if (p.kind === 'lbar') bars.push(p);

  for (const lk of lv.links) {
    if (lk.type === 'clasp') {
      const A = lv.pieces[lk.from], B = lv.pieces[lk.to];
      adjLinks[lk.from].push(lk);
      adjLinks[lk.to].push(lk);
      outClasps[lk.from].push(lk);
      inLinks[lk.to].push(lk);
      const d = Math.hypot(B.x - A.x, B.y - A.y);
      lk.dist = d;
      lk.span = Math.max(10, d - A.r - B.r + 10);
      lk.distFromA = A.r + (d - A.r - B.r) * 0.48;
    } else if (lk.type === 'silver') {
      const A = lv.pieces[lk.a], B = lv.pieces[lk.b];
      adjLinks[lk.a].push(lk);
      adjLinks[lk.b].push(lk);
      inLinks[lk.a].push(lk);
      inLinks[lk.b].push(lk);
      silvers.push(lk);
      const d = Math.hypot(B.x - A.x, B.y - A.y);
      lk.dist = d;
      lk.span = Math.max(12, d - A.r - B.r + 12);
      lk.midX = (A.x + B.x) * 0.5;
      lk.midY = (A.y + B.y) * 0.5;
      lk.holdAx = A.x + Math.cos(lk.angleOnA) * (A.r + 4);
      lk.holdAy = A.y + Math.sin(lk.angleOnA) * (A.r + 4);
      lk.holdBx = B.x + Math.cos(lk.angleOnB) * (B.r + 4);
      lk.holdBy = B.y + Math.sin(lk.angleOnB) * (B.r + 4);
    } else if (lk.type === 'pin') {
      const B = lv.pieces[lk.bar];
      adjLinks[lk.bar].push(lk);
      adjLinks[lk.ring].push(lk);
      inLinks[lk.ring].push(lk);
      pinOfRing[lk.ring] = lk;
      pinOfBar[lk.bar] = lk;
      pins.push(lk);
      lk.collarX = B.x + Math.cos(B.angle) * (B.shaftLen * 0.34);
      lk.collarY = B.y + Math.sin(B.angle) * (B.shaftLen * 0.34);
    }
  }
  lv.adjLinks = adjLinks;
  lv.outClasps = outClasps;
  lv.inLinks = inLinks;
  lv.pinOfRing = pinOfRing;
  lv.pinOfBar = pinOfBar;
  lv.silvers = silvers;
  lv.pins = pins;
  lv.bars = bars;
  return lv;
}
function ensureIndex(lv) { return lv.adjLinks ? lv : indexLevel(lv); }

// 判断银色双扣是否还卡着指定一端（'a' 或 'b'）
export function isSilverHoldingEnd(lv, st, link, end) {
  if (link.type !== 'silver' || st.broken[link.id]) return false;
  const freed = end === 'a' ? st.silverFreeA[link.id] : st.silverFreeB[link.id];
  if (freed) return false;
  const pid = end === 'a' ? link.a : link.b;
  if (!st.present[pid]) return false;
  const P = lv.pieces[pid];
  const ang = end === 'a' ? link.angleOnA : link.angleOnB;
  if (P.kind === 'ring' && inGap(ang, st.angles[pid], P.gap)) return false;
  return true;
}

export function isLinkActive(lv, st, link) {
  if (st.broken[link.id]) return false;
  if (link.type === 'clasp') {
    if (st.claspDetached[link.id]) return false;
    if (!st.present[link.from] || !st.present[link.to]) return false;
    const B = lv.pieces[link.to];
    if (B.kind === 'ring' && inGap(link.angleOnB, st.angles[B.id], B.gap)) return false;
    return true;
  }
  if (link.type === 'silver') {
    return isSilverHoldingEnd(lv, st, link, 'a') || isSilverHoldingEnd(lv, st, link, 'b');
  }
  if (link.type === 'pin') {
    return !!(st.present[link.bar] && st.present[link.ring]);
  }
  return false;
}

export function hasOutgoingClasp(lv, st, id) {
  const outs = ensureIndex(lv).outClasps[id];
  for (let i = 0; i < outs.length; i++) {
    if (isLinkActive(lv, st, outs[i])) return true;
  }
  return false;
}

export function isPinnedInGap(lv, st, id) {
  const P = lv.pieces[id];
  if (!P || P.kind !== 'ring') return false;
  const lk = ensureIndex(lv).pinOfRing[id];
  if (!lk || st.broken[lk.id] || !st.present[lk.bar] || !st.present[lk.ring]) return false;
  return inGap(lk.angleOnRing, st.angles[id], P.gap, 0.05);
}

export function canRotate(lv, st, id) {
  const P = lv.pieces[id];
  if (!P || !st.present[id] || P.kind !== 'ring') return false;
  if (hasOutgoingClasp(lv, st, id)) return false;
  if (isPinnedInGap(lv, st, id)) return false;
  return true;
}

export function canPullBar(lv, st, id) {
  const P = lv.pieces[id];
  if (!P || !st.present[id] || P.kind !== 'lbar') return false;
  const adj = ensureIndex(lv).adjLinks[id];
  for (let i = 0; i < adj.length; i++) {
    const lk = adj[i];
    if (lk.type === 'clasp' && lk.to === id && isLinkActive(lv, st, lk)) return false;
    if (lk.type === 'pin' && lk.bar === id && st.present[lk.ring]) {
      const R = lv.pieces[lk.ring];
      if (R.kind !== 'ring' || !inGap(lk.angleOnRing, st.angles[R.id], R.gap, 0.05)) return false;
    }
  }
  return true;
}

export function isPieceFree(lv, st, id) {
  const P = lv.pieces[id];
  if (!P || !st.present[id] || P.kind === 'lbar') return false;
  const adj = ensureIndex(lv).adjLinks[id];
  for (let i = 0; i < adj.length; i++) {
    const lk = adj[i];
    if (st.broken[lk.id]) continue;
    if (lk.type === 'clasp' && isLinkActive(lv, st, lk)) return false;
    if (lk.type === 'silver') {
      if (lk.a === id && isSilverHoldingEnd(lv, st, lk, 'a')) return false;
      if (lk.b === id && isSilverHoldingEnd(lv, st, lk, 'b')) return false;
    }
    if (lk.type === 'pin' && lk.ring === id && st.present[lk.bar]) return false;
  }
  return true;
}

export function activeAnglesOnRing(lv, st, id) {
  const out = [];
  const ins = ensureIndex(lv).inLinks[id];
  for (let i = 0; i < ins.length; i++) {
    const lk = ins[i];
    if (st.broken[lk.id]) continue;
    if (lk.type === 'clasp' && isLinkActive(lv, st, lk)) out.push({ angle: lk.angleOnB, link: lk, kind: 'clasp' });
    else if (lk.type === 'silver' && lk.a === id && isSilverHoldingEnd(lv, st, lk, 'a')) out.push({ angle: lk.angleOnA, link: lk, kind: 'silver' });
    else if (lk.type === 'silver' && lk.b === id && isSilverHoldingEnd(lv, st, lk, 'b')) out.push({ angle: lk.angleOnB, link: lk, kind: 'silver' });
    else if (lk.type === 'pin' && st.present[lk.bar]) out.push({ angle: lk.angleOnRing, link: lk, kind: 'pin' });
  }
  return out;
}

// ---------- 对局状态 ----------
export function newState(lv) {
  ensureIndex(lv);
  return {
    present: lv.pieces.map(() => true),
    angles: lv.pieces.map(p => p.angle),
    broken: lv.links.map(() => false),
    claspDetached: lv.links.map(() => false),
    silverFreeA: lv.links.map(() => false),
    silverFreeB: lv.links.map(() => false),
    remaining: lv.pieces.length,
    cleared: 0,
    moves: 0,
    over: null,
  };
}
export function cloneState(st) {
  return {
    present: st.present.slice(),
    angles: st.angles.slice(),
    broken: st.broken.slice(),
    claspDetached: st.claspDetached.slice(),
    silverFreeA: st.silverFreeA.slice(),
    silverFreeB: st.silverFreeB.slice(),
    remaining: st.remaining,
    cleared: st.cleared,
    moves: st.moves,
    over: st.over,
  };
}

// 计算零件脱离时沿着“远离最后连结扣”的平滑滑出方向向量（精确还原参考视频 strip_sq / strip_tri / strip_sil）
function exitVector(lv, id, lastLink) {
  const P = lv.pieces[id];
  let vx = 0, vy = 0;
  if (lastLink) {
    const otherId = lastLink.type === 'clasp' ? (lastLink.from === id ? lastLink.to : lastLink.from)
      : lastLink.type === 'silver' ? (lastLink.a === id ? lastLink.b : lastLink.a)
      : lastLink.type === 'pin' ? lastLink.bar : -1;
    if (otherId >= 0 && lv.pieces[otherId]) {
      const O = lv.pieces[otherId];
      vx = P.x - O.x; vy = P.y - O.y;
    }
  }
  if (Math.hypot(vx, vy) < 1) {
    const adj = ensureIndex(lv).adjLinks[id];
    for (let i = 0; i < adj.length; i++) {
      const lk = adj[i];
      let o = -1;
      if (lk.type === 'clasp') o = lk.from === id ? lk.to : lk.from;
      else if (lk.type === 'silver') o = lk.a === id ? lk.b : lk.a;
      if (o >= 0) { vx += P.x - lv.pieces[o].x; vy += P.y - lv.pieces[o].y; }
    }
  }
  const len = Math.hypot(vx, vy);
  if (len > 1) return { dx: vx / len, dy: vy / len };
  return { dx: 0, dy: 1 };
}

function linkOther(lk, id) {
  if (lk.type === 'clasp') return lk.from === id ? lk.to : lk.from;
  if (lk.type === 'silver') return lk.a === id ? lk.b : lk.a;
  if (lk.type === 'pin') return lk.bar === id ? lk.ring : lk.bar;
  return -1;
}

// 求解器专用零分配快速推进（仅检查受影响邻接节点，不分配事件对象、不算退出向量）
function resolveFast(lv, st, seedId) {
  let freedCount = 0, silCount = 0;
  const adjSeed = lv.adjLinks[seedId];
  // 1. 仅更新与 seedId 相连的银扣（单步动作只会改变 seedId 及其邻扣状态）
  for (let i = 0; i < adjSeed.length; i++) {
    const lk = adjSeed[i];
    if (lk.type !== 'silver' || st.broken[lk.id]) continue;
    const A = lv.pieces[lk.a], B = lv.pieces[lk.b];
    if (!st.silverFreeA[lk.id] && (!st.present[lk.a] || (A.kind === 'ring' && inGap(lk.angleOnA, st.angles[A.id], A.gap)))) {
      st.silverFreeA[lk.id] = true; silCount++;
    }
    if (!st.silverFreeB[lk.id] && (!st.present[lk.b] || (B.kind === 'ring' && inGap(lk.angleOnB, st.angles[B.id], B.gap)))) {
      st.silverFreeB[lk.id] = true; silCount++;
    }
    if (st.silverFreeA[lk.id] && st.silverFreeB[lk.id]) { st.broken[lk.id] = true; silCount++; }
  }
  // 2. 增量波次释放队列：仅检查 seedId 及其直接邻居，以及被释放零件的邻居
  let cand = [seedId];
  for (let i = 0; i < adjSeed.length; i++) {
    const o = linkOther(adjSeed[i], seedId);
    if (o >= 0 && st.present[o]) cand.push(o);
  }
  while (cand.length) {
    const freed = [];
    for (let i = 0; i < cand.length; i++) {
      const id = cand[i];
      if (st.present[id] && isPieceFree(lv, st, id)) {
        // 去重
        if (!freed.includes(id)) freed.push(id);
      }
    }
    if (!freed.length) break;
    const nextCand = [];
    for (let i = 0; i < freed.length; i++) {
      const id = freed[i];
      st.present[id] = false;
      st.cleared++;
      st.remaining--;
      freedCount++;
      const adj = lv.adjLinks[id];
      for (let j = 0; j < adj.length; j++) {
        const lk = adj[j];
        if (st.broken[lk.id]) continue;
        if (lk.type === 'clasp') {
          if (lk.from === id) { st.broken[lk.id] = true; st.claspDetached[lk.id] = true; }
          else if (lk.to === id) { st.claspDetached[lk.id] = true; }
        } else if (lk.type === 'pin') {
          st.broken[lk.id] = true;
        } else if (lk.type === 'silver') {
          if (lk.a === id) st.silverFreeA[lk.id] = true;
          if (lk.b === id) st.silverFreeB[lk.id] = true;
          if (st.silverFreeA[lk.id] && st.silverFreeB[lk.id]) { st.broken[lk.id] = true; silCount++; }
        }
        const o = linkOther(lk, id);
        if (o >= 0 && st.present[o]) nextCand.push(o);
      }
    }
    cand = nextCand;
  }
  if (st.remaining === 0) st.over = 'win';
  return { freed: freedCount, sil: silCount };
}

function applyRotateFast(lv, st, id, targetAngle) {
  if (!canRotate(lv, st, id)) return null;
  const prev = st.angles[id], next = normAng(targetAngle);
  if (angDiff(prev, next) > 0.38) {
    const outs = lv.outClasps[id];
    for (let i = 0; i < outs.length; i++) {
      const lk = outs[i];
      if (!st.claspDetached[lk.id] && !isLinkActive(lv, st, lk)) st.claspDetached[lk.id] = true;
    }
  }
  st.angles[id] = next;
  st.moves++;
  return resolveFast(lv, st, id);
}

function applyPullBarFast(lv, st, id) {
  if (!canPullBar(lv, st, id)) return null;
  st.present[id] = false;
  st.cleared++;
  st.remaining--;
  st.moves++;
  const adj = lv.adjLinks[id];
  for (let i = 0; i < adj.length; i++) {
    const lk = adj[i];
    if (lk.type === 'pin' && lk.bar === id) st.broken[lk.id] = true;
    if (lk.type === 'clasp' && lk.to === id) st.broken[lk.id] = true;
  }
  return resolveFast(lv, st, id);
}

export function resolveBoard(lv, st, triggerLink = null) {
  ensureIndex(lv);
  const events = [];
  // 1. 更新银色双扣的两端锁舌（仅遍历 lv.silvers）
  for (let i = 0; i < lv.silvers.length; i++) {
    const lk = lv.silvers[i];
    if (st.broken[lk.id]) continue;
    const A = lv.pieces[lk.a], B = lv.pieces[lk.b];
    if (!st.silverFreeA[lk.id] && (!st.present[lk.a] || (A.kind === 'ring' && inGap(lk.angleOnA, st.angles[A.id], A.gap)))) {
      st.silverFreeA[lk.id] = true;
      events.push({ t: 'releaseSilverEnd', linkId: lk.id, end: 'a', id: lk.a });
    }
    if (!st.silverFreeB[lk.id] && (!st.present[lk.b] || (B.kind === 'ring' && inGap(lk.angleOnB, st.angles[B.id], B.gap)))) {
      st.silverFreeB[lk.id] = true;
      events.push({ t: 'releaseSilverEnd', linkId: lk.id, end: 'b', id: lk.b });
    }
    if (st.silverFreeA[lk.id] && st.silverFreeB[lk.id]) {
      st.broken[lk.id] = true;
      events.push({ t: 'breakSilver', linkId: lk.id, a: lk.a, b: lk.b });
    }
  }
  // 2. 多波次连锁释放完全无约束零件
  let wave = 0;
  for (;;) {
    const freed = [];
    for (let i = 0; i < lv.pieces.length; i++) if (isPieceFree(lv, st, i)) freed.push(i);
    if (!freed.length) break;
    for (const id of freed) {
      const adj = lv.adjLinks[id];
      const relLk = triggerLink || adj.find(lk => lk.type === 'clasp' || lk.type === 'silver');
      const dir = exitVector(lv, id, relLk);
      st.present[id] = false;
      st.cleared++;
      st.remaining--;
      for (let j = 0; j < adj.length; j++) {
        const lk = adj[j];
        if (st.broken[lk.id]) continue;
        // 彩色套扣与母环 from 一体：仅当母环离开时 broken，目标环 to 离开时只标记 claspDetached（扣子继续焊在母环上随母环旋转！）
        if (lk.type === 'clasp') {
          if (lk.from === id) { st.broken[lk.id] = true; st.claspDetached[lk.id] = true; }
          else if (lk.to === id) { st.claspDetached[lk.id] = true; }
        }
        else if (lk.type === 'pin') st.broken[lk.id] = true;
        else if (lk.type === 'silver') {
          if (lk.a === id) st.silverFreeA[lk.id] = true;
          if (lk.b === id) st.silverFreeB[lk.id] = true;
          if (st.silverFreeA[lk.id] && st.silverFreeB[lk.id]) {
            st.broken[lk.id] = true;
            events.push({ t: 'breakSilver', linkId: lk.id, a: lk.a, b: lk.b });
          }
        }
      }
      events.push({ t: 'free', id, wave, dx: dir.dx, dy: dir.dy });
    }
    wave++;
  }
  if (st.remaining === 0) {
    st.over = 'win';
    events.push({ t: 'win' });
  }
  return events;
}

export function applyRotate(lv, st, id, targetAngle) {
  ensureIndex(lv);
  if (!canRotate(lv, st, id)) return { ok: false, why: 'locked', events: [] };
  const prev = st.angles[id], next = normAng(targetAngle);
  if (angDiff(prev, next) > 0.38) {
    const outs = lv.outClasps[id];
    for (let i = 0; i < outs.length; i++) {
      const lk = outs[i];
      if (!st.claspDetached[lk.id] && !isLinkActive(lv, st, lk)) {
        st.claspDetached[lk.id] = true;
      }
    }
  }
  st.angles[id] = next;
  st.moves++;
  const ins = lv.inLinks[id], gap = lv.pieces[id].gap;
  let hitLk = null;
  for (let i = 0; i < ins.length; i++) {
    const lk = ins[i];
    if (st.broken[lk.id]) continue;
    if ((lk.type === 'clasp' && inGap(lk.angleOnB, next, gap)) ||
        (lk.type === 'silver' && lk.a === id && inGap(lk.angleOnA, next, gap)) ||
        (lk.type === 'silver' && lk.b === id && inGap(lk.angleOnB, next, gap))) {
      hitLk = lk; break;
    }
  }
  const events = [{ t: 'rotate', id, from: prev, to: next }, ...resolveBoard(lv, st, hitLk)];
  return { ok: true, events };
}

export function applyPullBar(lv, st, id) {
  ensureIndex(lv);
  if (!canPullBar(lv, st, id)) return { ok: false, why: 'locked', events: [] };
  st.present[id] = false;
  st.cleared++;
  st.remaining--;
  st.moves++;
  const adj = lv.adjLinks[id];
  for (let i = 0; i < adj.length; i++) {
    const lk = adj[i];
    if (lk.type === 'pin' && lk.bar === id) st.broken[lk.id] = true;
    if (lk.type === 'clasp' && lk.to === id) st.broken[lk.id] = true;
  }
  const events = [{ t: 'pull', id }, ...resolveBoard(lv, st)];
  return { ok: true, events };
}

export function applyEliminate(lv, st, id) {
  ensureIndex(lv);
  if (!st.present[id]) return { ok: false, events: [] };
  st.present[id] = false;
  st.cleared++;
  st.remaining--;
  st.moves++;
  const adj = lv.adjLinks[id];
  for (let i = 0; i < adj.length; i++) {
    const lk = adj[i];
    if (st.broken[lk.id]) continue;
    if (lk.type === 'clasp') {
      if (lk.from === id) { st.broken[lk.id] = true; st.claspDetached[lk.id] = true; }
      else if (lk.to === id) { st.claspDetached[lk.id] = true; }
    }
    else if (lk.type === 'pin') st.broken[lk.id] = true;
    else if (lk.type === 'silver') {
      if (lk.a === id) st.silverFreeA[lk.id] = true;
      if (lk.b === id) st.silverFreeB[lk.id] = true;
      if (st.silverFreeA[lk.id] && st.silverFreeB[lk.id]) st.broken[lk.id] = true;
    }
  }
  const events = [{ t: 'eliminate', id }, ...resolveBoard(lv, st)];
  return { ok: true, events };
}

export function bestTapAngle(lv, st, id) {
  const P = lv.pieces[id];
  if (!P || P.kind !== 'ring') return 0;
  const cur = st.angles[id];
  const targets = activeAnglesOnRing(lv, st, id);
  if (!targets.length) return normAng(cur + Math.PI / 2);
  let best = null;
  for (const tg of targets) {
    const d = angDiff(cur, tg.angle);
    if (d < 0.08) continue;
    const s2 = cloneState(st);
    const res = applyRotate(lv, s2, id, tg.angle);
    const freed = res.events.filter(e => e.t === 'free').length;
    const sil = res.events.filter(e => e.t === 'releaseSilverEnd' || e.t === 'breakSilver').length;
    let unlocked = 0;
    for (const q of lv.pieces) {
      if (!s2.present[q.id]) continue;
      if (q.kind === 'ring' && !canRotate(lv, st, q.id) && canRotate(lv, s2, q.id)) unlocked++;
      if (q.kind === 'lbar' && !canPullBar(lv, st, q.id) && canPullBar(lv, s2, q.id)) unlocked++;
    }
    const score = freed * 160 + sil * 60 + unlocked * 50 - d * 2;
    if (!best || score > best.score) best = { angle: tg.angle, score };
  }
  return best ? best.angle : normAng(cur + Math.PI / 2);
}

// ---------- 协同宏观 + 原子求解器（邻接表 + 零分配快速步进，毫秒级求解 72 环极难大盘） ----------
export function solve(lv, maxNodes = 12000, from = null) {
  ensureIndex(lv);
  const st0 = from ? cloneState(from) : newState(lv);
  if (st0.remaining === 0) return [];
  let nodes = 0;
  const seen = new Set();
  const nPieces = lv.pieces.length, nLinks = lv.links.length;

  function stateKey(st) {
    let s = '';
    for (let i = 0; i < nPieces; i++) s += st.present[i] ? '1' : '0';
    s += '|';
    for (let i = 0; i < nLinks; i++) {
      if (st.broken[i]) { s += 'X'; continue; }
      const lk = lv.links[i];
      if (lk.type === 'silver') {
        s += String((st.silverFreeA[i] ? 1 : 0) + (st.silverFreeB[i] ? 2 : 0));
      } else if (lk.type === 'clasp') {
        s += isLinkActive(lv, st, lk) ? 'C' : 'c';
      } else if (lk.type === 'pin') {
        s += canPullBar(lv, st, lk.bar) ? 'P' : 'p';
      }
    }
    return s;
  }

  // 生成“必有实质进展”的动作或协同宏动作（把多个自由环同步转开以释放一个被多扣锁住的母环）
  function genSteps(st) {
    // A. 可拔出的 L 型插销：严格单调减约束，直接作为支配步优先执行！
    for (let i = 0; i < lv.bars.length; i++) {
      const p = lv.bars[i];
      if (canPullBar(lv, st, p.id)) {
        const s2 = cloneState(st);
        const r = applyPullBarFast(lv, s2, p.id);
        return [{ acts: [{ type: 'pull', id: p.id }], next: s2, score: 1200 + r.freed * 150 }];
      }
    }

    const out = [];
    // B. 二阶锁管道宏动作：目标环可旋转时“转对缺口 + 立刻抽出管道”严格单调减约束！
    for (let i = 0; i < lv.pins.length; i++) {
      const lk = lv.pins[i];
      if (st.broken[lk.id] || !st.present[lk.bar] || !st.present[lk.ring]) continue;
      if (!canRotate(lv, st, lk.ring)) continue;
      const s2 = cloneState(st);
      const r1 = applyRotateFast(lv, s2, lk.ring, lk.angleOnRing);
      if (r1 && s2.present[lk.bar] && canPullBar(lv, s2, lk.bar)) {
        applyPullBarFast(lv, s2, lk.bar);
        const freed = st.remaining - s2.remaining;
        return [{
          acts: [{ type: 'rotate', id: lk.ring, angle: lk.angleOnRing }, { type: 'pull', id: lk.bar }],
          next: s2,
          score: 1100 + freed * 150,
        }];
      }
    }

    // C. 单步旋转能直接解环、断银扣或解锁邻接环/插销
    let dominantSelfFree = null;
    for (let pid = 0; pid < nPieces; pid++) {
      const p = lv.pieces[pid];
      if (p.kind !== 'ring' || !canRotate(lv, st, pid)) continue;
      const ins = lv.inLinks[pid];
      const curA = st.angles[pid];
      for (let j = 0; j < ins.length; j++) {
        const lk = ins[j];
        if (st.broken[lk.id]) continue;
        let tgAng = null;
        if (lk.type === 'clasp') { if (isLinkActive(lv, st, lk)) tgAng = lk.angleOnB; }
        else if (lk.type === 'silver') {
          if (lk.a === pid && isSilverHoldingEnd(lv, st, lk, 'a')) tgAng = lk.angleOnA;
          else if (lk.b === pid && isSilverHoldingEnd(lv, st, lk, 'b')) tgAng = lk.angleOnB;
        } else if (lk.type === 'pin' && st.present[lk.bar]) {
          tgAng = lk.angleOnRing;
        }
        if (tgAng == null || angDiff(curA, tgAng) < 0.06) continue;

        const s2 = cloneState(st);
        const r = applyRotateFast(lv, s2, pid, tgAng);
        if (!r) continue;
        // 仅检查 pid 的直接邻接零件是否被解锁（O(deg) 替代原先 O(N) 全盘扫描）
        let unlocked = 0;
        const adj = lv.adjLinks[pid];
        for (let k = 0; k < adj.length; k++) {
          const o = linkOther(adj[k], pid);
          if (o < 0 || !s2.present[o]) continue;
          const q = lv.pieces[o];
          if (q.kind === 'ring' && !canRotate(lv, st, o) && canRotate(lv, s2, o)) unlocked++;
          else if (q.kind === 'lbar' && !canPullBar(lv, st, o) && canPullBar(lv, s2, o)) unlocked++;
        }
        if (!s2.present[pid]) {
          const sc = 1000 + r.freed * 300 + r.sil * 140 + unlocked * 120;
          if (!dominantSelfFree || sc > dominantSelfFree.score) {
            dominantSelfFree = { acts: [{ type: 'rotate', id: pid, angle: tgAng }], next: s2, score: sc };
          }
        }
        if (r.freed > 0 || r.sil > 0 || unlocked > 0) {
          out.push({ acts: [{ type: 'rotate', id: pid, angle: tgAng }], next: s2, score: r.freed * 300 + r.sil * 140 + unlocked * 120 });
        }
      }
    }
    if (dominantSelfFree) return [dominantSelfFree];

    // D. 协同解锁宏动作：找有 ≥2 个有效向外套扣的零件 P，若全部目标环当前都可旋转，依次转开释放 P！
    for (let pid = 0; pid < nPieces; pid++) {
      const P = lv.pieces[pid];
      if (!st.present[pid] || P.kind === 'lbar') continue;
      const rawOuts = lv.outClasps[pid];
      if (rawOuts.length < 2) continue;
      const outs = [];
      let allRot = true;
      for (let j = 0; j < rawOuts.length; j++) {
        const lk = rawOuts[j];
        if (!isLinkActive(lv, st, lk)) continue;
        if (!canRotate(lv, st, lk.to)) { allRot = false; break; }
        outs.push(lk);
      }
      if (!allRot || outs.length < 2) continue;
      const s2 = cloneState(st);
      const acts = [];
      let ok = true;
      for (let j = 0; j < outs.length; j++) {
        const lk = outs[j];
        if (!s2.present[lk.to] || !isLinkActive(lv, s2, lk)) continue;
        if (!applyRotateFast(lv, s2, lk.to, lk.angleOnB)) { ok = false; break; }
        acts.push({ type: 'rotate', id: lk.to, angle: lk.angleOnB });
      }
      if (!ok || !acts.length) continue;
      const freed = st.remaining - s2.remaining;
      const nowRot = s2.present[pid] && P.kind === 'ring' && !canRotate(lv, st, pid) && canRotate(lv, s2, pid);
      if (freed > 0 || nowRot) {
        out.push({ acts, next: s2, score: freed * 260 + (nowRot ? 180 : 0) - acts.length * 8 });
      }
    }
    out.sort((a, b) => b.score - a.score);
    return out.length > 24 ? out.slice(0, 24) : out;
  }

  const stack = [];
  function dfs(st) {
    if (st.remaining === 0) return true;
    if (++nodes > maxNodes) return false;
    const k = stateKey(st);
    if (seen.has(k)) return false;
    seen.add(k);
    const steps = genSteps(st);
    for (let i = 0; i < steps.length; i++) {
      stack.push(steps[i].acts);
      if (dfs(steps[i].next)) return true;
      stack.pop();
      if (nodes > maxNodes) return false;
    }
    return false;
  }
  return dfs(st0) ? stack.flat() : null;
}

// ---------- 高密度满屏可解关卡生成器（支持极难 10 关与自定义随机盘） ----------
function makeRawLevel(cfg, seed, gapDeg = 68) {
  const rnd = mulberry(seed >>> 0);
  const gap = gapDeg * DEG;
  const r = cfg.r || 40;
  // 超紧凑六角密排：尽量铺满整张羊皮纸（688×928），不留大块空白！
  const jointGap = cfg.dense ? Math.max(9, Math.round(r * 0.25)) : Math.max(12, Math.round(r * 0.34));
  const stepX = r * 2 + jointGap;
  const stepY = stepX * (cfg.dense ? 0.87 : 0.9);

  const marginX = cfg.dense ? 10 : 16;
  const marginY = cfg.dense ? 12 : 20;
  const availW = BOARD.w - marginX * 2;
  const availH = BOARD.h - marginY * 2;

  const grid = [];
  if (cfg.dense) {
    // 严格对称的壁到壁六角满铺：偶数行 evenCols 个，奇数行 evenCols-1 个，四角全满无空白！
    const evenCols = Math.max(5, Math.floor((availW - r * 2) / stepX) + 1);
    const rows = Math.max(8, Math.floor((availH - r * 2) / stepY) + 1);
    const usedW = (evenCols - 1) * stepX + r * 2;
    const usedH = (rows - 1) * stepY + r * 2;
    const ox = BOARD.x + (BOARD.w - usedW) * 0.5 + r;
    const oy = BOARD.y + (BOARD.h - usedH) * 0.5 + r;
    for (let row = 0; row < rows; row++) {
      const isOdd = row % 2 === 1;
      const nCols = isOdd ? evenCols - 1 : evenCols;
      const shift = isOdd ? stepX * 0.5 : 0;
      for (let col = 0; col < nCols; col++) {
        const x = ox + col * stepX + shift + (rnd() - 0.5) * r * 0.06;
        const y = oy + row * stepY + (rnd() - 0.5) * r * 0.06;
        grid.push({ row, col, isOdd, nCols, x: Math.round(x), y: Math.round(y) });
      }
    }
  } else {
    const cols = cfg.cols || 5;
    const rows = cfg.rows || 6;
    const usedW = (cols - 1) * stepX + stepX * 0.5 + r * 2;
    const usedH = (rows - 1) * stepY + r * 2;
    const ox = BOARD.x + Math.max(marginX, (BOARD.w - usedW) * 0.5) + r;
    const oy = BOARD.y + Math.max(marginY, (BOARD.h - usedH) * 0.5) + r;
    for (let row = 0; row < rows; row++) {
      const isOdd = row % 2 === 1;
      const shift = isOdd ? stepX * 0.5 : 0;
      for (let col = 0; col < cols; col++) {
        const x = ox + col * stepX + shift + (rnd() - 0.5) * r * 0.08;
        const y = oy + row * stepY + (rnd() - 0.5) * r * 0.08;
        if (x - r < BOARD.x + marginX || x + r > BOARD.x + BOARD.w - marginX) continue;
        if (y - r < BOARD.y + marginY || y + r > BOARD.y + BOARD.h - marginY) continue;
        grid.push({ row, col, isOdd, nCols: cols, x: Math.round(x), y: Math.round(y) });
      }
    }
  }

  const cx = BOARD.x + BOARD.w * 0.5, cy = BOARD.y + BOARD.h * 0.5;
  const lbarCount = cfg.lbars || 0;
  const baySpecs = []; // 预留给 L 型管道的边槽（替代外缘某个格位，确保管道与周围环零重叠且全盘四角满铺！）

  let chosen;
  if (cfg.dense) {
    // 1. 先从四边外缘挑出 lbarCount 个“管道槽位”：左右优先选偶数行外端（水平直插无遮挡），上下选顶/底行中段
    const removedSet = new Set();
    const reservedTarget = new Set();
    const minBaySep = r * 3.5;
    const findInnerNeighbor = (cell, dir) => {
      let best = null, bestScore = 1e9;
      for (let i = 0; i < grid.length; i++) {
        const g = grid[i];
        if (g === cell || removedSet.has(i) || reservedTarget.has(i)) continue;
        const dx = g.x - cell.x, dy = g.y - cell.y;
        const dist = Math.hypot(dx, dy);
        if (dist > stepX * 1.45 || dist < r * 1.5) continue;
        let aligned = false, off = 0;
        if (dir === 'left')  { aligned = dx > r * 1.1 && Math.abs(dy) < r * 0.7; off = Math.abs(dy); }
        if (dir === 'right') { aligned = dx < -r * 1.1 && Math.abs(dy) < r * 0.7; off = Math.abs(dy); }
        if (dir === 'down')  { aligned = dy < -r * 1.1 && Math.abs(dx) < stepX * 0.68; off = Math.abs(dx); }
        if (dir === 'up')    { aligned = dy > r * 1.1 && Math.abs(dx) < stepX * 0.68; off = Math.abs(dx); }
        if (!aligned) continue;
        const sc = off * 2 + Math.abs(dist - stepX);
        if (sc < bestScore) { bestScore = sc; best = i; }
      }
      return best;
    };
    const pickBays = (cands, count, dir) => {
      const picked = [];
      for (const idx of cands) {
        if (picked.length >= count) break;
        if (removedSet.has(idx) || reservedTarget.has(idx)) continue;
        const cell = grid[idx];
        if (baySpecs.some(b => Math.hypot(b.bay.x - cell.x, b.bay.y - cell.y) < minBaySep)) continue;
        const tgtIdx = findInnerNeighbor(cell, dir);
        if (tgtIdx == null) continue;
        removedSet.add(idx);
        reservedTarget.add(tgtIdx);
        const spec = { bay: cell, targetGridIdx: tgtIdx, dir };
        baySpecs.push(spec);
        picked.push(spec);
      }
    };
    const minRow = Math.min(...grid.map(g => g.row)), maxRow = Math.max(...grid.map(g => g.row));
    // 左右侧只挑偶数行最外端（保留四角 col=0,row=0 / maxRow，不砍角！）
    const leftIdxs  = grid.map((g, i) => [g, i]).filter(([g]) => !g.isOdd && g.col === 0 && g.row > minRow && g.row < maxRow).sort((a, b) => a[0].y - b[0].y).map(x => x[1]);
    const rightIdxs = grid.map((g, i) => [g, i]).filter(([g]) => !g.isOdd && g.col === g.nCols - 1 && g.row > minRow && g.row < maxRow).sort((a, b) => a[0].y - b[0].y).map(x => x[1]);
    // 上下侧挑非角的中段格位（保留四角！）
    const botIdxs   = grid.map((g, i) => [g, i]).filter(([g]) => g.row === maxRow && g.col > 0 && g.col < g.nCols - 1).sort((a, b) => a[0].x - b[0].x).map(x => x[1]);
    const topIdxs   = grid.map((g, i) => [g, i]).filter(([g]) => g.row === minRow && g.col > 0 && g.col < g.nCols - 1).sort((a, b) => a[0].x - b[0].x).map(x => x[1]);

    const spreadPick = (arr) => {
      if (arr.length <= 2) return arr;
      const out = [];
      const orderIdx = [0, arr.length - 1, Math.floor(arr.length / 2)];
      for (const k of orderIdx) if (arr[k] != null && !out.includes(arr[k])) out.push(arr[k]);
      for (const id of arr) if (!out.includes(id)) out.push(id);
      return out;
    };
    if (lbarCount > 0) {
      const rem = () => Math.max(0, lbarCount - baySpecs.length);
      const wantLR = lbarCount >= 7 ? 3 : 2;
      const wantTB = lbarCount >= 7 ? 2 : 1;
      pickBays(spreadPick(leftIdxs),  Math.min(wantLR, rem()), 'left');
      pickBays(spreadPick(rightIdxs), Math.min(lbarCount >= 4 ? wantLR : 1, rem()), 'right');
      pickBays(spreadPick(botIdxs),   Math.min(wantTB, rem()), 'down');
      pickBays(spreadPick(topIdxs),   Math.min(wantTB, rem()), 'up');
      if (rem() > 0) pickBays(spreadPick(leftIdxs),  rem(), 'left');
      if (rem() > 0) pickBays(spreadPick(rightIdxs), rem(), 'right');
      if (rem() > 0) pickBays(spreadPick(botIdxs),   rem(), 'down');
      if (rem() > 0) pickBays(spreadPick(topIdxs),   rem(), 'up');
    }

    // 2. 全部保留所有非管道槽格位（满屏壁到壁、四角全满，绝不砍角！）
    const keptIdxs = [];
    for (let i = 0; i < grid.length; i++) if (!removedSet.has(i)) keptIdxs.push(i);
    if (cfg.count && keptIdxs.length > cfg.count - baySpecs.length) {
      // 仅当显式指定了更小 count（如自定义滑块）时，随机温和抽稀非边角格
      const removable = keptIdxs.filter(i => !reservedTarget.has(i));
      for (let i = removable.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [removable[i], removable[j]] = [removable[j], removable[i]]; }
      const drop = new Set(removable.slice(0, keptIdxs.length - Math.max(24, cfg.count - baySpecs.length)));
      chosen = keptIdxs.filter(i => !drop.has(i)).map(i => ({ ...grid[i], _gIdx: i }));
    } else {
      chosen = keptIdxs.map(i => ({ ...grid[i], _gIdx: i }));
    }
  } else {
    grid.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy) + (rnd() - 0.5) * 35);
    chosen = grid.slice(0, Math.min(cfg.count || 16, grid.length)).map((g, i) => ({ ...g, _gIdx: i }));
  }

  const maxDist = stepX * 1.24;
  const adj = chosen.map(() => []);
  for (let i = 0; i < chosen.length; i++) {
    for (let j = i + 1; j < chosen.length; j++) {
      if (Math.hypot(chosen[i].x - chosen[j].x, chosen[i].y - chosen[j].y) <= maxDist) { adj[i].push(j); adj[j].push(i); }
    }
  }
  const nodes = chosen.filter((_, i) => adj[i].length > 0);
  const n = nodes.length;
  if (n < 3) return null;

  const gIdxToPieceId = new Map();
  nodes.forEach((nd, i) => gIdxToPieceId.set(nd._gIdx, i));
  const pinTargetSet = new Set();
  for (const b of baySpecs) {
    const pid = gIdxToPieceId.get(b.targetGridIdx);
    if (pid != null) { b.targetPieceId = pid; pinTargetSet.add(pid); }
  }

  const nbrs = nodes.map(() => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y) <= maxDist) { nbrs[i].push(j); nbrs[j].push(i); }
    }
  }

  // 根据不同关卡的拓扑流派计算“剥离序 rank”（决定核心解谜方向与难度曲线）
  const flow = cfg.flow || 'inward';
  const flowKey = (nd) => {
    const nx = (nd.x - BOARD.x) / BOARD.w, ny = (nd.y - BOARD.y) / BOARD.h;
    if (flow === 'snake') return ny * 10 + (Math.floor(ny * 8) % 2 === 0 ? nx : 1 - nx);
    if (flow === 'diagonal') return nx + ny;
    if (flow === 'spiral') {
      const d = Math.hypot(nd.x - cx, nd.y - cy) / 450;
      const a = (Math.atan2(nd.y - cy, nd.x - cx) + Math.PI) / (Math.PI * 2);
      return -d * 3 + a * 0.6;
    }
    if (flow === 'twinCore') {
      const d1 = Math.hypot(nd.x - cx, nd.y - (BOARD.y + BOARD.h * 0.3));
      const d2 = Math.hypot(nd.x - cx, nd.y - (BOARD.y + BOARD.h * 0.7));
      return -Math.min(d1, d2);
    }
    if (flow === 'bottleneck') return -Math.abs(ny - 0.5) * 4 - Math.abs(nx - 0.5);
    if (flow === 'cage') return -Math.min(nx, 1 - nx, ny, 1 - ny);
    return -Math.hypot(nd.x - cx, nd.y - cy);
  };
  const order = nodes.map((nd, i) => ({ i, k: flowKey(nd) + (rnd() - 0.5) * 0.16 }))
    .sort((a, b) => a.k - b.k).map(o => o.i);
  const rank = new Array(n); order.forEach((id, idx) => { rank[id] = idx; });

  const kinds = new Array(n).fill('ring');
  const specialPool = [
    ...Array(cfg.tri || 0).fill('triangle'),
    ...Array(cfg.sq || 0).fill('square'),
    ...Array(cfg.closed || 0).fill('closed'),
  ];
  const cands = order.slice(Math.max(2, Math.floor(n * 0.2))).filter(i => !pinTargetSet.has(i) && nbrs[i].filter(j => rank[j] < rank[i]).length >= 2);
  for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
  const usedSp = new Set();
  for (const sp of specialPool) {
    const pick = cands.find(i => !usedSp.has(i) && nbrs[i].every(j => !usedSp.has(j)));
    if (pick != null) { kinds[pick] = sp; usedSp.add(pick); }
  }

  const pieces = nodes.map((nd, i) => {
    const kind = kinds[i];
    const usedCols = new Set();
    for (const j of nbrs[i]) if (j < i) usedCols.add(nodes[j]._col);
    const avail = COLOR_KEYS.filter(c => !usedCols.has(c));
    const color = (avail.length ? avail : COLOR_KEYS)[Math.floor(rnd() * (avail.length ? avail.length : COLOR_KEYS.length))];
    nd._col = color;
    const rot = kind === 'triangle' ? (rnd() < 0.5 ? 0 : Math.PI) : kind === 'square' ? (rnd() - 0.5) * 0.5 : 0;
    return { id: i, kind, x: nd.x, y: nd.y, r, color, angle: rot, gap };
  });

  const links = [];
  const addedEdge = new Set();
  const ek = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const deg = new Array(n).fill(0), inClasp = new Array(n).fill(0);
  // 追踪每个环已被占用的方位角，确保每个 C 环至少留出一个安全缺口角（clearance >= gap*0.5 + 0.16）
  const usedAngles = Array.from({ length: n }, () => []);
  const minSafeClear = gap * 0.5 + 0.16;
  const hasSafeAngle = (id, extraAng = null) => {
    const arr = extraAng == null ? usedAngles[id] : [...usedAngles[id], extraAng];
    if (arr.length === 0) return true;
    for (let k = 0; k < 36; k++) {
      const a = normAng((k / 36) * Math.PI * 2);
      let ok = true;
      for (const b of arr) if (angDiff(a, b) < minSafeClear) { ok = false; break; }
      if (ok) return true;
    }
    return false;
  };

  // 先为预设管道的目标环占好管道方位角，避免之后加边挤占其安全缺口空间
  const validBays = baySpecs.filter(b => b.targetPieceId != null && pieces[b.targetPieceId].kind === 'ring');
  const lockedBarSet = new Set();
  const lockedTarget = cfg.lockedBars || 0;
  let lockedMade = 0;
  for (const b of validBays) {
    const R = pieces[b.targetPieceId];
    const pinAng = normAng(Math.atan2(b.bay.y - R.y, b.bay.x - R.x));
    b.pinAng = pinAng;
    usedAngles[R.id].push(pinAng);
    if (lockedMade < lockedTarget) { lockedBarSet.add(R.id); lockedMade++; }
  }

  // 1. 非旋转多边形/闭口环：连向 2~3 个更早的 C 环
  for (let i = 0; i < n; i++) {
    if (pieces[i].kind === 'ring') continue;
    const earlier = nbrs[i].filter(j => pieces[j].kind === 'ring' && rank[j] < rank[i] && inClasp[j] === 0);
    let added = 0;
    for (const j of earlier.slice(0, pieces[i].kind === 'triangle' ? 3 : 2)) {
      if (addedEdge.has(ek(i, j))) continue;
      const tmp = { type: 'clasp', from: i, to: j };
      const ang = linkAnchorAngles(pieces, tmp);
      if (!hasSafeAngle(j, ang.b)) continue;
      addedEdge.add(ek(i, j));
      links.push({ id: links.length, ...tmp, angleOnA: ang.a, angleOnB: ang.b });
      usedAngles[j].push(ang.b);
      deg[i]++; deg[j]++; inClasp[j]++; added++;
    }
    if (added < 1) pieces[i].kind = 'ring';
  }

  // 2. 高密度 C 环套扣网：允许 maxDeg=4~5，保证每个环均有安全初始缺口角
  const edgeList = [];
  for (let i = 0; i < n; i++) for (const j of nbrs[i]) if (i < j && !addedEdge.has(ek(i, j))) edgeList.push([i, j]);
  for (let i = edgeList.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [edgeList[i], edgeList[j]] = [edgeList[j], edgeList[i]]; }
  const maxDeg = cfg.maxDeg || 3;
  const edgeProb = cfg.dense ? 0.82 : 0.62;
  for (const [u, v] of edgeList) {
    if (pieces[u].kind !== 'ring' || pieces[v].kind !== 'ring') continue;
    if (!(deg[u] === 0 || deg[v] === 0 || (deg[u] < maxDeg && deg[v] < maxDeg && rnd() < edgeProb))) continue;
    const hi = rank[u] > rank[v] ? u : v, lo = hi === u ? v : u;
    const useSilver = inClasp[lo] >= 2 || rnd() < (cfg.silverRate ?? 0.24);
    const tmp = useSilver ? { type: 'silver', a: lo, b: hi } : { type: 'clasp', from: hi, to: lo };
    const ang = linkAnchorAngles(pieces, tmp);
    const angLo = useSilver ? ang.a : ang.b;
    const angHi = useSilver ? ang.b : ang.a;
    // 确保 u/v 加上此扣后仍有安全缺口角，且未锁管道环若预对齐 pinAng 也不与新扣冲突
    if (!hasSafeAngle(lo, angLo) || !hasSafeAngle(hi, angHi)) continue;
    if (pinTargetSet.has(lo) && !lockedBarSet.has(lo)) {
      const bay = validBays.find(b => b.targetPieceId === lo);
      if (bay && angDiff(angLo, bay.pinAng) < minSafeClear) continue;
    }
    if (pinTargetSet.has(hi) && !lockedBarSet.has(hi)) {
      const bay = validBays.find(b => b.targetPieceId === hi);
      if (bay && angDiff(angHi, bay.pinAng) < minSafeClear) continue;
    }
    addedEdge.add(ek(u, v));
    links.push({ id: links.length, ...tmp, angleOnA: ang.a, angleOnB: ang.b });
    usedAngles[lo].push(angLo);
    usedAngles[hi].push(angHi);
    if (!useSilver) inClasp[lo]++;
    deg[u]++; deg[v]++;
  }
  for (let i = 0; i < n; i++) {
    if (deg[i] > 0) continue;
    const j = nbrs[i].find(k => pieces[k].kind === 'ring'); if (j == null) continue;
    const hi = pieces[i].kind !== 'ring' ? i : (rank[i] > rank[j] ? i : j), lo = hi === i ? j : i;
    const tmp = inClasp[lo] > 0 && pieces[hi].kind === 'ring' ? { type: 'silver', a: lo, b: hi } : { type: 'clasp', from: hi, to: lo };
    const ang = linkAnchorAngles(pieces, tmp);
    links.push({ id: links.length, ...tmp, angleOnA: ang.a, angleOnB: ang.b });
    if (tmp.type === 'clasp') inClasp[lo]++;
    deg[i]++; deg[j]++;
  }

  // 3. 实例化 L 型管道（密排模式用无碰撞边槽；把弯肘推到贴近边缘，使导向银箍干净落在环外直管段上）
  if (cfg.dense) {
    for (const b of validBays) {
      const R = pieces[b.targetPieceId], barId = pieces.length;
      const dx = R.x - b.bay.x, dy = R.y - b.bay.y;
      const dist = Math.hypot(dx, dy);
      const hookLen = Math.round(r * 1.05);
      let x, y, angle, hookDir, shaftLen;
      if (b.dir === 'left') {
        angle = 0; hookDir = (R.y < cy ? 1 : -1);
        x = Math.max(BOARD.x + 16, Math.round(R.x - dist - r * 0.42)); y = R.y;
        shaftLen = Math.round((R.x - x) + r * 0.2);
      } else if (b.dir === 'right') {
        angle = Math.PI; hookDir = (R.y < cy ? -1 : 1);
        x = Math.min(BOARD.x + BOARD.w - 16, Math.round(R.x + dist + r * 0.42)); y = R.y;
        shaftLen = Math.round((x - R.x) + r * 0.2);
      } else {
        angle = normAng(Math.atan2(R.y - b.bay.y, R.x - b.bay.x));
        const ux = Math.cos(angle), uy = Math.sin(angle);
        const startDist = dist + r * 0.35;
        x = Math.max(BOARD.x + 18, Math.min(BOARD.x + BOARD.w - 18, Math.round(R.x - ux * startDist)));
        y = Math.max(BOARD.y + 18, Math.min(BOARD.y + BOARD.h - 18, Math.round(R.y - uy * startDist)));
        shaftLen = Math.round(Math.hypot(R.x - x, R.y - y) + r * 0.2);
        const perpX = -Math.sin(angle), perpY = Math.cos(angle);
        const toCenterDot = perpX * (cx - x) + perpY * (cy - y);
        hookDir = toCenterDot >= 0 ? 1 : -1;
      }
      const pBar = { id: barId, kind: 'lbar', x, y, r: 14, color: 'purple', angle, gap: 0, shaftLen, hookLen, hookDir, targetId: R.id, dir: b.dir };
      pieces.push(pBar);
      const l = { id: links.length, type: 'pin', bar: barId, ring: R.id };
      const ang = linkAnchorAngles(pieces, l);
      links.push({ ...l, angleOnRing: ang.b });
    }
  } else if (lbarCount > 0) {
    const usedRing = new Set();
    const leftC = pieces.filter(p => p.kind === 'ring' && p.x < BOARD.x + BOARD.w * 0.35).sort((a, b) => a.x - b.x);
    const botC  = pieces.filter(p => p.kind === 'ring' && p.y > BOARD.y + BOARD.h * 0.65).sort((a, b) => b.y - a.y);
    const slots = [];
    if (leftC[0]) { slots.push({ ring: leftC[0], dir: 'left' }); usedRing.add(leftC[0].id); }
    if (lbarCount >= 2) { const b = botC.find(p => !usedRing.has(p.id)); if (b) { slots.push({ ring: b, dir: 'down' }); usedRing.add(b.id); } }
    for (const sl of slots) {
      const R = sl.ring, barId = pieces.length;
      const shaftLen = Math.round(r * 2.55), hookLen = Math.round(r * 1.25);
      const isLeft = sl.dir === 'left';
      const x = isLeft ? Math.max(BOARD.x + 16, Math.round(R.x - r * 2.35)) : R.x;
      const y = isLeft ? R.y : Math.min(BOARD.y + BOARD.h - 16, Math.round(R.y + r * 2.35));
      pieces.push({ id: barId, kind: 'lbar', x, y, r: 14, color: 'purple', angle: isLeft ? 0 : -Math.PI / 2, gap: 0, shaftLen, hookLen, hookDir: isLeft ? 1 : -1, targetId: R.id, dir: sl.dir });
      links.push({ id: links.length, type: 'pin', bar: barId, ring: R.id, angleOnRing: isLeft ? Math.PI : Math.PI / 2 });
    }
  }

  // 4. 挑选初始安全缺口角：严格避开所有相连套扣，确保开局 0 零件自脱、所有银扣双端闭合
  for (const p of pieces) {
    if (p.kind !== 'ring') continue;
    const pinLk = links.find(l => l.type === 'pin' && l.ring === p.id);
    if (pinLk && !lockedBarSet.has(p.id)) {
      const blocked = [];
      for (const lk of links) {
        if (lk.type === 'clasp' && lk.to === p.id) blocked.push(lk.angleOnB);
        else if (lk.type === 'silver' && lk.a === p.id) blocked.push(lk.angleOnA);
        else if (lk.type === 'silver' && lk.b === p.id) blocked.push(lk.angleOnB);
      }
      if (!blocked.some(b => inGap(b, pinLk.angleOnRing, gap, 0.1))) {
        p.angle = normAng(pinLk.angleOnRing);
        continue;
      }
    }
    const blocked = [];
    for (const lk of links) {
      if (lk.type === 'clasp' && lk.to === p.id) blocked.push(lk.angleOnB);
      else if (lk.type === 'clasp' && lk.from === p.id) blocked.push(lk.angleOnA);
      else if (lk.type === 'silver' && lk.a === p.id) blocked.push(lk.angleOnA);
      else if (lk.type === 'silver' && lk.b === p.id) blocked.push(lk.angleOnB);
      else if (lk.type === 'pin' && lk.ring === p.id) blocked.push(lk.angleOnRing);
    }
    let bestAng = 0, bestClear = -1;
    for (let k = 0; k < 36; k++) {
      const a = normAng((k / 36) * Math.PI * 2 + rnd() * 0.08);
      let minD = Math.PI;
      for (const b of blocked) minD = Math.min(minD, angDiff(a, b));
      if (minD > bestClear) { bestClear = minD; bestAng = a; }
    }
    p.angle = bestAng;
  }

  const lv = indexLevel({ def: cfg, seed, pieces, links });
  const st0 = newState(lv);
  if (lv.pieces.some(p => isPieceFree(lv, st0, p.id))) return null;
  for (let i = 0; i < lv.silvers.length; i++) {
    const lk = lv.silvers[i];
    if (!isSilverHoldingEnd(lv, st0, lk, 'a') || !isSilverHoldingEnd(lv, st0, lk, 'b')) return null;
  }
  return lv;
}

const LEVEL_CACHE = new Map();
function levelCacheKey(def, seed, gapDeg) {
  return [
    def.ref1 ? 'ref1' : (def.fixedSeed || def.id || 'dyn'),
    def.dense ? 1 : 0, def.r || 0, def.count || 0, def.lbars || 0, def.lockedBars || 0,
    def.closed || 0, def.tri || 0, def.sq || 0, def.silverRate || 0, def.maxDeg || 0, def.flow || '',
    seed, gapDeg,
  ].join('|');
}

export function buildLevel(def, seed = 1, opt = {}) {
  if (def.custom) return buildCustomLevel(def, opt);
  const gapDeg = opt.gapDeg || 68;
  const cKey = levelCacheKey(def, seed, gapDeg);
  if (!opt.noCache && LEVEL_CACHE.has(cKey)) return LEVEL_CACHE.get(cKey);
  if (def.ref1) {
    const lv = buildReferenceLevel1(gapDeg);
    LEVEL_CACHE.set(cKey, lv);
    return lv;
  }
  const baseSeed = def.fixedSeed ? (def.fixedSeed + (seed - 1) * 997) : seed;
  for (let attempt = 0; attempt < 90; attempt++) {
    const lv = makeRawLevel(def, baseSeed * 7919 + attempt * 104729, gapDeg);
    if (!lv) continue;
    // 前 20 次尝试采用快速求解预算（2500 节点），迅速跳过难收敛候选，避免单关卡顿
    const budget = opt.solveNodes || (attempt < 20 ? 2500 : 16000);
    const sol = solve(lv, budget);
    if (sol && sol.length > 0) {
      lv.attempt = attempt; lv.solution = sol;
      if (LEVEL_CACHE.size >= 64) LEVEL_CACHE.delete(LEVEL_CACHE.keys().next().value);
      LEVEL_CACHE.set(cKey, lv);
      return lv;
    }
  }
  throw new Error('无法生成可解解环关卡');
}

export function buildCustomLevel(def, opt = {}) {
  const gap = (opt.gapDeg || def.gapDeg || 68) * DEG;
  const pieces = def.pieces.map((p, i) => ({ ...p, id: i, gap: p.kind === 'ring' ? (p.gap || gap) : 0 }));
  const links = (def.links || []).map((lk, i) => {
    const out = { ...lk, id: i };
    const ang = linkAnchorAngles(pieces, out);
    if (out.type === 'clasp' || out.type === 'silver') { out.angleOnA = ang.a; out.angleOnB = ang.b; }
    else if (out.type === 'pin') { out.angleOnRing = ang.b; }
    return out;
  });
  const lv = indexLevel({ def: { ...def, custom: true }, seed: 1, attempt: 0, pieces, links });
  lv.solution = solve(lv, 15000);
  return lv;
}

export function validateCustom(S, def) {
  const items = [];
  if (!def.pieces || !def.pieces.length) items.push({ lv: 'err', t: '画板上还没有任何零件' });
  const lv = buildCustomLevel(def, { gapDeg: S.gapDeg || 68 });
  const st0 = newState(lv);
  const free0 = lv.pieces.filter(p => isPieceFree(lv, st0, p.id)).length;
  if (free0 > 0) items.push({ lv: 'warn', t: `开局有 ${free0} 个零件没有任何约束（会直接消失）` });
  const t0 = Date.now(), sol = lv.solution;
  if (!sol) items.push({ lv: 'err', t: '当前布局存在死锁（求解器未找到通关路线）' });
  return { items, solvable: !!sol, steps: sol ? sol.length : 0, solution: sol, ms: Date.now() - t0 };
}

// 关卡搭建器辅助 1：根据当前画板已摆好的零件位置，自动为相邻零件连接 100% 拓扑可解的套扣并设安全初始缺口角
export function autoWireCustom(def, { silverRate = 0.25, gapDeg = 68 } = {}) {
  const pieces = def.pieces.map((p, i) => ({ ...p, id: i }));
  const n = pieces.length;
  if (n < 2) return { ...def, pieces, links: [] };
  const cx = BOARD.x + BOARD.w * 0.5, cy = BOARD.y + BOARD.h * 0.5;

  // 先保留已有的 L 型管道 pin 连接
  const links = [];
  const addedEdge = new Set();
  const ek = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
  for (const p of pieces) {
    if (p.kind !== 'lbar') continue;
    // 找距离管尖最近的 C 环
    const tipX = p.x + Math.cos(p.angle) * (p.shaftLen || 110);
    const tipY = p.y + Math.sin(p.angle) * (p.shaftLen || 110);
    let best = -1, bestD = 1e9;
    for (const q of pieces) {
      if (q.kind !== 'ring') continue;
      const d = Math.hypot(q.x - tipX, q.y - tipY);
      if (d < bestD) { bestD = d; best = q.id; }
    }
    if (best >= 0) {
      p.targetId = best;
      const l = { id: links.length, type: 'pin', bar: p.id, ring: best };
      const ang = linkAnchorAngles(pieces, l);
      links.push({ ...l, angleOnRing: ang.b });
    }
  }

  // 非 L 型管道节点：按从外向内建立剥离序 rank
  const nonBars = pieces.filter(p => p.kind !== 'lbar');
  const order = nonBars.slice().sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy)).map(p => p.id);
  const rank = {}; order.forEach((id, i) => { rank[id] = i; });
  const inClasp = new Array(n).fill(0);

  // 找所有相邻对（距离 <= rA + rB + 38）
  const pairs = [];
  for (let i = 0; i < nonBars.length; i++) {
    for (let j = i + 1; j < nonBars.length; j++) {
      const A = nonBars[i], B = nonBars[j];
      const d = Math.hypot(B.x - A.x, B.y - A.y);
      if (d <= (A.r || 44) + (B.r || 44) + 38) pairs.push([A.id, B.id, d]);
    }
  }
  pairs.sort((a, b) => a[2] - b[2]);

  // 1. 先连非旋转多边形（from = 非旋转件, to = C 环）
  for (const [u, v] of pairs) {
    const A = pieces[u], B = pieces[v];
    if ((A.kind === 'ring') === (B.kind === 'ring')) continue;
    const poly = A.kind !== 'ring' ? u : v;
    const ring = poly === u ? v : u;
    if (addedEdge.has(ek(u, v))) continue;
    addedEdge.add(ek(u, v));
    const l = { id: links.length, type: 'clasp', from: poly, to: ring };
    const ang = linkAnchorAngles(pieces, l);
    links.push({ ...l, angleOnA: ang.a, angleOnB: ang.b });
    inClasp[ring]++;
  }
  // 2. 再连 C 环之间（方向高 rank -> 低 rank，且低 rank 已有向内彩色扣则用银扣）
  for (let k = 0; k < pairs.length; k++) {
    const [u, v] = pairs[k];
    if (pieces[u].kind !== 'ring' || pieces[v].kind !== 'ring') continue;
    if (addedEdge.has(ek(u, v))) continue;
    addedEdge.add(ek(u, v));
    const hi = rank[u] > rank[v] ? u : v, lo = hi === u ? v : u;
    const useSilver = inClasp[lo] > 0 || (k % Math.max(2, Math.round(1 / Math.max(0.05, silverRate))) === 0);
    if (useSilver) {
      const l = { id: links.length, type: 'silver', a: lo, b: hi };
      const ang = linkAnchorAngles(pieces, l);
      links.push({ ...l, angleOnA: ang.a, angleOnB: ang.b });
    } else {
      const l = { id: links.length, type: 'clasp', from: hi, to: lo };
      const ang = linkAnchorAngles(pieces, l);
      links.push({ ...l, angleOnA: ang.a, angleOnB: ang.b });
      inClasp[lo]++;
    }
  }

  // 3. 自动调整所有 C 环初始缺口角：带管道的对准管道，其余避开所有相连套扣
  for (const p of pieces) {
    if (p.kind !== 'ring') continue;
    const pin = links.find(l => l.type === 'pin' && l.ring === p.id);
    if (pin) { p.angle = normAng(pin.angleOnRing); continue; }
    const blocked = [];
    for (const l of links) {
      if (l.type === 'clasp' && l.to === p.id) blocked.push(l.angleOnB);
      else if (l.type === 'clasp' && l.from === p.id) blocked.push(l.angleOnA);
      else if (l.type === 'silver' && l.a === p.id) blocked.push(l.angleOnA);
      else if (l.type === 'silver' && l.b === p.id) blocked.push(l.angleOnB);
    }
    let bestA = p.angle || 0, bestClr = -1;
    for (let k = 0; k < 24; k++) {
      const a = normAng((k / 24) * Math.PI * 2);
      let m = Math.PI;
      for (const b of blocked) m = Math.min(m, angDiff(a, b));
      if (m > bestClr) { bestClr = m; bestA = a; }
    }
    p.angle = bestA;
  }
  return { ...def, pieces, links };
}

// 关卡搭建器辅助 2：保留现有拓扑边，自动翻转造成死锁的彩色扣方向 / 转为银扣 / 避开初始缺口，使其立刻 100% 可解
export function fixDeadlocksCustom(def, gapDeg = 68) {
  const pieces = def.pieces.map((p, i) => ({ ...p, id: i }));
  const cx = BOARD.x + BOARD.w * 0.5, cy = BOARD.y + BOARD.h * 0.5;
  const order = pieces.filter(p => p.kind !== 'lbar').sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy)).map(p => p.id);
  const rank = {}; order.forEach((id, i) => { rank[id] = i; });
  const inClasp = new Array(pieces.length).fill(0);
  const links = (def.links || []).map((l0, id) => {
    const l = { ...l0, id };
    if (l.type === 'clasp') {
      const A = pieces[l.from], B = pieces[l.to];
      if (!A || !B) return l;
      if (A.kind === 'ring' && B.kind !== 'ring') {
        // 不可旋转多边形必须做 from，不能做 to
        l.from = B.id; l.to = A.id;
      } else if (A.kind === 'ring' && B.kind === 'ring') {
        if (rank[l.from] < rank[l.to]) { const t = l.from; l.from = l.to; l.to = t; }
        if (inClasp[l.to] > 0) {
          const s = { id, type: 'silver', a: l.to, b: l.from };
          const ang = linkAnchorAngles(pieces, s);
          return { ...s, angleOnA: ang.a, angleOnB: ang.b };
        }
      }
      inClasp[l.to]++;
      const ang = linkAnchorAngles(pieces, l);
      l.angleOnA = ang.a; l.angleOnB = ang.b;
    } else if (l.type === 'silver') {
      const ang = linkAnchorAngles(pieces, l);
      l.angleOnA = ang.a; l.angleOnB = ang.b;
    } else if (l.type === 'pin') {
      const ang = linkAnchorAngles(pieces, l);
      l.angleOnRing = ang.b;
    }
    return l;
  });
  // 安全缺口角（避免开局直接脱扣）
  for (const p of pieces) {
    if (p.kind !== 'ring') continue;
    const pin = links.find(l => l.type === 'pin' && l.ring === p.id);
    if (pin) { p.angle = normAng(pin.angleOnRing); continue; }
    const blocked = [];
    for (const l of links) {
      if (l.type === 'clasp' && l.to === p.id) blocked.push(l.angleOnB);
      else if (l.type === 'clasp' && l.from === p.id) blocked.push(l.angleOnA);
      else if (l.type === 'silver' && l.a === p.id) blocked.push(l.angleOnA);
      else if (l.type === 'silver' && l.b === p.id) blocked.push(l.angleOnB);
    }
    if (blocked.some(b => inGap(b, p.angle, (gapDeg || 68) * DEG))) {
      let bestA = p.angle, bestClr = -1;
      for (let k = 0; k < 24; k++) {
        const a = normAng((k / 24) * Math.PI * 2);
        let m = Math.PI;
        for (const b of blocked) m = Math.min(m, angDiff(a, b));
        if (m > bestClr) { bestClr = m; bestA = a; }
      }
      p.angle = bestA;
    }
  }
  return { ...def, pieces, links };
}

export function levelDef(S, n) {
  if (n >= CUSTOM_DRAFT_N) { const d = customDefFor(n); if (d) return { ...d, id: n, custom: true }; }
  if (!S.customLevel) { const d = LEVELS[(n - 1) % LEVELS.length]; return { ...d, id: n }; }
  const count = Math.max(4, Math.min(54, S.customCount || 18));
  const dense = count >= 32;
  const cols = count <= 9 ? 3 : count <= 20 ? 4 : count <= 31 ? 5 : count <= 49 ? 6 : 7;
  const rows = dense ? (count <= 45 ? 9 : 10) : Math.min(7, Math.max(3, Math.ceil(count / cols) + 1));
  const r = count <= 10 ? 52 : count <= 20 ? 45 : count <= 30 ? 42 : count <= 44 ? 40 : count <= 49 ? 39 : 37;
  return {
    id: n, name: '自定义盘', dense, cols, rows, count, r,
    closed: S.customClosed ?? 2, tri: S.customTri ?? 1, sq: S.customSq ?? 1, lbars: S.customLbars ?? 1,
    lockedBars: dense ? Math.min(2, S.customLbars ?? 1) : 0,
    maxDeg: dense ? 4 : 3,
    silverRate: S.customSilverRate ?? 0.24, time: S.levelTime || 143, hint: '',
  };
}

export function makeLevel(S, n) {
  const def = levelDef(S, n);
  return buildLevel(def, (S.seed || 1) + n * 31, { gapDeg: S.gapDeg || 68 });
}
