import { DEFAULT_HAND } from './default_hand.js';
import { h5DeviceSelectOptions } from './h5/index.js';

// 所有可调参数：默认值 1:1 对齐参考视频（第 1 关 = 44 零件视频复刻盘，纯净无多余飘字与火花，所有买量增强项均可在面板一键开启）
export const SETTINGS_VERSION = 3;
export const DEFAULTS = {
  theme: 'parchment', themeStore: {}, settingsVersion: SETTINGS_VERSION,
  // 关卡 / 玩法规则
  startLevel: 1, seed: 20261206, customLevel: false,
  customCount: 24, customClosed: 2, customTri: 2, customSq: 2, customLbars: 2, customSilverRate: 0.24,
  gapDeg: 68, snapDeg: 14, barPullDist: 62, levelTime: 143, timerEnabled: true, tapToRotate: false, dragToRotate: true,
  showHints: false, tutorialPulse: false,
  winPanel: true, autoNext: true, endAfterLevels: 5,
  comboWords: '漂亮!,丝滑!,连消!,太强了!', comboEvery: 0, showScorePop: false,
  // 零件外观
  ringThickness: 13, ringGloss: 0.78, ringShadow: 0.24, claspScale: 1.0,
  col_red: '#e62e3d', col_orange: '#f29b1d', col_yellow: '#e6e025', col_green: '#38d13b', col_teal: '#14c986', col_cyan: '#17d4eb', col_blue: '#1f87e8', col_purple: '#9b3ee8',
  hintGlowColor: '#ffd426',
  // 棋盘 / HUD 界面
  woodTop: '#b58756', woodBot: '#9e7042', boardBg1: '#f5e7c2', boardBg2: '#efe0b7', boardBorder: '#b59260',
  hudShow: true, showBoosters: true, showPins: true, showTimer: true, showWechatCapsule: true,
  winTitle: '恭喜通关', winNextBtn: '下一关', winTripleBtn: '三倍领取',
  failTitle: '时间到啦', failBtn: '重新挑战',
  // 动画（严格对齐参考视频 0.72s 平滑滑出淡出）
  rotateMs: 210, escapeMs: 720, escapeDist: 118, barSlideMs: 420, shakeMs: 200, popupMs: 1100,
  // 粒子
  confettiCount: 90, sparkCount: 12, particleSize: 1.0, confettiOnWin: true, sparkOnFree: false,
  // 音效
  sfxMute: false, sfxVolume: 0.8,
  sfxTap: true, sfxTapVol: 1, sfxRotate: true, sfxRotateVol: 1, sfxBreak: true, sfxBreakVol: 1,
  sfxFree: true, sfxFreeVol: 1, sfxBar: true, sfxBarVol: 1, sfxLock: true, sfxLockVol: 1,
  sfxCombo: true, sfxComboVol: 1, sfxHint: true, sfxHintVol: 1, sfxWin: true, sfxWinVol: 1, sfxFail: true, sfxFailVol: 1,
  // 手指 / 自动通关
  autoSpeed: 1.0, moveMin: 220, moveMax: 420, delayMin: 100, delayMax: 240, thinkChance: 0.06, thinkMax: 500,
  jitter: 5, curve: 0.14, autoDragGesture: true, showTouchDot: true,
  handSize: 0.38, handAnchorX: 0.22039473684210525, handAnchorY: 0.03667763157894737, handRotation: 6, handFlip: false, handImage: DEFAULT_HAND,
  pressDepth: 0.08, pressEnabled: true, tapRipple: false, rippleColor: '#ffffff', rippleSize: 0.06, rippleWidth: 3, rippleDuration: 320,
  manualHand: false, hideCursor: false,
  // 录制
  recRes: '720x1600', recFps: 30, recFormat: 'auto', recBitrate: 8, autoRec: false, autoStop: true, tailSec: 2.0,
  // 导出 AE 工程
  aeWithRec: true, aeFps: 30, aeSize: 'canvas', aeSampling: 'reduce', aeNames: 'zh', aeAudio: 'both', aeSaveAep: true, aeParticles: 'layers',
  // 导出 H5 试玩广告
  h5Format: 'applovin,facebook,google,mintegral,moloco,tiktok,unity,generic', h5Orientation: '1', h5Device: 'adaptive', h5DeviceW: 390, h5DeviceH: 844,
  h5CtaText: '立即下载', h5StoreUrl: 'https://play.google.com/store/apps/details?id=com.example.ringuntangle', h5GameName: '解环大师', h5Icon: '', h5MaxMb: 5, h5AutoPlay: false,
  // 结束页
  endCard: true, endCardHand: false, endDelay: 900, endTitle: '一环套一环', endButton: '立即下载', endBg1: '#b58756', endBg2: '#f5e7c2', endBtnColor: '#3cc23c', endTitleColor: '#ffd54a', endIcon: '',
};

const C = (k, label, extra = {}) => ({ k, label, type: 'color', ...extra });
const R = (k, label, min, max, step, extra = {}) => ({ k, label, type: 'range', min, max, step, ...extra });
const B = (k, label, extra = {}) => ({ k, label, type: 'checkbox', ...extra });
const SW = (k, label, extra = {}) => ({ k, label, type: 'switch', ...extra });
const T = (k, label, extra = {}) => ({ k, label, type: 'text', ...extra });
const S = (k, label, options, extra = {}) => ({ k, label, type: 'select', options, ...extra });
const F = (k, label, extra = {}) => ({ k, label, type: 'file', ...extra });

export const SCHEMA = [
  { group: '主题', open: true, items: [
    S('theme', '界面主题', [['parchment', '暖木羊皮（参考视频，默认）'], ['blueprint', '工程蓝图'], ['candy', '糖果手账']]),
    { k: '_resetTheme', label: '恢复当前主题默认外观', type: 'button', text: '↺ 恢复主题外观', action: 'resetTheme' },
  ]},
  { group: '关卡 / 玩法规则', open: true, items: [
    R('startLevel', '起始关卡(1=视频复刻, 2~11=极难10关)', 1, 11, 1, { kind: 'regen' }),
    { k: 'seed', label: '随机种子（第2~11关有效）', type: 'number', kind: 'regen' },
    B('customLevel', '使用自定义随机盘参数', { kind: 'regen' }),
    R('customCount', '自定义：零件总数', 8, 54, 1, { kind: 'regen' }),
    R('customClosed', '自定义：闭口圆环数', 0, 6, 1, { kind: 'regen' }),
    R('customTri', '自定义：三角形数', 0, 5, 1, { kind: 'regen' }),
    R('customSq', '自定义：方块数', 0, 5, 1, { kind: 'regen' }),
    R('customLbars', '自定义：L型管道数', 0, 6, 1, { kind: 'regen' }),
    R('customSilverRate', '自定义：银色双扣比例', 0, 0.7, 0.02, { kind: 'regen' }),
    R('gapDeg', '圆环缺口角度(度)', 48, 96, 2, { kind: 'regen' }),
    R('snapDeg', '拖动旋转吸附范围(度)', 0, 30, 1),
    R('barPullDist', '管道拖出触发消除距离(px)', 30, 120, 2),
    B('tapToRotate', '辅助：允许单击自动转环（默认关，纯手动拖动）'),
    B('dragToRotate', '手动拖动圆环 1:1 旋转'),
    B('timerEnabled', '启用炸弹倒计时条'),
    R('levelTime', '自定义倒计时(秒)', 30, 300, 5),
    B('showHints', '显示教学/操作提示气泡（视频默认关）'),
    B('tutorialPulse', '开局高亮首个可操作环'),
    B('winPanel', '通关弹「恭喜通关」结算面板'),
    B('autoNext', '自动通关时自动点「下一关」'),
    R('endAfterLevels', '通关第几关后展示结束页(0=不展示)', 0, 11, 1),
    T('comboWords', '连消赞美词（逗号分隔）'),
    R('comboEvery', '每隔几次消除飘赞美词(0=关闭，视频默认)', 0, 8, 1),
    B('showScorePop', '消除时飘 +1 提示（视频默认关）'),
  ]},
  { group: '零件外观', items: [
    R('ringThickness', '环体粗细(px)', 8, 18, 0.5, { kind: 'art' }),
    R('ringGloss', '塑料高光强度', 0, 1, 0.05, { kind: 'art' }),
    R('ringShadow', '投影深度', 0, 0.6, 0.02, { kind: 'art' }),
    R('claspScale', '套扣大小比例', 0.7, 1.4, 0.05, { kind: 'art' }),
    C('col_red', '红色环', { kind: 'art' }), C('col_orange', '橙色环', { kind: 'art' }),
    C('col_yellow', '黄色环', { kind: 'art' }), C('col_green', '绿色环', { kind: 'art' }),
    C('col_teal', '碧绿环', { kind: 'art' }), C('col_cyan', '青色环', { kind: 'art' }),
    C('col_blue', '蓝色环', { kind: 'art' }), C('col_purple', '紫色环', { kind: 'art' }),
    C('hintGlowColor', '提示高亮光圈色'),
  ]},
  { group: '棋盘 / 界面', items: [
    C('woodTop', '木质顶栏色(上)', { kind: 'art' }), C('woodBot', '木质顶栏色(下)', { kind: 'art' }),
    C('boardBg1', '纸板浅格色', { kind: 'art' }), C('boardBg2', '纸板深格色', { kind: 'art' }),
    C('boardBorder', '纸板边框色', { kind: 'art' }),
    B('hudShow', '显示顶栏 HUD'), B('showTimer', '显示炸弹倒计时与闪电体力条'),
    B('showWechatCapsule', '显示右上角小游戏胶囊（参考视频同款）'),
    B('showPins', '显示纸板顶部图钉', { kind: 'art' }), B('showBoosters', '显示底部三金色按钮'),
    T('winTitle', '通关标题', { kind: 'art' }), T('winNextBtn', '下一关按钮', { kind: 'art' }), T('winTripleBtn', '三倍按钮', { kind: 'art' }),
    T('failTitle', '超时标题', { kind: 'art' }), T('failBtn', '重试按钮', { kind: 'art' }),
  ]},
  { group: '动画 / 粒子', items: [
    R('rotateMs', '点击旋转时长(ms)', 80, 600, 10),
    R('escapeMs', '解环滑出淡出时长(ms，视频≈720)', 200, 1400, 20),
    R('escapeDist', '解环滑出距离(px)', 40, 240, 5),
    R('barSlideMs', 'L型插销抽出时长(ms)', 150, 800, 10),
    R('shakeMs', '锁定微抖时长(ms)', 80, 450, 10),
    R('confettiCount', '通关彩带/彩纸数量', 0, 200, 5),
    R('sparkCount', '解环闪光粒子数', 0, 30, 1),
    R('particleSize', '粒子大小倍数', 0.4, 2.5, 0.05),
    B('sparkOnFree', '解环时爆闪光粒子（视频默认关）'),
    B('confettiOnWin', '通关时漫天彩带飘带'),
  ]},
  { group: '音效', items: [
    B('sfxMute', '静音'), R('sfxVolume', '总音量', 0, 1.5, 0.02),
    B('sfxTap', '点击'), R('sfxTapVol', '点击音量', 0, 2, 0.05),
    B('sfxRotate', '旋转棘轮'), R('sfxRotateVol', '旋转音量', 0, 2, 0.05),
    B('sfxBreak', '断银扣'), R('sfxBreakVol', '断银扣音量', 0, 2, 0.05),
    B('sfxFree', '解环滑出'), R('sfxFreeVol', '解环音量', 0, 2, 0.05),
    B('sfxBar', '抽插销'), R('sfxBarVol', '插销音量', 0, 2, 0.05),
    B('sfxLock', '卡住碰撞'), R('sfxLockVol', '卡住音量', 0, 2, 0.05),
    B('sfxWin', '通关号角'), R('sfxWinVol', '通关音量', 0, 2, 0.05),
    { k: '_sfxTest', label: '试听全部音效', type: 'button', text: '▶ 试听' },
  ]},
  { group: '手指 / 自动通关', open: true, items: [
    R('autoSpeed', '整体演示倍率', 0.25, 6, 0.05),
    R('moveMin', '手指移动最小(ms)', 60, 1500, 10), R('moveMax', '手指移动最大(ms)', 80, 2200, 10),
    R('delayMin', '操作间隔最小(ms)', 0, 1500, 10), R('delayMax', '操作间隔最大(ms)', 20, 2500, 10),
    R('thinkChance', '思考停顿概率', 0, 0.5, 0.01), R('thinkMax', '思考最长(ms)', 100, 2500, 50),
    R('jitter', '落点抖动(px)', 0, 30, 1), R('curve', '移动路径弧度', 0, 0.5, 0.01),
    B('autoDragGesture', '自动通关时沿圆弧真实拖动转环'),
    B('showTouchDot', '显示白色半透触控白点（参考视频同款）'),
    R('handSize', '手指大小(画宽比)', 0.1, 0.9, 0.01),
    R('handAnchorX', '指尖锚点 X', 0, 1, 0.005), R('handAnchorY', '指尖锚点 Y', 0, 1, 0.005),
    R('handRotation', '手指角度(度)', -60, 60, 1), B('handFlip', '手指水平翻转'),
    F('handImage', '上传手指图片(透明PNG，清除后仅显示白点)'),
    R('pressDepth', '按压幅度', 0, 0.3, 0.01), B('pressEnabled', '按下缩放效果'),
    B('tapRipple', '显示扩散波纹圈'), C('rippleColor', '波纹颜色'),
    R('rippleSize', '波纹大小', 0.02, 0.2, 0.005), R('rippleWidth', '波纹线宽', 1, 12, 0.5), R('rippleDuration', '波纹时长(ms)', 100, 1000, 10),
    B('manualHand', '手动游玩时手指跟随鼠标'), B('hideCursor', '手指出现时隐藏系统光标'),
  ]},
  { group: '录制', open: true, items: [
    S('recRes', '输出分辨率', [['360x800', '360×800'], ['540x1200', '540×1200'], ['720x1600', '720×1600（高清）'], ['1080x2400', '1080×2400']], { kind: 'res' }),
    S('recFps', '帧率', [[24, '24'], [30, '30'], [60, '60']], { num: true }),
    S('recFormat', '格式', [['auto', '自动(优先 MP4)'], ['mp4', 'MP4'], ['webm', 'WebM']]),
    R('recBitrate', '码率(Mbps)', 1, 30, 0.5),
    B('autoRec', '自动通关开始时自动录制'), B('autoStop', '通关后自动停止录制并下载'), R('tailSec', '通关后延录(秒)', 0, 8, 0.1),
  ]},
  { group: '导出 AE 工程', open: true, items: [
    { k: '_aeToggle', label: '记录 AE 纯 2D 原生图层时间轴', type: 'button', action: 'aeToggle', text: '● 开始记录' },
    { k: '_aeExport', label: '重新导出上一次记录', type: 'button', action: 'aeExport', text: '⬇ 导出 ZIP' },
    B('aeWithRec', '录制视频时同步记录 AE 时间轴'),
    S('aeFps', 'AE 合成帧率', [[24, '24'], [25, '25'], [30, '30'], [60, '60']], { num: true }),
    S('aeSize', 'AE 合成尺寸', [['canvas', '同画布分辨率'], ['720x1600', '720×1600'], ['1080x2400', '1080×2400']]),
    S('aeSampling', '关键帧方式', [['reduce', '精简关键帧（误差 <0.3px）'], ['bake', '逐帧烘焙']]),
    S('aeParticles', '彩带/闪光粒子', [['layers', '每个粒子一层'], ['off', '不导出粒子']]),
    S('aeNames', '图层命名', [['zh', '中文'], ['en', 'English']]),
    S('aeAudio', '音频', [['both', '混合音轨 + 逐事件音效层'], ['mixed', '仅混合音轨'], ['events', '仅逐事件音效层'], ['none', '不导出音频']]),
    B('aeSaveAep', '脚本跑完后提示另存为 .aep'),
  ]},
  { group: '导出 H5 试玩广告', open: true, items: [
    { k: '_exportH5', label: '导出自包含 8 渠道 H5 试玩包（无编辑器面板与手指）', type: 'button', action: 'exportH5', text: '⬇ 导出 H5 试玩 ZIP' },
    S('h5Format', '渠道格式', [
      ['applovin,facebook,google,mintegral,moloco,tiktok,unity,generic', '全部 8 渠道'],
      ['tiktok,generic', 'TikTok + Generic'],
      ['applovin', '仅 AppLovin (MRAID)'], ['facebook', '仅 Meta/Facebook (≤2MB)'],
      ['google', '仅 Google Ads'], ['mintegral', '仅 Mintegral'],
      ['moloco', '仅 Moloco'], ['tiktok', '仅 TikTok/Pangle'],
      ['unity', '仅 Unity Ads (MRAID)'], ['generic', '仅 Generic 离线'],
    ]),
    S('h5Orientation', '试玩方向', [['0', '双端 (0)'], ['1', '竖屏 (1)'], ['2', '横屏 (2)']]),
    S('h5Device', '预览机型', h5DeviceSelectOptions()),
    R('h5DeviceW', '预览宽度(px)', 240, 1440, 1), R('h5DeviceH', '预览高度(px)', 400, 2560, 1),
    T('h5CtaText', 'CTA 按钮文案'), T('h5StoreUrl', '应用商店 / 落地页 URL'), T('h5GameName', '游戏名'), F('h5Icon', '应用图标(PNG)'),
    R('h5MaxMb', '体积告警阈值(MB)', 1, 20, 0.5), B('h5AutoPlay', '打开试玩后自动演示'),
  ]},
  { group: '结束页(End Card)', items: [
    B('endCard', '显示结束页'), SW('endCardHand', '结束页显示手指'), R('endDelay', '通关后延迟(ms)', 0, 5000, 50),
    T('endTitle', '标题'), T('endButton', '按钮文字'), C('endBg1', '背景色(上)'), C('endBg2', '背景色(下)'), C('endBtnColor', '按钮颜色'), C('endTitleColor', '标题颜色'), F('endIcon', '应用图标'),
  ]},
];
