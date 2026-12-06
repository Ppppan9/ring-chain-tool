// 核心逻辑测试（纯 Node）：验证第 1 关（视频复刻）+ 10 关极难满屏关（第 2~11 关）全部高密度、零死锁、100% 可解
import {
  LEVELS, makeLevel, newState, cloneState,
  applyRotate, applyPullBar, applyEliminate,
  isPieceFree, inGap, solve,
} from '../src/core.js';

let pass = 0, fail = 0;
const check = (c, m) => { if (!c) { fail++; console.log('FAIL:', m); } else pass++; };
const t0 = Date.now();
const S0 = { seed: 20261206, gapDeg: 68, customLevel: false };

console.log(`Testing all ${LEVELS.length} built-in levels...`);
for (let n = 1; n <= LEVELS.length; n++) {
  const lv = makeLevel(S0, n);
  const st = newState(lv);
  const bars = lv.pieces.filter(p => p.kind === 'lbar').length;
  const polys = lv.pieces.filter(p => p.kind === 'triangle' || p.kind === 'square' || p.kind === 'closed').length;
  const silvers = lv.links.filter(l => l.type === 'silver').length;
  check(lv.pieces.length >= 40, `L${n} (${lv.def.name}) 极密零件数=${lv.pieces.length} ≥ 40`);
  check(lv.links.length >= 45, `L${n} 极密套扣数=${lv.links.length} ≥ 45`);
  if (n >= 2) check(bars >= 3, `L${n} 多管道数=${bars} ≥ 3`);
  check(lv.pieces.every(p => !isPieceFree(lv, st, p.id)), `L${n} 开局无提前自由零件`);

  // 物理防穿模不变量：任意一个 C 环旋转到 0°~359° 任意角度，单缺口绝不能同时覆盖两个及以上不同套扣/银扣/插销！
  let dualReleaseBug = false;
  for (const p of lv.pieces) {
    if (p.kind !== 'ring') continue;
    const angs = [];
    for (const lk of lv.links) {
      if (lk.type === 'clasp' && lk.to === p.id) angs.push({ a: lk.angleOnB, tol: 0 });
      else if (lk.type === 'silver' && lk.a === p.id) angs.push({ a: lk.angleOnA, tol: 0 });
      else if (lk.type === 'silver' && lk.b === p.id) angs.push({ a: lk.angleOnB, tol: 0 });
      else if (lk.type === 'pin' && lk.ring === p.id) angs.push({ a: lk.angleOnRing, tol: 0.05 });
    }
    if (angs.length < 2) continue;
    for (let deg = 0; deg < 360; deg += 2) {
      const g = (deg - 180) * Math.PI / 180;
      let hit = 0;
      for (const x of angs) if (inGap(x.a, g, p.gap, x.tol)) hit++;
      if (hit >= 2) { dualReleaseBug = true; break; }
    }
    if (dualReleaseBug) break;
  }
  check(!dualReleaseBug, `L${n} 360° 物理校验：单缺口绝不同时释放两个相邻扣（防双扣穿模逃逸）`);

  const plan = solve(lv, 25000, st);
  check(plan && plan.length >= 30, `L${n} 求解器完整解 (${plan ? plan.length : 0} 步)`);

  if (plan) {
    const s = cloneState(st);
    let okAll = true, won = false;
    for (const act of plan) {
      const r = act.type === 'pull' ? applyPullBar(lv, s, act.id) : applyRotate(lv, s, act.id, act.angle);
      if (!r.ok) { okAll = false; break; }
      if (r.events.some(e => e.t === 'win')) won = true;
    }
    check(okAll && won && s.over === 'win' && s.present.every(x => !x), `L${n} 沿解法全盘清空 (${s.cleared}/${lv.pieces.length})`);
    console.log(`  L${String(n).padStart(2)} ${lv.def.name}: ${lv.pieces.length} 件 (${bars} 管道, ${polys} 异形/闭环), ${lv.links.length} 扣 (${silvers} 银扣), 最优解 ${plan.length} 步`);
  }
}

// 确定性验证：连续随机种子
for (let seed = 1; seed <= 5; seed++) {
  for (let n = 2; n <= 11; n++) {
    const S = { seed: seed * 19 + 7, gapDeg: 68, customLevel: false };
    const a = makeLevel(S, n), b = makeLevel(S, n);
    check(JSON.stringify(a.pieces) === JSON.stringify(b.pieces) && JSON.stringify(a.links) === JSON.stringify(b.links), `确定性 seed=${seed} L${n}`);
    check(a.solution && a.solution.length > 0, `可解 seed=${seed} L${n}`);
  }
}

// 消除道具破局
{
  const lv = makeLevel(S0, 5);
  const st = newState(lv);
  const locked = lv.pieces.find(p => p.kind === 'triangle' || p.kind === 'square' || p.kind === 'closed');
  if (locked) {
    const r = applyEliminate(lv, st, locked.id);
    check(r.ok && !st.present[locked.id], '消除道具可强制移除极难关锁定多边形');
    check(solve(lv, 25000, st) !== null, '消除后剩余盘面依然可解');
  }
}

console.log(`logic-test: ${pass} passed, ${fail} failed (${Date.now() - t0}ms)`);
process.exit(fail ? 1 : 0);
