// Playwright 端到端验证：参考视频 1:1 第 1 关渲染、交互、道具、自动通关（含 44 零件第 1 关）、AE 导出、8 渠道 H5 导出
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const shotDir = process.env.SHOT_DIR || '';

function findChrome() {
  const cands = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const p of cands) if (fs.existsSync(p)) return p;
  return undefined;
}

const server = http.createServer((req, res) => {
  const fp = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { 'Content-Type': fp.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } else { res.writeHead(404); res.end('Not found'); }
});

let pass = 0, fail = 0;
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); c ? pass++ : fail++; };

await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--no-sandbox', '--disable-gpu-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 920 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__app && !!window.__app.G, null, { timeout: 10000 });
  await page.waitForTimeout(500);

  // 1. 初始加载第 1 关（参考视频 1:1 复刻，44 零件 / 45 扣）
  const initInfo = await page.evaluate(() => ({
    n: __app.G.n,
    pieces: __app.LV.pieces.length,
    links: __app.LV.links.length,
    panelRows: document.querySelectorAll('#panelBody .row').length,
  }));
  check(initInfo.n === 1 && initInfo.pieces === 44 && initInfo.links === 45, `初始加载第 1 关（参考视频 1:1：${initInfo.pieces} 零件 / ${initInfo.links} 扣，面板 ${initInfo.panelRows} 项设置）`);

  if (shotDir) {
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({ path: path.join(shotDir, 'editor_L1.png') });
    await page.locator('#stage').screenshot({ path: path.join(shotDir, 'stage_L1.png') });
  }

  // 1b. 验证「管道不可点击就自动消除」与「必须手动拖动管道才能抽离」
  {
    const box = await page.locator('#stage').boundingBox();
    const barPt = await page.evaluate(() => {
      const p = __app.LV.pieces.find(x => x.kind === 'lbar' && x.dir === 'left');
      return { id: p.id, nx: p.x / 720, ny: p.y / 1600 };
    });
    const sx = box.x + barPt.nx * box.width, sy = box.y + barPt.ny * box.height;
    // 单击管道：不应消除！
    await page.mouse.click(sx, sy);
    await page.waitForTimeout(180);
    const stillThereAfterClick = await page.evaluate(id => __app.ST.present[id], barPt.id);
    check(stillThereAfterClick === true, '单击 L 型管道不会自动弹出消除');

    // 手动向左拖动管道（超过 62px 阈值）：应顺利抽离消除！
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(sx - (box.width * 0.14) * (i / 8), sy);
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    await page.waitForTimeout(160);
    const pulledByDrag = await page.evaluate(id => !__app.ST.present[id], barPt.id);
    check(pulledByDrag === true, '手动按住向左拖动 L 型管道可顺利抽离消除');
  }

  // 1c. 验证「单击圆环不会自动旋转消除」且「套扣与母环一体，目标环离开后套扣保留在母环上」
  {
    const box = await page.locator('#stage').boundingBox();
    // 挑一个可自由旋转的圆环（如 p0），单击它不应自动消除
    const ringPt = await page.evaluate(() => {
      const p = __app.LV.pieces[0];
      return { id: p.id, nx: p.x / 720, ny: p.y / 1600, ang0: __app.ST.angles[p.id] };
    });
    await page.mouse.click(box.x + ringPt.nx * box.width, box.y + ringPt.ny * box.height);
    await page.waitForTimeout(160);
    const afterClick = await page.evaluate(id => ({ present: __app.ST.present[id], ang: __app.ST.angles[id] }), ringPt.id);
    check(afterClick.present && Math.abs(afterClick.ang - ringPt.ang0) < 0.01, '单击圆环不会自动旋转或自动消除（纯手动拖动模式）');

    // 消除 p0 后，焊在母环 p6 上指向 p0 的橙色套扣（link 0）必须标记 detached 但 NOT broken，继续留在母环 p6 上一体旋转！
    await page.evaluate(() => __app.eliminatePiece(0));
    await page.waitForTimeout(120);
    const claspSt = await page.evaluate(() => {
      const lk = __app.LV.links.find(l => l.type === 'clasp' && l.from === 6 && l.to === 0);
      return { detached: __app.ST.claspDetached[lk.id], broken: __app.ST.broken[lk.id], parentPresent: __app.ST.present[6] };
    });
    check(claspSt.parentPresent && claspSt.detached && !claspSt.broken, '目标环离开后，彩色套扣保持焊在母环上（一体随环转动，不消失）');
    await page.evaluate(() => __app.newGame(true, 1));
    await page.waitForTimeout(120);
  }

  // 2. 测试提示 & 消除道具
  const hintOk = await page.evaluate(() => __app.triggerHint());
  check(hintOk && await page.evaluate(() => !!__app.G.hint), '提示道具成功高亮下一步操作');
  const beforeElim = await page.evaluate(() => __app.ST.present.filter(Boolean).length);
  await page.evaluate(() => __app.eliminatePiece(0));
  await page.waitForTimeout(160);
  const afterElim = await page.evaluate(() => __app.ST.present.filter(Boolean).length);
  check(afterElim < beforeElim, `消除道具移除零件 (${beforeElim} → ${afterElim})`);

  // 2b. 遍历并截图全部 10 关极难高密度关卡（第 2~11 关），验证高密度无报错加载
  {
    const stats = [];
    for (let lvN = 2; lvN <= 11; lvN++) {
      const info = await page.evaluate(n => {
        __app.newGame(true, n);
        return {
          n,
          name: __app.LV.def.name,
          pieces: __app.LV.pieces.length,
          pipes: __app.LV.pieces.filter(p => p.kind === 'lbar').length,
          links: __app.LV.links.length,
        };
      }, lvN);
      await page.waitForTimeout(80);
      stats.push(info);
      if (shotDir) {
        await page.locator('#stage').screenshot({ path: path.join(shotDir, `stage_L${String(lvN).padStart(2, '0')}.png`) });
      }
    }
    const allDense = stats.every(s => s.pieces >= 42 && s.links >= 55 && s.pipes >= 4);
    check(allDense, `10 关极难高密度关卡（L2~L11）全部加载正常（零件 ${stats[0].pieces}~${stats[stats.length - 1].pieces} 件，管道 ${stats[0].pipes}~${stats[stats.length - 1].pipes} 根，套扣 ${Math.min(...stats.map(s => s.links))}~${Math.max(...stats.map(s => s.links))} 个）`);

    // 2c. 回归验证第 8 关右侧双扣黄环（红框同款）：把缺口转到两扣中点（~150°）绝不可同时双扣穿模逃逸！
    const l8NoCheat = await page.evaluate(async () => {
      __app.newGame(true, 8);
      // 找到有两个相邻入扣（夹角 ~60°）且无出扣的可旋转黄环（即第 8 关右侧红框中的环）
      const cand = __app.LV.pieces.find(p => {
        if (p.kind !== 'ring' || p.x < 600) return false;
        const ins = __app.LV.links.filter(l => l.type === 'clasp' && l.to === p.id);
        const outs = __app.LV.links.filter(l => l.type === 'clasp' && l.from === p.id);
        return ins.length === 2 && outs.length === 0;
      });
      if (!cand) return { ok: false, reason: 'no cand' };
      const ins = __app.LV.links.filter(l => l.type === 'clasp' && l.to === cand.id);
      const mid = Math.atan2(
        Math.sin(ins[0].angleOnB) + Math.sin(ins[1].angleOnB),
        Math.cos(ins[0].angleOnB) + Math.cos(ins[1].angleOnB)
      );
      await __app.rotateRingTo(cand.id, mid, false);
      return { ok: __app.ST.present[cand.id] === true, id: cand.id };
    });
    check(l8NoCheat.ok, `第 8 关双扣黄环（P${l8NoCheat.id}）转到两扣中间不会穿模双脱逃逸`);
  }

  // 3. 第 2 关（极难01 · 铁壁密阵）开 AE 记录 + 极速自动通关到「恭喜通关」弹窗
  await page.evaluate(() => {
    __app.setSetting('autoSpeed', 8.0);
    __app.setSetting('autoDragGesture', false);
    __app.setSetting('moveMin', 25); __app.setSetting('moveMax', 35);
    __app.setSetting('delayMin', 0); __app.setSetting('delayMax', 5);
    __app.setSetting('autoNext', false);
    __app.setSetting('rotateMs', 45);
    __app.setSetting('escapeMs', 160);
    __app.setSetting('handImage', '');
    __app.newGame(true, 2);
    __app.aeStart();
    __app.autoSolve();
  });
  await page.waitForFunction(() => __app.G.panel === 'win', null, { timeout: 45000 });
  await page.waitForTimeout(500);
  check(await page.evaluate(() => __app.G.cleared && __app.G.panel === 'win'), '第 2 关（极难01）自动通关成功弹出「恭喜通关」面板');

  if (shotDir) {
    await page.locator('#stage').screenshot({ path: path.join(shotDir, 'stage_win.png') });
  }

  // 4. AE 导出验证
  const aeRes = await page.evaluate(() => __app.aeStopAndExport());
  check(aeRes && aeRes.size > 5000 && aeRes.stats.layers >= 8, `AE 工程导出成功 (${aeRes ? (aeRes.size / 1024).toFixed(1) + 'KB, ' + aeRes.stats.layers + ' 图层' : 'null'})`);

  // 5. 8 渠道 H5 试玩包导出验证
  const h5Res = await page.evaluate(() => __app.exportH5Zip());
  check(h5Res && h5Res.formats.length === 8 && h5Res.sizes.facebook < 2 * 1048576, `H5 8 渠道导出成功（Facebook 单文件 ${(h5Res.sizes.facebook / 1024).toFixed(0)} KB ≤ 2MB，ZIP ${(h5Res.totalBytes / 1024).toFixed(0)} KB）`);

  // 6. 关卡搭建器重构验证（选中零件显示旋转手柄 + 开启解序编号 + 智能连扣 + 截图）
  await page.evaluate(() => __app.BUILDER.open());
  await page.waitForTimeout(350);
  check(await page.evaluate(() => __app.BUILDER.isOpen() && !!document.getElementById('ru-canvas')), '重构后工作室级关卡搭建器正常打开');
  // 点选画布上第一个零件 + 开启「显示解序」并截图
  await page.evaluate(() => {
    const btnOrder = [...document.querySelectorAll('.ru-cbar button')].find(b => b.textContent.includes('显示解序'));
    if (btnOrder) btnOrder.click();
  });
  await page.waitForTimeout(300);
  {
    const cbox = await page.locator('#ru-canvas').boundingBox();
    const p0 = await page.evaluate(() => { const p = __app.BUILDER.def.pieces[0]; return { nx: (p.x - 16) / 688, ny: (p.y - 358) / 928 }; });
    await page.mouse.click(cbox.x + p0.nx * cbox.width, cbox.y + p0.ny * cbox.height);
    await page.waitForTimeout(250);
    if (shotDir) await page.screenshot({ path: path.join(shotDir, 'builder_v2.png') });
    // 测试「智能连扣(保可解)」
    await page.evaluate(() => {
      const btnWire = [...document.querySelectorAll('.ru-cbar button')].find(b => b.textContent.includes('智能连扣'));
      if (btnWire) btnWire.click();
    });
    await page.waitForTimeout(350);
    const footText = await page.evaluate(() => document.querySelector('.ru-foot')?.textContent || '');
    check(footText.includes('零件') && footText.includes('可解'), '关卡搭建器「智能连扣(保可解)」自动连扣并通过可解性校验');
  }

  // 7. 重开第 1 关（44 零件参考视频盘）并用求解器验证极速自动全盘清空（含双 L 型插销、双三角、双方块、双端银扣）
  await page.evaluate(() => {
    __app.BUILDER.close();
    __app.setSetting('autoSpeed', 6.0);
    __app.setSetting('autoDragGesture', false);
    __app.setSetting('moveMin', 50); __app.setSetting('moveMax', 60);
    __app.setSetting('delayMin', 0); __app.setSetting('delayMax', 10);
    __app.setSetting('rotateMs', 60);
    __app.newGame(true, 1);
    __app.autoSolve();
  });
  await page.waitForFunction(() => __app.G.cleared && __app.ST.present.every(x => !x), null, { timeout: 45000 });
  check(await page.evaluate(() => __app.G.cleared && __app.ST.present.every(x => !x)), '第 1 关（44 零件参考视频 1:1 复刻盘）自动通关清空全盘！');

  check(errors.length === 0, '零控制台/页面报错' + (errors.length ? ': ' + errors.join(' | ') : ''));
} finally {
  await browser.close();
  server.close();
}

console.log(`run-test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
