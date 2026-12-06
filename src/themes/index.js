// 主题注册表：一个主题 = 默认外观覆写（parchment = 参考视频暖木羊皮纸风，默认）
export const THEMES = {
  parchment: { id: 'parchment', name: '暖木羊皮（参考视频，默认）', defaults: {} },
  blueprint: {
    id: 'blueprint', name: '工程蓝图',
    defaults: {
      woodTop: '#1c2b4a', woodBot: '#131f38', boardBg1: '#1d3763', boardBg2: '#183058', boardBorder: '#4c79bd',
      col_red: '#ff5268', col_orange: '#ff9c38', col_yellow: '#ffe44d', col_green: '#4be36f', col_cyan: '#32e6ff', col_blue: '#5a9eff', col_purple: '#b97aff',
    },
  },
  candy: {
    id: 'candy', name: '糖果手账',
    defaults: {
      woodTop: '#f097b7', woodBot: '#d97398', boardBg1: '#fff4f8', boardBg2: '#ffe6f0', boardBorder: '#f2b8cc',
      col_red: '#ff5a82', col_orange: '#ffab5e', col_yellow: '#ffe55c', col_green: '#6be08c', col_cyan: '#59e0e8', col_blue: '#6aaeff', col_purple: '#b680ff',
    },
  },
};

export const THEME_KEYS = [
  ...new Set([
    ...Object.keys(THEMES.blueprint.defaults),
    ...Object.keys(THEMES.candy.defaults),
  ]),
];

export function themeDefaults(DEFAULTS, id) {
  const base = {};
  for (const k of THEME_KEYS) base[k] = DEFAULTS[k];
  return { ...base, ...((THEMES[id] || THEMES.parchment).defaults) };
}
