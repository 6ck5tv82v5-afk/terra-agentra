// 图层、分类、配色、地名与作物模型参数
export const ORDERS = [null,
  ['软土', 'Mollisols', '#c98a1f', '草原下形成的深厚黑土，有机质高，是帕卢斯麦区的根基'],
  ['火山灰土', 'Andisols', '#b93526', '喀斯喀特火山喷发物发育，疏松、保水、固磷'],
  ['始成土', 'Inceptisols', '#6fae62', '发育较弱的年轻土壤，广布于西部山地'],
  ['新成土', 'Entisols', '#ead6a0', '几乎未分层，常见于沙丘、河滩和陡坡'],
  ['旱成土', 'Aridisols', '#e8875f', '哥伦比亚盆地的干旱土壤，灌溉后产量很高'],
  ['灰土', 'Spodosols', '#5a6fe0', '冷湿针叶林下的酸性淋溶土'],
  ['淋溶土', 'Alfisols', '#35c2a8', '黏粒下移、盐基较高的林草过渡带土壤'],
  ['老成土', 'Ultisols', '#a23f8e', '西南部湿润区强风化、偏酸的土壤'],
  ['有机土', 'Histosols', '#6f5ab0', '沼泽中的泥炭土，碳密度极高'],
  ['变性土', 'Vertisols', '#9aa53a', '富含膨胀黏土，干裂湿胀'],
  ['冻土', 'Gelisols', '#cfe3ea', '含永冻层']];
export const LC = [null];

// 与 pipeline/build.py 的 CDLG 编号一致
[['小麦', '#e2b33c'], ['玉米', '#f0d878'], ['马铃薯', '#c9774a'], ['苜蓿与牧草', '#9fbf4d'], ['豆类与油菜', '#d9e26a'], ['苹果', '#d8433f'], ['葡萄', '#9b5bc0'], ['其他果园', '#ea8f9f'], ['啤酒花', '#3fae86'], ['休耕地', '#a98f63'],
  ['森林', '#2f6b4a'], ['灌丛', '#8f8a5c'], ['草地', '#bfc58a'], ['湿地', '#4f8f8f'], ['建成区', '#c9c4bd'], ['裸地', '#7d6f63'], ['冰雪', '#eef6fa'], ['水体', '#2d6f95'], ['其他作物', '#c7a0d8']].forEach((x, i) => (LC[i + 1] = x)); LC.length = 20;
export const CROPLAND = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 19], ANNUAL = [1, 2, 3, 5, 9, 10, 19];
export const DRAIN = [null, ['过度排水', '#f2d08a'], ['稍过度排水', '#dcb25c'], ['排水良好', '#a8b765'], ['中等良好', '#6fae86'], ['稍差', '#4796a0'], ['差', '#3f72a8'], ['极差', '#54509b']];
export const HYD = [null, ['A 高入渗', '#f0d08a'], ['B 中等入渗', '#a9bf6b'], ['C 慢入渗', '#4fa08f'], ['D 极慢入渗', '#4a62a8'], ['A/D', '#8f7fb5'], ['B/D', '#7568a8'], ['C/D', '#5d5296']];
export const LCC = [null, ['I 几无限制', '#3fae76'], ['II 中等限制', '#86bf5f'], ['III 较重限制', '#cdc451'], ['IV 严重限制', '#e8a541'], ['V 不宜耕（湿）', '#4a90a8'], ['VI 宜牧宜林', '#d9743c'], ['VII 仅限林牧', '#b5483a'], ['VIII 仅作保育', '#6f4a5a']];
export const TEX = [null, ['砂土', '#f3dd9b'], ['壤质砂土', '#e6c274'], ['砂壤土', '#d79c4c'], ['壤土', '#a9824f'], ['粉壤土', '#87a05a'], ['粉土', '#b9cf8b'], ['砂质黏壤土', '#d86f45'], ['黏壤土', '#b34f3b'], ['粉质黏壤土', '#5d8f86'], ['砂黏土', '#a33f63'], ['粉黏土', '#5a6aa8'], ['黏土', '#74407a']];
export const EROC = [['微度 <2', 2], ['轻度 2–5', 5], ['中度 5–11', 11], ['强度 11–25', 25], ['剧烈 >25', 1e9]];
export const TOL = 11; // t/ha·yr，约等于 USDA 5 ton/acre 的容许流失量上限
const R = { // 连续色带
  earth: ['#2a1a12', '#5c3018', '#9b5320', '#d38a2e', '#f1c768', '#fff0c0'], carbon: ['#f0dcae', '#cf9d5a', '#96602f', '#5f3a22', '#35201a', '#1a100f'],
  ph: ['#c8432f', '#e58a4e', '#f0d29a', '#c9cfae', '#6fa6a0', '#3c6e9c'], water: ['#f0dfb4', '#c3c58c', '#74a98e', '#3a8496', '#285a8c', '#1f3468'],
  clay: ['#f4e3b1', '#e3b56b', '#c97d45', '#9d4a3a', '#6b2c40', '#3d1a3c'], hypso: ['#24473d', '#5c7c4c', '#b3a562', '#a8743f', '#8a6a5c', '#f4efe8'],
  slope: ['#1d1814', '#4b3423', '#8c5426', '#d17f2f', '#f2bb5c', '#fff3cf'], fire: ['#2b2a26', '#6d5a34', '#c99a3a', '#e8702a', '#c92a2a', '#ff5a7a'],
  good: ['#3a2320', '#7e3b2c', '#c07a37', '#d9c35a', '#7fbf63', '#2fd08a'], temp: ['#4b6fb0', '#8fb3c9', '#e9dfb8', '#eeb163', '#d96a3b', '#a8322f'] };
export const RAMPS = R;
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function ramp(name, t) { const r = R[name], x = Math.max(0, Math.min(1, t)) * (r.length - 1), i = Math.min(r.length - 2, x | 0), f = x - i, a = hx(r[i]), b = hx(r[i + 1]); return a.map((v, k) => v + (b[k] - v) * f); }
export function lutRamp(name, lo, hi, dec, gamma = 1) { const l = new Uint8Array(1024); for (let b = 1; b < 256; b++) { const c = ramp(name, Math.pow(Math.max(0, (dec(b) - lo) / (hi - lo)), gamma)); l.set([c[0], c[1], c[2], 255], b * 4); } return l; }
export function lutCat(cs, only) { const l = new Uint8Array(1024); cs.forEach((c, i) => { if (!c) return; const v = hx(c.length > 3 ? c[2] : c[1]), k = only && only !== i ? .16 : 1; l.set([v[0] * k, v[1] * k, v[2] * k, 255], i * 4); }); return l; }
export const LAYERS = {
  order: { g: '土壤', name: '土壤类型', sub: '美国土壤系统分类 · 12 土纲', cat: ORDERS, src: 'gNATSGO 2020' },
  texture: { g: '土壤', name: '表层质地', sub: 'USDA 质地三角 · 0–5 cm', cat: TEX, src: 'SoilGrids 2.0' },
  ph: { g: '土壤', name: '酸碱度', sub: 'pH（水）· 0–5 cm', ramp: 'ph', lo: 4.8, hi: 8.2, unit: '', dp: 1, src: 'SoilGrids 2.0' },
  soc: { g: '土壤', name: '有机碳储量', sub: '0–100 cm', ramp: 'carbon', lo: 0, hi: 35, unit: 'kg/m²', dp: 1, src: 'gNATSGO 2020' },
  clay: { g: '土壤', name: '黏粒含量', sub: '0–5 cm', ramp: 'clay', lo: 5, hi: 40, unit: '%', dp: 0, src: 'SoilGrids 2.0' },
  cec: { g: '土壤', name: '保肥能力', sub: '阳离子交换量 · 0–5 cm', ramp: 'earth', lo: 8, hi: 45, unit: 'cmol/kg', dp: 0, src: 'SoilGrids 2.0' },
  aws: { g: '土壤', name: '有效持水量', sub: '0–100 cm', ramp: 'water', lo: 0, hi: 250, unit: 'mm', dp: 0, src: 'gNATSGO 2020' },
  drain: { g: '土壤', name: '排水等级', sub: '主导条件', cat: DRAIN, src: 'gNATSGO 2020' },
  hyd: { g: '土壤', name: '水文组', sub: '入渗与产流', cat: HYD, src: 'gNATSGO 2020' },
  lcc: { g: '利用', name: '土地能力等级', sub: 'USDA 非灌溉 I–VIII', cat: LCC, src: 'gNATSGO 2020' },
  nccpi: { g: '利用', name: '小粒谷物生产力', sub: 'NCCPI 指数', ramp: 'good', lo: 0, hi: .8, unit: '', dp: 2, src: 'gNATSGO 2020' },
  lc: { g: '利用', name: '土地利用', sub: '逐年作物与覆被', cat: LC, src: 'USDA CDL' },
  elev: { g: '环境', name: '海拔', sub: '数字高程', ramp: 'hypso', lo: 0, hi: 3000, unit: 'm', dp: 0, src: 'AWS Terrain Tiles' },
  slope: { g: '环境', name: '坡度', sub: '', ramp: 'slope', lo: 0, hi: 60, unit: '%', dp: 0, src: 'AWS Terrain Tiles' },
  precip: { g: '环境', name: '年降水量', sub: '1981–2010 平均', ramp: 'water', lo: 150, hi: 3500, unit: 'mm', dp: 0, src: 'CHELSA 2.1' },
  tmean: { g: '环境', name: '年均气温', sub: '1981–2010 平均', ramp: 'temp', lo: -2, hi: 13, unit: '℃', dp: 1, src: 'CHELSA 2.1' },
  erosion: { g: '分析', name: '土壤侵蚀', sub: 'RUSLE 模型估算', ramp: 'fire', lo: 0, hi: 40, unit: 't/ha·年', dp: 1, src: '本系统模型' },
  suit: { g: '分析', name: '作物适宜性', sub: '多因子模型', ramp: 'good', lo: 0, hi: 100, unit: '分', dp: 0, src: '本系统模型' },
  health: { g: '分析', name: '土壤健康', sub: '六项指标综合', ramp: 'good', lo: 25, hi: 90, unit: '分', dp: 0, src: '本系统模型' },
  change: { g: '分析', name: '利用变化', sub: '起止年份之间改变的地块', cat: LC, src: 'USDA CDL' },
  sat: { g: '环境', name: '地形底图', sub: 'DEM 地形渲染（非卫星影像）', src: 'Mapzen terrain tiles · USGS · NOAA' } };
// 梯形隶属度 [a,b,c,d]：b–c 为最适，a/d 之外为不适
// 葡萄积温按 Winkler 分区：下限 850，最适 II–III 区 1390–1950 ℃·d
export const CROPS = {
  wheat: { name: '冬小麦', lc: 1, water: [200, 380, 1000, 1700], f: { ph: [4.8, 5.6, 7.6, 8.6], slope: [-1, -1, 14, 38], clay: [4, 12, 32, 50], gdd: [150, 450, 1900, 2600], aws: [40, 160, 999, 1000], tmin: [-22, -13, 4, 9] }, dr: [0, .5, .8, 1, .95, .6, .25, .05] },
  grape: { name: '酿酒葡萄', lc: 7, water: [330, 560, 1000, 1600], f: { ph: [5.4, 6.2, 8.1, 8.8], slope: [-1, -1, 16, 38], clay: [2, 5, 25, 42], gdd: [850, 1390, 1950, 2700], aws: [20, 80, 220, 330], tmin: [-11, -6, 6, 12] }, dr: [0, .95, 1, 1, .7, .25, .05, 0] },
  apple: { name: '苹果', lc: 6, water: [450, 750, 1300, 2000], f: { ph: [5.2, 6, 7.8, 8.6], slope: [-1, -1, 12, 30], clay: [3, 8, 30, 45], gdd: [600, 950, 1900, 2600], aws: [40, 120, 999, 1000], tmin: [-15, -9, 4, 9] }, dr: [0, .6, .9, 1, .85, .35, .1, 0] },
  potato: { name: '马铃薯', lc: 3, water: [420, 650, 1100, 1700], f: { ph: [4.6, 5.3, 7.9, 8.7], slope: [-1, -1, 5, 14], clay: [1, 4, 20, 36], gdd: [400, 800, 1800, 2500], aws: [40, 130, 999, 1000], tmin: [-30, -25, 10, 15] }, dr: [0, .8, 1, 1, .8, .4, .1, 0] },
  hop: { name: '啤酒花', lc: 9, water: [450, 750, 1200, 1800], f: { ph: [5.5, 6.1, 8, 8.7], slope: [-1, -1, 5, 14], clay: [3, 8, 30, 42], gdd: [700, 1050, 1900, 2600], aws: [60, 170, 999, 1000], tmin: [-16, -9, 4, 9] }, dr: [0, .4, .8, 1, .9, .5, .15, 0] },
  alfalfa: { name: '苜蓿', lc: 4, water: [350, 650, 1200, 1900], f: { ph: [5.6, 6.4, 8.2, 8.9], slope: [-1, -1, 10, 26], clay: [3, 8, 34, 50], gdd: [300, 700, 2000, 2700], aws: [40, 150, 999, 1000], tmin: [-24, -15, 6, 12] }, dr: [0, .6, .9, 1, .85, .4, .1, 0] } };
export const FN = { ph: '酸碱度', slope: '坡度', clay: '黏粒', gdd: '积温', aws: '持水量', tmin: '冬季低温', water: '水分', drain: '排水' };
export const TILL = { conv: ['常规翻耕', 1], red: ['少耕', .6], no: ['免耕', .3] }, PRAC = { none: ['无措施', 1], contour: ['等高耕作', .6], strip: ['等高带状种植', .4], terrace: ['梯田', .25] };
export const PLACES = [['西雅图', -122.33, 47.61, 1], ['斯波坎', -117.43, 47.66, 1], ['塔科马', -122.44, 47.25, 0], ['奥林匹亚', -122.9, 47.04, 0], ['普尔曼', -117.18, 46.73, 1], ['亚基马', -120.51, 46.6, 1], ['韦纳奇', -120.31, 47.42, 1], ['沃拉沃拉', -118.34, 46.06, 1], ['三城', -119.17, 46.24, 0], ['贝灵厄姆', -122.48, 48.75, 0], ['温哥华（华州）', -122.66, 45.64, 0], ['埃伦斯堡', -120.55, 46.99, 0], ['摩西湖', -119.28, 47.13, 0], ['科尔法克斯', -117.36, 46.88, 0],
  ['雷尼尔山', -121.76, 46.85, 1, 1], ['圣海伦斯山', -122.19, 46.2, 1, 1], ['贝克山', -121.81, 48.78, 1, 1], ['奥林匹斯山', -123.71, 47.8, 1, 1], ['帕卢斯丘陵', -117.25, 46.9, 0, 1], ['哥伦比亚盆地', -119.3, 47.0, 0, 1], ['斯卡吉特河谷', -122.35, 48.42, 0, 1], ['马蹄天堂丘', -119.78, 46.1, 0, 1], ['沃卢克坡', -119.7, 46.72, 0, 1]];
export const CN = { Adams: '亚当斯', Asotin: '阿索廷', Benton: '本顿', Chelan: '奇兰', Clallam: '克拉勒姆', Clark: '克拉克', Columbia: '哥伦比亚', Cowlitz: '考利茨', Douglas: '道格拉斯', Ferry: '费里', Franklin: '富兰克林', Garfield: '加菲尔德', Grant: '格兰特', 'Grays Harbor': '格雷斯港', Island: '艾兰', Jefferson: '杰斐逊', King: '金', Kitsap: '基特萨普', Kittitas: '基蒂塔斯', Klickitat: '克利基塔特', Lewis: '刘易斯', Lincoln: '林肯', Mason: '梅森', Okanogan: '奥卡诺根', Pacific: '太平洋', 'Pend Oreille': '庞多雷', Pierce: '皮尔斯', 'San Juan': '圣胡安', Skagit: '斯卡吉特', Skamania: '斯卡梅尼亚', Snohomish: '斯诺霍米什', Spokane: '斯波坎', Stevens: '史蒂文斯', Thurston: '瑟斯顿', Wahkiakum: '瓦凯亚库姆', 'Walla Walla': '沃拉沃拉', Whatcom: '霍特科姆', Whitman: '惠特曼', Yakima: '亚基马' };
export const REGIONS = { state: ['华盛顿州', '250 米'], palouse: ['帕卢斯', '30 米'], yakima: ['亚基马河谷', '30 米'] };
