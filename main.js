// 百变折纸（Origami Pets）v1.3.0：十五大折纸桌宠（3×5 二级派系、1–12 只编队与摇团盲盒重折）、五区灵动驻留与拖拽改区（Dock/顶栏/底部/窗顶/屏边）、折纸叠叠乐、许愿星抢星互动与编队大巡游（DeskGlaze api=5）
// 架构要点：自适应高帧率（动静分离满刷/休眠零重绘）+ 严格 16 图层上限（复合小部件防爆）+ 单桶正方形位图缓存 + 零主动打扰气泡。
const L = (zh, en) => (String(desk.lang || '').startsWith('zh') ? zh : en);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const any = arr => arr[Math.floor(Math.random() * arr.length)];
const time = () => Date.now() / 1000;
const n1 = v => (Number.isFinite(v) ? clamp(v, -3900, 3900).toFixed(1) : '0.0');
const safeText = s => String(s ?? '').replace(/;/g, '；').replace(/[\r\n\t\x00-\x1f]+/g, ' ').trim();
const degNorm = d => ((d % 360) + 360) % 360;
const wrapPi = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// ---------- 图集索引 ----------
const MODELS = ['glider', 'dart', 'boomerang', 'bomber'];
const SKINS = ['lined', 'kraft', 'origami', 'foil'];
const MORPH_ROWS = 8;
const FORMS = [
  'plane', 'crane', 'butterfly', 'swallow', 'bat',
  'frog', 'boat', 'crab', 'koi', 'fox',
  'dragon', 'shuriken', 'rocket', 'phoenix', 'ufo',
];
const MAX_PLANES = 12;
const SLOTS = Array.from({ length: MAX_PLANES }, (_, i) => `p${i}`);
const SKY_FORMS = ['plane', 'crane', 'butterfly', 'swallow', 'bat'];
const LAND_FORMS = ['boat', 'frog', 'crab', 'koi', 'fox'];
const STUNT_FORMS = ['shuriken', 'dragon', 'rocket', 'phoenix', 'ufo'];
const INI_FORMS = new Set(['party', 'sky_mix', 'land_mix', 'stunt_mix']);
const PARTY_FORMS = [
  'plane', 'dragon', 'butterfly', 'koi', 'frog', 'swallow',
  'phoenix', 'fox', 'boat', 'crab', 'crane', 'bat', 'shuriken', 'rocket', 'ufo',
];
const PROP_KINDS = ['fan', 'trampoline', 'ring', 'portal', 'balloon'];
const FAN_DIRS = ['up', 'right', 'down', 'left'];
const MODEL_ROW = { glider: 0, dart: 1, boomerang: 2, bomber: 3 };
const BALL_A = 29, BALL_B = 30;
const SCAR_FADE_SEC = 3.0;

// fx_atlas.png (8x4 = 32 格)：通用破坏贴花、创可贴、降落伞与粒子
const FX_FILE = 'fx_atlas.png';
const FX = {
  GLASS: [0, 1, 2], SCORCH: [3, 4], RIP: [5, 6], INK: 7,
  COMIC: [8, 9, 10], BANDAID: [11, 12],
  AB_SLING: 13, SLING_POUCH: 14, GLOVE_PINCH: 15, GLOVE_OPEN: 16,
  CHUTE_ORANGE: 23, CHUTE_GIFT: 24,
  SHARD: 25, CONFETTI: 26, EMBER: 27, FLAME: 28, WIND: 29, RETICLE: 30, CHEVRON: 31,
};

// morph_<skin>.png (8x8 = 64 格)：5 套画风/皮肤同步的 15 大折纸形态、小部件与特效
const MORPH = {
  CRANE_UP: 0, CRANE_MID: 1, CRANE_DOWN: 2, CRANE_PERCH: 3,
  FROG_IDLE: 4, FROG_CROUCH: 5, FROG_LEAP: 6, FROG_FALL: 7,
  SHURIKEN: [8, 9],
  BOAT_CALM: 10, BOAT_SAIL: 11, BOAT_ORANGE: 12,
  ROCKET_CRUISE: 13, ROCKET_BOOST: 14,
  KABUTO: 15,
  FAN: [16, 17, 18, 19],
  HOOP: 20, HOOP_HIT: 21,
  PORTAL: [22, 23],
  BALLOON: [24, 25],
  CROWN: 26, ARROW: 27,
  STAR: 28, PETAL: 29, HEART: 30, SLASH_SCAR: 31,
  DRAGON_HEAD: 32, DRAGON_BODY: 33, DRAGON_TAIL: 34, DRAGON_PEARL: 35,
  BUTTERFLY_OPEN: 36, BUTTERFLY_MID: 37, BUTTERFLY_PERCH: 38,
  CRAB_A: 39, CRAB_B: 40, CRAB_SNAP: 41,
  TRAMPOLINE_IDLE: 42, TRAMPOLINE_BOUNCE: 43,
  SLING_ANCHOR: 44, WIND_RIBBON: 45, CAUTION_TAPE: 46, BITE_SCAR: 47,
  // 8x8 新增第 6、7 行（48..63）：雨燕、夜蝠、锦鲤、小狐、火凤、飞碟、折纸莲花
  SWALLOW_GLIDE: 48, SWALLOW_DIVE: 49,
  BAT_OPEN: 50, BAT_FLAP: 51, BAT_HANG: 52,
  KOI_A: 53, KOI_B: 54, KOI_LEAP: 55,
  FOX_RUN: 56, FOX_SIT: 57, FOX_POUNCE: 58,
  PHOENIX_OPEN: 59, PHOENIX_SOAR: 60,
  UFO_A: 61, UFO_B: 62,
  ORIGAMI_LOTUS: 63,
};

const FORM_LABEL = {
  plane:     () => L('纸飞机', 'Plane'),
  crane:     () => L('千纸鹤', 'Crane'),
  butterfly: () => L('折纸蝴蝶', 'Butterfly'),
  swallow:   () => L('折纸雨燕', 'Swallow'),
  bat:       () => L('折纸夜蝠', 'Bat'),
  frog:      () => L('跳跳蛙', 'Frog'),
  boat:      () => L('风帆船', 'Sailboat'),
  crab:      () => L('折纸螃蟹', 'Crab'),
  koi:       () => L('折纸锦鲤', 'Koi'),
  fox:       () => L('折纸小狐', 'Fox'),
  dragon:    () => L('折纸游龙', 'Dragon'),
  shuriken:  () => L('手里剑', 'Shuriken'),
  rocket:    () => L('纸火箭', 'Rocket'),
  phoenix:   () => L('折纸火凤', 'Phoenix'),
  ufo:       () => L('折纸飞碟', 'UFO'),
};

const FORM_SHORT = {
  plane:     () => L('飞机', 'Plane'),
  crane:     () => L('纸鹤', 'Crane'),
  butterfly: () => L('蝴蝶', 'Bfly'),
  swallow:   () => L('雨燕', 'Swal'),
  bat:       () => L('夜蝠', 'Bat'),
  frog:      () => L('青蛙', 'Frog'),
  boat:      () => L('帆船', 'Boat'),
  crab:      () => L('螃蟹', 'Crab'),
  koi:       () => L('锦鲤', 'Koi'),
  fox:       () => L('小狐', 'Fox'),
  dragon:    () => L('游龙', 'Drgn'),
  shuriken:  () => L('飞镖', 'Star'),
  rocket:    () => L('火箭', 'Rkt'),
  phoenix:   () => L('火凤', 'Phnx'),
  ufo:       () => L('飞碟', 'UFO'),
};

const FORM_GROUPS = [
  { key: 'sky',   mixKey: 'sky_mix',   label: () => L('天空系', 'Sky'),   sameLabel: () => L('同系换', 'Sky'),   forms: SKY_FORMS },
  { key: 'land',  mixKey: 'land_mix',  label: () => L('水陆系', 'Shore'), sameLabel: () => L('同系换', 'Shore'), forms: LAND_FORMS },
  { key: 'stunt', mixKey: 'stunt_mix', label: () => L('奇幻系', 'Stunt'), sameLabel: () => L('同系换', 'Stunt'), forms: STUNT_FORMS },
];

const PROP_LABEL = {
  fan:        () => L('折纸风车', 'Pinwheel'),
  trampoline: () => L('弹簧跳板', 'Trampoline'),
  ring:       () => L('花环靶圈', 'Wreath Hoop'),
  portal:     () => L('折纸漩涡', 'Paper Vortex'),
  balloon:    () => L('热气球靶', 'Balloon Target'),
};

const FAN_DIR_LABEL = {
  up:    () => L('向上 ↑', 'Up ↑'),
  right: () => L('向右 →', 'Right →'),
  down:  () => L('向下 ↓', 'Down ↓'),
  left:  () => L('向左 ←', 'Left ←'),
};

function modelFrame(model, pose) {
  if (model === 'bomber') {
    return ({ perch: 24, flutter: 24, glide: 25, bankL: 26, bankR: 27, roll: 26, crumple: 28, stuck: 28 })[pose] ?? 25;
  }
  const col = ({ perch: 0, flutter: 1, glide: 2, bankL: 3, bankR: 4, roll: 5, crumple: 6, stuck: 7 })[pose] ?? 2;
  return (MODEL_ROW[model] ?? 0) * 8 + col;
}

const MODEL_SPEC = {
  glider:    { lift: 1.05, drag: 0.00024, g: 540, launch: 1.06, maxV: 2350, pierce: 1320, cruise: 315 },
  dart:      { lift: 0.64, drag: 0.00014, g: 620, launch: 1.40, maxV: 3250, pierce: 1020, cruise: 430 },
  boomerang: { lift: 0.96, drag: 0.00026, g: 470, launch: 1.14, maxV: 2450, pierce: 1380, cruise: 335 },
  bomber:    { lift: 0.88, drag: 0.00030, g: 600, launch: 0.95, maxV: 2100, pierce: 1220, cruise: 270 },
};

// ---------- 设置同步（双向 desk.set + 9 形态扩展记忆） ----------
const quick = {};
const pendingSets = new Map();
let lastSettings = { ...desk.settings };
let extraFormPref = String(desk.storage.get('extraForm', '') || '');
const opt = (k, d) => (quick[k] !== undefined ? quick[k] : desk.settings[k]) ?? d;
const on = (k, d = '1') => String(opt(k, d)) !== '0';

function setOpt(k, v) {
  const sv = String(v);
  if (typeof desk.set === 'function') {
    if (String(desk.settings[k]) !== sv) {
      const prevPending = pendingSets.get(k);
      const pending = (prevPending && (time() - (prevPending.at || 0) < 1.2))
        ? prevPending
        : { before: String(desk.settings[k]), sent: new Set(), at: time() };
      pending.at = time();
      pending.sent.add(sv);
      pendingSets.set(k, pending);
      desk.settings[k] = lastSettings[k] = sv;
      desk.set(k, sv);
    }
    if (quick[k] !== undefined) { delete quick[k]; desk.storage.set('quick', quick); }
  } else {
    quick[k] = sv;
    desk.storage.set('quick', quick);
  }
}

const isChaos = () => on('chaos', '0');
const isHeavyChaos = () => isChaos() && String(opt('chaos_tier', 'normal')) === 'heavy';
const isRampage = () => isChaos() && String(opt('rampage', 'manual')) === 'auto';
const isCornerNoteOn = () => on('corner_note', '1');
const ROAM_ZONES = ['free', 'dock', 'topbar', 'bottom', 'win', 'wall'];
const PIN_TARGET_ZONES = ['dock', 'topbar', 'bottom', 'win', 'wall'];
const ZONE_LABEL = {
  dock: () => L('Dock', 'Dock'),
  topbar: () => L('顶栏', 'Top bar'),
  bottom: () => L('底部', 'Bottom'),
  win: () => L('窗顶', 'Window'),
  wall: () => L('屏边', 'Edge'),
};
const canShowCornerNote = () => isChaos() && isCornerNoteOn() && roamMode() === 'free';
const isAutoMorph = () => on('auto_morph', '1');
const isFxOn = () => on('fx', '1');
const roamMode = () => {
  let m = String(opt('roam', 'free'));
  if (m === 'bar') m = 'topbar';
  else if (m === 'floor') m = 'bottom';
  return ROAM_ZONES.includes(m) ? m : 'free';
};
const livelyMul = () => clamp(Number(opt('lively', 1)) || 1, 0.45, 2.0);
const isDodgeOn = () => on('dodge', '1');
let lastPinZone = (() => {
  const raw = String(desk.storage.get('lastPinZone', 'topbar') || 'topbar');
  return PIN_TARGET_ZONES.includes(raw) ? raw : 'topbar';
})();
function rememberPinZone(z) {
  if (!PIN_TARGET_ZONES.includes(z)) return;
  lastPinZone = z;
  desk.storage.set('lastPinZone', z);
}
function effectiveZone(p) {
  const r = roamMode();
  return r !== 'free' ? r : (p?.pinnedZone || 'free');
}
function petCurrentZone(p) {
  if (!p) return lastPinZone;
  if (p.perch?.kind === 'topbar') return 'topbar';
  if (p.perch?.kind === 'dock' || p.perch?.kind === 'side_dock') return 'dock';
  if (p.perch?.kind === 'wall') return 'wall';
  if (p.perch?.kind === 'win') return 'win';
  if (p.perch?.kind === 'floor') return 'bottom';
  if (p.pinnedZone && PIN_TARGET_ZONES.includes(p.pinnedZone)) return p.pinnedZone;
  if (space) {
    if (p.y <= Math.max(52, barTop(space) + 26)) return 'topbar';
    if (space.dock) {
      if (space.dock.pos === 0 && p.x >= space.dock.x - 24 && p.x <= space.dock.x + space.dock.w + 24 && p.y >= space.dock.y - 125) return 'dock';
      if (space.dock.pos !== 0 && p.y >= space.dock.y - 24 && p.y <= space.dock.y + space.dock.h + 24
        && (space.dock.pos === 1 ? p.x <= space.dock.x + space.dock.w + 88 : p.x >= space.dock.x - 88)) return 'dock';
    }
    if (p.x <= 72 || p.x >= space.w - 72) return 'wall';
    if (p.y >= floorY(space) - 140) return 'bottom';
  }
  return lastPinZone;
}
const ecoMode = () => {
  const m = String(opt('eco', 'vivid'));
  return ['vivid', 'peace', 'off'].includes(m) ? m : 'vivid';
};
const ammoMode = () => { const m = String(opt('ammo', 'mix')); return ['mix', 'glass', 'rip', 'scorch', 'ink'].includes(m) ? m : 'mix'; };
const FORM_PREFS = new Set(['party', 'sky_mix', 'land_mix', 'stunt_mix', ...FORMS]);
const formPref = () => {
  const f = String(opt('form', 'party'));
  if (f === 'sky_mix') {
    const s = String(opt('form_sky', 'mix'));
    return SKY_FORMS.includes(s) ? s : 'sky_mix';
  }
  if (f === 'land_mix') {
    const s = String(opt('form_land', 'mix'));
    return LAND_FORMS.includes(s) ? s : 'land_mix';
  }
  if (f === 'stunt_mix') {
    const s = String(opt('form_stunt', 'mix'));
    return STUNT_FORMS.includes(s) ? s : 'stunt_mix';
  }
  if (FORM_PREFS.has(f)) return f;
  if (extraFormPref && FORM_PREFS.has(extraFormPref)) return extraFormPref;
  return 'party';
};
function setFormPref(chosen) {
  extraFormPref = '';
  desk.storage.set('extraForm', '');
  if (chosen === 'party') {
    setOpt('form', 'party');
  } else if (chosen === 'sky_mix') {
    panelCatTab = 'sky';
    setOpt('form', 'sky_mix');
    setOpt('form_sky', 'mix');
  } else if (chosen === 'land_mix') {
    panelCatTab = 'land';
    setOpt('form', 'land_mix');
    setOpt('form_land', 'mix');
  } else if (chosen === 'stunt_mix') {
    panelCatTab = 'stunt';
    setOpt('form', 'stunt_mix');
    setOpt('form_stunt', 'mix');
  } else if (SKY_FORMS.includes(chosen)) {
    panelCatTab = 'sky';
    setOpt('form', 'sky_mix');
    setOpt('form_sky', chosen);
  } else if (LAND_FORMS.includes(chosen)) {
    panelCatTab = 'land';
    setOpt('form', 'land_mix');
    setOpt('form_land', chosen);
  } else if (STUNT_FORMS.includes(chosen)) {
    panelCatTab = 'stunt';
    setOpt('form', 'stunt_mix');
    setOpt('form_stunt', chosen);
  }
}
const isMixPref = (f = formPref()) => f === 'party' || f === 'sky_mix' || f === 'land_mix' || f === 'stunt_mix';
let panelCatTab = 'sky';
const throwMode = () => { const m = String(opt('throw_mode', 'hybrid')); return ['hybrid', 'slingshot', 'flick'].includes(m) ? m : 'hybrid'; };
const isComic = () => String(opt('style', '3d')) === 'comic';
const skinKey = () => { const s = String(opt('skin', 'lined')); return SKINS.includes(s) ? s : 'lined'; };
const sheetFile = () => (isComic() ? 'plane_comic.png' : `plane_${skinKey()}.png`);
const morphFile = () => (isComic() ? 'morph_comic.png' : `morph_${skinKey()}.png`);
const planeCount = () => Math.round(clamp(Number(opt('count', 2)) || 2, 1, MAX_PLANES));
const planeSize = () => clamp(Number(opt('size', 88)) || 88, 64, 136);
const scarMode = () => { const m = String(opt('scars', 'fade')); return ['fade', 'pool', 'keep'].includes(m) ? m : 'fade'; };
const mousePlayMode = () => { const m = String(opt('mouse_play', 'gentle')); return ['gentle', 'lively', 'off'].includes(m) ? m : 'gentle'; };
function formNearRadius(form, mode, perch) {
  const m = mousePlayMode();
  if (mode === 'refold') return 0;
  if (m === 'off' && !isDodgeOn()) return 0;
  const lively = m === 'lively';
  if (perch?.kind === 'topbar' || perch?.kind === 'wall' || perch?.kind === 'side_dock') return lively ? 116 : 90;
  if (m === 'off') return (perch?.kind === 'dock' || perch?.kind === 'win') ? 82 : 0;
  if (mode === 'perch' && perch?.kind === 'capy') return lively ? 90 : 60;
  if (form === 'dragon' || form === 'phoenix') return lively ? 340 : 260;
  if (form === 'butterfly' || form === 'swallow' || form === 'ufo') return lively ? 180 : 130;
  if (form === 'crane' || form === 'bat') return lively ? 165 : 115;
  if (form === 'boat' || form === 'koi') return lively ? 180 : 145;
  if (form === 'crab' || form === 'fox') return lively ? 135 : 105;
  return lively ? 145 : 88;
}
const fpsSetting = () => {
  const v = String(opt('fps', 'auto'));
  return ['auto', '120', '90', '60', '30'].includes(v) ? v : 'auto';
};

// 自适应高刷低耗调度：拖拽/高速特技/特效爆发跑满高刷，平稳低速巡航自动 60Hz 纯位移零重绘！
function motionMs(highActivity = false) {
  if (space?.saver) return 33;
  const f = fpsSetting();
  if (f === '30') return 33;
  if (f === '60') return 16;
  if (f === '90') return 11;
  if (f === '120') return 8;
  if (!highActivity) return 16;
  return Math.max(6, Math.floor(1000 / clamp(Number(space?.hz) || 60, 60, 165)));
}

function targetFpsLabel() {
  const f = fpsSetting();
  if (f !== 'auto') return `${f}Hz`;
  return `${clamp(Number(space?.hz) || 60, 30, 165)}Hz`;
}

// ---------- 时间段昼夜微习性（60s 低频缓存，零额外定时器开销） ----------
let cachedHour = -1, cachedHourAt = -999;
function currentHour() {
  if (cachedHour < 0 || Math.abs(now - cachedHourAt) > 60) {
    cachedHour = new Date().getHours();
    cachedHourAt = now;
  }
  return cachedHour;
}
function dayPhase() {
  const h = currentHour();
  if (h >= 23 || h < 6) return 'night';
  if (h < 10) return 'morning';
  if (h < 19) return 'day';
  return 'evening';
}
function circadianSpeedMul() {
  const p = dayPhase();
  if (p === 'night') return 0.82;
  if (p === 'morning') return 1.04;
  if (p === 'evening') return 0.94;
  return 1.0;
}
function circadianPerchMul() {
  const p = dayPhase();
  if (p === 'night') return 1.45;
  if (p === 'morning') return 0.92;
  if (p === 'evening') return 1.12;
  return 1.0;
}
function dayPhaseLabel() {
  const p = dayPhase();
  if (p === 'night') return L('深夜静栖', 'Night Calm');
  if (p === 'morning') return L('清晨轻风', 'Morning');
  if (p === 'evening') return L('晚间流光', 'Evening');
  return L('日间活力', 'Daytime');
}

// 多只折纸（count >= 2）同层纯矢量小队色系（0 额外 PNG、0 额外位图缓存桶、巡航零重绘，支持最多 12 只）
const SQUAD_PALETTE = [
  { main: '#F59E0B', sub: '#EF4444' }, // 0 号领航长机：朱金绯红
  { main: '#38BDF8', sub: '#0284C7' }, // 1 号僚机：晴空天青
  { main: '#34D399', sub: '#059669' }, // 2 号僚机：薄荷翡翠
  { main: '#F472B6', sub: '#A855F7' }, // 3 号僚机：樱粉紫晶
  { main: '#FACC15', sub: '#EA580C' }, // 4 号僚机：琥珀暖橙
  { main: '#818CF8', sub: '#22D3EE' }, // 5 号僚机：星云靛青
  { main: '#FB7185', sub: '#BE123C' }, // 6 号僚机：蔷薇绯红
  { main: '#2DD4BF', sub: '#0F766E' }, // 7 号僚机：碧玉青岚
  { main: '#A3E635', sub: '#4D7C0F' }, // 8 号僚机：嫩芽青柠
  { main: '#C084FC', sub: '#7E22CE' }, // 9 号僚机：丁香紫罗
  { main: '#FB923C', sub: '#C2410C' }, // 10 号僚机：晚霞橘金
  { main: '#60A5FA', sub: '#1D4ED8' }, // 11 号僚机：蔚蓝钴青
];

// 生态群体学习记忆（蝴蝶警觉、跳蛙警觉与捕食战绩）
const ecoState = {
  butterflyAlertUntil: 0,
  butterflyAlertReason: '',
  butterflyAlertCount: 0,
  frogAlertUntil: 0,
  frogAlertCount: 0,
  dragonHunts: 0,
  koiEvolutions: 0,
  lastEcoTick: 0,
};

function alertButterflySpecies(srcX, srcY, reason = 'escaped') {
  const dur = reason === 'eaten' ? 75 : 65;
  ecoState.butterflyAlertUntil = Math.max(ecoState.butterflyAlertUntil, now + dur);
  ecoState.butterflyAlertReason = reason;
  ecoState.butterflyAlertCount++;
  for (const o of planes) {
    if (o.form !== 'butterfly' || o.mode === 'respawn' || o.mode === 'aim') continue;
    o.alertFlashUntil = now + 2.2;
    if (o.perch?.kind !== 'topbar') {
      const dx = o.x - srcX, dy = o.y - srcY;
      const d = Math.hypot(dx, dy) || 1;
      if (o.mode === 'perch') {
        o.takeoff((dx / d) * 280 || rand(-240, 240), -rand(210, 310));
      } else {
        o.vx = clamp(o.vx * 0.4 + (dx / d) * 280, -390, 390);
        o.vy = clamp(o.vy * 0.4 + (dy / d) * 240 - 95, -360, 240);
      }
      o.evadeUntil = now + 2.4;
    }
    o.lastKey = '';
  }
  if (panelOpen) drawPanel();
}

function alertFrogSpecies(srcX, srcY) {
  ecoState.frogAlertUntil = Math.max(ecoState.frogAlertUntil, now + 60);
  ecoState.frogAlertCount++;
  for (const o of planes) {
    if (o.form !== 'frog' || o.mode === 'respawn' || o.mode === 'aim') continue;
    o.alertFlashUntil = now + 2.0;
    if (o.mode === 'perch' && o.perch?.kind !== 'topbar' && Math.hypot(o.x - srcX, o.y - srcY) < 280) {
      const away = o.x >= srcX ? 1 : -1;
      o.frogFace = away;
      o.frogLeapNow(away * rand(260, 390), -rand(560, 720));
    }
    o.lastKey = '';
  }
  if (panelOpen) drawPanel();
}

// 纯矢量警觉惊叹菱星（0 位图桶）
function drawAlertGlint(draw, ax, ay, flash = false) {
  const col = flash ? '#EF4444' : '#F97316';
  draw.push(`poly 2.0 ${col} ${n1(ax)} ${n1(ay - 10)} ${n1(ax + 7)} ${n1(ay - 2)} ${n1(ax)} ${n1(ay + 5)} ${n1(ax - 7)} ${n1(ay - 2)} ${n1(ax)} ${n1(ay - 10)}`);
  draw.push(`line ${n1(ax)} ${n1(ay - 7)} ${n1(ax)} ${n1(ay - 2)} 2.2 #FFFFFF`);
  draw.push(`circle ${n1(ax)} ${n1(ay + 1.5)} 1.3 #FFFFFF`);
}

// 向量折箭辅助（替代 <28px 极小图集 sprite，防止生成冗余小尺寸 ID2D1Bitmap 缓存桶）
function chevronPoly(cx, cy, rad, sz, col, thick = 2.6) {
  const ux = Math.cos(rad), uy = Math.sin(rad);
  const px = -uy, py = ux;
  const tipX = cx + ux * sz * 0.55, tipY = cy + uy * sz * 0.55;
  const b1X = cx - ux * sz * 0.45 + px * sz * 0.52, b1Y = cy - uy * sz * 0.45 + py * sz * 0.52;
  const b2X = cx - ux * sz * 0.45 - px * sz * 0.52, b2Y = cy - uy * sz * 0.45 - py * sz * 0.52;
  return `poly ${thick} ${col} ${n1(b1X)} ${n1(b1Y)} ${n1(tipX)} ${n1(tipY)} ${n1(b2X)} ${n1(b2Y)}`;
}

// 纯矢量同层王牌折纸皇冠（0 位图缓存桶、0 额外图层，巡航走 lastKey 零重绘）
function drawOrigamiCrown(draw, kx, ky) {
  draw.push(`rect ${n1(kx - 8)} ${n1(ky - 4)} 16 5 1.5 #F59E0B`);
  draw.push(`poly 2.2 #FACC15 ${n1(kx - 8)} ${n1(ky)} ${n1(kx - 10)} ${n1(ky - 9)} ${n1(kx - 4)} ${n1(ky - 4)} ${n1(kx)} ${n1(ky - 11)} ${n1(kx + 4)} ${n1(ky - 4)} ${n1(kx + 10)} ${n1(ky - 9)} ${n1(kx + 8)} ${n1(ky)} ${n1(kx - 8)} ${n1(ky)}`);
  draw.push(`poly 1.2 #92400E ${n1(kx - 8)} ${n1(ky)} ${n1(kx - 10)} ${n1(ky - 9)} ${n1(kx - 4)} ${n1(ky - 4)} ${n1(kx)} ${n1(ky - 11)} ${n1(kx + 4)} ${n1(ky - 4)} ${n1(kx + 10)} ${n1(ky - 9)} ${n1(kx + 8)} ${n1(ky)} ${n1(kx - 8)} ${n1(ky)}`);
  draw.push(`circle ${n1(kx)} ${n1(ky - 3)} 1.8 #EF4444`);
  draw.push(`circle ${n1(kx)} ${n1(ky - 11.5)} 1.6 #FEF08A`);
}

// 纯矢量同层游龙折纸龙珠（0 位图缓存桶、0 额外图层）
function drawDragonPearl(draw, px, py) {
  draw.push(`ring ${n1(px)} ${n1(py)} 11.5 1.8 1 #FBBF24`);
  draw.push(`circle ${n1(px)} ${n1(py)} 8.2 #F59E0B`);
  draw.push(`circle ${n1(px)} ${n1(py)} 5.4 #FEF08A`);
  draw.push(`poly 1.3 #FFFFFF ${n1(px)} ${n1(py - 5)} ${n1(px + 5)} ${n1(py)} ${n1(px)} ${n1(py + 5)} ${n1(px - 5)} ${n1(py)} ${n1(px)} ${n1(py - 5)}`);
}

// 纯矢量四角折纸幸运星（千纸鹤祈福星环与深色模式夜光点缀复用）
function drawStarDiamond(draw, sx, sy, r, col) {
  const ir = r * 0.36;
  draw.push(`poly 1.6 ${col} ${n1(sx)} ${n1(sy - r)} ${n1(sx + ir)} ${n1(sy - ir)} ${n1(sx + r)} ${n1(sy)} ${n1(sx + ir)} ${n1(sy + ir)} ${n1(sx)} ${n1(sy + r)} ${n1(sx - ir)} ${n1(sy + ir)} ${n1(sx - r)} ${n1(sy)} ${n1(sx - ir)} ${n1(sy - ir)} ${n1(sx)} ${n1(sy - r)}`);
}

// 纯矢量同层多宠小队佩饰（仅 count >= 2 时启用；位置随既有姿态静态缓存，巡航零重绘）
function drawSquadAccent(draw, p, cx, cy, sz, cw, ch, flip, rad) {
  if (planes.length < 2) return;
  const pal = SQUAD_PALETTE[p.idx % SQUAD_PALETTE.length];
  const isLead = p.idx === 0;
  if (p.form === 'boat') {
    const dir = p.boatDir >= 0 ? 1 : -1;
    const mx = clamp(cx, 12, cw - 12);
    const my = clamp(cy - sz * 0.34, 10, ch - 12);
    const fx = clamp(mx - dir * (isLead ? 15 : 12), 6, cw - 6);
    draw.push(`line ${n1(mx)} ${n1(my + 8)} ${n1(mx)} ${n1(my - 4)} 1.6 #64748B`);
    draw.push(`poly 2.0 ${pal.main} ${n1(mx)} ${n1(my - 4)} ${n1(fx)} ${n1(my + 1)} ${n1(mx)} ${n1(my + 5)} ${n1(mx)} ${n1(my - 4)}`);
    if (isLead) draw.push(`circle ${n1(mx)} ${n1(my - 5)} 2.0 ${pal.sub}`);
    return;
  }
  if (p.form === 'shuriken') {
    draw.push(`ring ${n1(cx)} ${n1(cy)} ${n1(isLead ? 9.5 : 7.5)} 1.8 1 ${pal.main}`);
    draw.push(`circle ${n1(cx)} ${n1(cy)} 2.4 ${pal.sub}`);
    return;
  }
  if (p.form === 'frog' || p.form === 'crab') {
    const sgn = flip ? -1 : 1;
    const bx = clamp(cx + sgn * sz * 0.14, 10, cw - 10);
    const by = clamp(cy - sz * 0.16, 10, ch - 10);
    draw.push(`poly 1.8 ${pal.main} ${n1(bx - 6)} ${n1(by - 3)} ${n1(bx)} ${n1(by)} ${n1(bx - 6)} ${n1(by + 3)} ${n1(bx - 6)} ${n1(by - 3)}`);
    draw.push(`poly 1.8 ${pal.main} ${n1(bx + 6)} ${n1(by - 3)} ${n1(bx)} ${n1(by)} ${n1(bx + 6)} ${n1(by + 3)} ${n1(bx + 6)} ${n1(by - 3)}`);
    draw.push(`circle ${n1(bx)} ${n1(by)} 2.1 ${pal.sub}`);
    return;
  }
  if (p.form === 'butterfly') {
    const wx = clamp(cx + (flip ? -1 : 1) * sz * 0.24, 8, cw - 8);
    const wy = clamp(cy - sz * 0.24, 8, ch - 8);
    drawStarDiamond(draw, wx, wy, isLead ? 4.8 : 3.8, pal.main);
    if (isLead) draw.push(`circle ${n1(wx)} ${n1(wy)} 1.7 ${pal.sub}`);
    return;
  }
  if (p.form === 'dragon') {
    const bx = clamp(cx - Math.cos(rad) * sz * 0.22, 10, cw - 10);
    const by = clamp(cy - Math.sin(rad) * sz * 0.22, 10, ch - 10);
    const px = -Math.sin(rad), py = Math.cos(rad);
    const t1x = clamp(bx - Math.cos(rad) * 14 + px * 8, 6, cw - 6);
    const t1y = clamp(by - Math.sin(rad) * 14 + py * 8, 6, ch - 6);
    const t2x = clamp(bx - Math.cos(rad) * 14 - px * 8, 6, cw - 6);
    const t2y = clamp(by - Math.sin(rad) * 14 - py * 8, 6, ch - 6);
    draw.push(`line ${n1(bx)} ${n1(by)} ${n1(t1x)} ${n1(t1y)} 2.2 ${pal.main}`);
    draw.push(`line ${n1(bx)} ${n1(by)} ${n1(t2x)} ${n1(t2y)} 2.0 ${pal.sub}`);
    return;
  }
  // plane / crane / rocket：机尾小队色折纸燕尾飘带（0 号领航长机双飘带 + 金星点）
  const ux = Math.cos(rad), uy = Math.sin(rad);
  const px = -uy, py = ux;
  const tailX = cx - ux * (sz * 0.34), tailY = cy - uy * (sz * 0.34);
  const len = isLead ? 16 : 12;
  const e1x = clamp(tailX - ux * len + px * 5.5, 6, cw - 6);
  const e1y = clamp(tailY - uy * len + py * 5.5, 6, ch - 6);
  const tx0 = clamp(tailX, 6, cw - 6), ty0 = clamp(tailY, 6, ch - 6);
  draw.push(`line ${n1(tx0)} ${n1(ty0)} ${n1(e1x)} ${n1(e1y)} 2.2 ${pal.main}`);
  if (isLead) {
    const e2x = clamp(tailX - ux * len - px * 5.5, 6, cw - 6);
    const e2y = clamp(tailY - uy * len - py * 5.5, 6, ch - 6);
    draw.push(`line ${n1(tx0)} ${n1(ty0)} ${n1(e2x)} ${n1(e2y)} 2.0 ${pal.sub}`);
    draw.push(`circle ${n1(tx0)} ${n1(ty0)} 2.1 ${pal.main}`);
  } else {
    draw.push(`circle ${n1(e1x)} ${n1(e1y)} 1.8 ${pal.sub}`);
  }
}

// 纯矢量同层旋转晕眩金星圈（穿花环撞框 / 气球弹晕 / 漩涡反吐专用，0 位图桶）
function drawDizzyHalo(draw, cx, cy, sz, cw, ch, step) {
  const hy = clamp(cy - sz * 0.38, 12, ch - 12);
  const rx = 15, ry = 5.5;
  const pts = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    pts.push(n1(clamp(cx + Math.cos(a) * rx, 6, cw - 6)), n1(clamp(hy + Math.sin(a) * ry, 6, ch - 6)));
  }
  draw.push(`poly 1.4 #FDE047 ${pts.join(' ')}`);
  const baseA = ((step - 1) / 8) * Math.PI * 2;
  for (let k = 0; k < 2; k++) {
    const a = baseA + k * Math.PI;
    const sx = clamp(cx + Math.cos(a) * rx, 8, cw - 8);
    const sy = clamp(hy + Math.sin(a) * ry, 8, ch - 8);
    drawStarDiamond(draw, sx, sy, k === 0 ? 4.8 : 3.8, k === 0 ? '#FACC15' : '#F87171');
  }
}

// ---------- 严格 16 图层托管（1..12 宠物 + 0..6 独立或 <=2 复合小部件 + 瞄准 + 动效/裂纹/卷角 <= 16） ----------
const liveLayers = new Set();
const FX_SLOTS = ['fx0', 'fx1'];
const fxBursts = [];
const deliveries = [];
const SCAR_SLOTS = ['s0', 's1', 's2', 's3'];
const scarClusters = [];
let aimOwnerSlot = '';
let cornerNote = null;
let nextCornerAt = 0;

function layerPriority(name) {
  if (/^p\d+$/.test(name)) return 4;
  if (name === 'props_grp0' || name === 'props_grp1' || /^prop\d+$/.test(name)) return 3;
  if (name === 'aim') return 2;
  if (name === 'fx0' || name === 'fx1') return 1;
  return 0; // s* / corner
}

function clearAimLayer(slot = '') {
  if (slot && aimOwnerSlot && aimOwnerSlot !== slot) return;
  aimOwnerSlot = '';
  setLayer('aim', null);
}

function setLayer(name, v) {
  if (v == null) {
    if (!liveLayers.delete(name)) return;
    desk.layer(name, null);
    return;
  }
  if (!liveLayers.has(name) && liveLayers.size >= 16) {
    const prio = layerPriority(name);
    // 严格按优先级回收低优先级槽位，确保宠物 p0..p11、复合部件组与 aim 永不爆 16 层！
    if (name !== 'corner' && cornerNote && liveLayers.has('corner')) {
      cornerNote = null;
      if (liveLayers.delete('corner')) desk.layer('corner', null);
    }
    while (liveLayers.size >= 16 && scarClusters.length && (prio >= 1 || scarClusters.length > 1)) {
      const oldSc = scarClusters.shift();
      if (oldSc && liveLayers.delete(oldSc.slot)) desk.layer(oldSc.slot, null);
    }
    while (liveLayers.size >= 16 && fxBursts.length && prio >= 1) {
      const oldFx = fxBursts.shift();
      if (oldFx && oldFx.slot && liveLayers.delete(oldFx.slot)) desk.layer(oldFx.slot, null);
    }
    while (liveLayers.size >= 16 && prio >= 1) {
      const layeredDel = deliveries.find(d => d.slot && liveLayers.has(d.slot));
      if (!layeredDel) break;
      const oldSlot = layeredDel.slot;
      layeredDel.slot = '';
      if (liveLayers.delete(oldSlot)) desk.layer(oldSlot, null);
    }
    if (liveLayers.size >= 16) return;
  }
  if (v.draw && v.draw.length > 460) v = { ...v, draw: v.draw.slice(0, 460) };
  liveLayers.add(name);
  desk.layer(name, v);
}

// ---------- 战绩黑匣子 ----------
const stats = Object.assign(
  { distM: 0, maxSpd: 0, hits: 0, healed: 0, ringScore: 0, bestCombo: 0, airdrops: 0, volleys: 0, starsCaught: 0 },
  desk.storage.get('stats', {}) ?? {},
);
let statsDirty = false, lastStatsSave = 0;
const markStats = () => { statsDirty = true; };
function flushStats(force = false) {
  if (!statsDirty || (!force && now - lastStatsSave < 5)) return;
  statsDirty = false;
  lastStatsSave = now;
  desk.storage.set('stats', {
    distM: Math.round(stats.distM), maxSpd: Math.round(stats.maxSpd),
    hits: stats.hits, healed: stats.healed, ringScore: stats.ringScore,
    bestCombo: stats.bestCombo, airdrops: stats.airdrops, volleys: stats.volleys,
    starsCaught: stats.starsCaught || 0,
  });
}

// ---------- 布局、Dock 动态感知与卡皮巴拉双向联动 ----------
let space = null, prevDock = null, now = time(), panelOpen = false;
let spaceWinSig = '';
let winField = { list: [], entries: [], byId: new Map() };
let prevWinRects = new Map();
let prevIsland = null;
let islandReactCd = 0;
let popupScatterCd = 0;
let lastGlobalAutoMorphAt = 0;
let capyAck = false;
let capyPeers = [];
let otherPeers = [];
const explicitPeerIds = new Set();
const genericPeerIds = new Set();
let genericWindCd = 0;
let nextAutoHatAt = 0;

let menuCtx = { kind: 'bar', slot: '' };
let menuResetTimer = 0;
let lastMenuSig = '';

const validRect = o => o && [o.x, o.y, o.w, o.h].every(Number.isFinite) && o.w > 0 && o.h > 0;
const floorY = s => (s?.bar?.low ? s.bar.y : (s?.h ?? 1080));
const barTop = s => (s?.bar && !s.bar.low ? s.bar.y + s.bar.h : 0);

// 顶栏净空停栖区段计算（避开顶栏图标/文字/时钟与灵动岛）
function computeTopBarSpots() {
  if (!space) return { segs: [[80, 400]], y: 22, barH: 32, onBar: false };
  const bar = space.bar && !space.bar.low ? space.bar : null;
  const fullL = bar ? (bar.x + 18) : 36;
  const fullR = bar ? (bar.x + bar.w - 18) : (space.w - 36);
  const holes = [];
  if (bar && Array.isArray(bar.items)) {
    for (const it of bar.items) {
      holes.push([bar.x + it.x - 8, bar.x + it.x + it.w + 8]);
    }
  }
  if (space.island) {
    holes.push([space.island.x - 14, space.island.x + space.island.w + 14]);
  }
  let segs = cutIntervals(fullL, fullR, holes).filter(([a, b]) => b - a >= 44);
  if (!segs.length) {
    // 顶栏图标极满时，安全回退到顶栏正下方窄带
    const fallbackHoles = space.island ? [[space.island.x - 12, space.island.x + space.island.w + 12]] : [];
    segs = cutIntervals(36, space.w - 36, fallbackHoles).filter(([a, b]) => b - a >= 48);
    if (!segs.length) segs = [[36, Math.max(120, space.w - 36)]];
    const y = bar ? (bar.y + bar.h + 18) : 26;
    return { segs, y, barH: bar ? bar.h : 32, onBar: false };
  }
  const y = bar ? (bar.y + bar.h * 0.56) : 24;
  return { segs, y, barH: bar ? bar.h : 32, onBar: !!bar };
}

function pickTopBarAnchor(idx, preferredX = null) {
  const info = computeTopBarSpots();
  const bar = space?.bar && !space.bar.low ? space.bar : null;
  const minX = bar ? (bar.x + 24) : 32;
  const maxX = bar ? (bar.x + bar.w - 24) : ((space?.w ?? 1280) - 32);
  if (Number.isFinite(preferredX)) {
    // 保留用户落点作为起始位置，但巡游范围放宽到整段顶栏净空（不再锁死在 ±28px 小笼子里）
    const px = clamp(preferredX, minX, maxX);
    const seg = info.segs.find(([a, b]) => px >= a - 14 && px <= b + 14)
      ?? info.segs.slice().sort((s1, s2) => Math.min(Math.abs(px - s1[0]), Math.abs(px - s1[1])) - Math.min(Math.abs(px - s2[0]), Math.abs(px - s2[1])))[0];
    const segL = seg ? Math.max(minX, seg[0] + 18) : minX;
    const segR = seg ? Math.min(maxX, seg[1] - 18) : maxX;
    return {
      x: px,
      y: info.y,
      l: Math.min(segL, px),
      r: Math.max(segR, px),
      barH: info.barH,
      onBar: info.onBar,
      segs: info.segs,
    };
  }
  // 按净空段宽度加权分配各宠物不拥挤
  const sorted = [...info.segs].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
  const seg = sorted[idx % sorted.length];
  const slotInSeg = Math.floor(idx / sorted.length);
  const segW = Math.max(24, seg[1] - seg[0]);
  const frac = ((slotInSeg + 1) / (Math.ceil(Math.max(1, planes.length) / sorted.length) + 1));
  const x = clamp(seg[0] + segW * frac, seg[0] + 18, seg[1] - 18);
  return { x, y: info.y, l: seg[0] + 18, r: seg[1] - 18, barH: info.barH, onBar: info.onBar, segs: info.segs };
}

// 9 款连续巡航/游弋系形态（在顶栏/屏边/底部/Dock/窗顶均保持丝滑律动，绝不每 2 秒 0 速死冻）
const CONTINUOUS_FORMS = new Set(['dragon', 'ufo', 'koi', 'boat', 'plane', 'swallow', 'phoenix', 'shuriken', 'rocket']);

// 按贴图实测脚掌/船底像素比例计算水平停靠时的贴地偏移（杜绝悬空或下陷）
function surfaceFootOffset(form, sz = planeSize()) {
  if (form === 'fox') return sz * 0.29;
  if (form === 'crab') return sz * 0.25;
  if (form === 'frog') return sz * 0.23;
  if (form === 'boat' || form === 'koi') return sz * 0.22;
  return sz * 0.24;
}

// 屏幕最底边（物理硬边，下方 0px 余量）额外抬高 0.14*sz，避免脚掌/船底/火凤尾尖被显示器下沿裁切
function floorFootOffset(form, sz = planeSize()) {
  return surfaceFootOffset(form, sz) + sz * 0.14;
}

// 宿主 Direct2D sprite 矩阵（先水平翻转 s，再顺时针旋转 rot）：
// Head(+X)' = (s*cos(rot), s*sin(rot))；Feet(+Y)' = (-sin(rot), cos(rot))。
// 墙面/侧栏统一令脚掌/肚皮朝墙（左壁 rot=90°，右壁 rot=270°），并用 flip=(wallInward*faceY)<0 严格保证向上移头朝上、向下移头朝下！
function wallSurfaceOrient(wallInward, faceY, pitchInward = 0) {
  const fy = faceY < 0 ? -1 : 1;
  const baseDeg = wallInward > 0 ? 90 : 270;
  const flip = (wallInward * fy) < 0;
  const drawDeg = degNorm(baseDeg - (wallInward * fy) * pitchInward);
  return { flip, drawDeg };
}

// 侧栏 Dock 与左右屏边垂直安全走廊计算（紧贴屏边/侧栏内沿，杜绝 70px 悬空侵入窗口）
function computeSideWallMetrics(dir, sz = planeSize(), useSideDock = false) {
  const effSz = clamp(Math.round(sz * 0.84), 56, 112);
  if (!space) return { dir: dir < 0 ? -1 : 1, baseX: dir < 0 ? 22 : 1258, minY: 80, maxY: 640, kind: useSideDock ? 'side_dock' : 'wall', effSz };
  const side = dir < 0 ? -1 : 1;
  const half = effSz * 0.36;
  const top = barTop(space);
  const floor = floorY(space);
  const d = space.dock;
  const matchSideDock = d && ((d.pos === 1 && side < 0) || (d.pos === 2 && side > 0));
  const baseX = matchSideDock
    ? (side < 0 ? (d.x + d.w + effSz * 0.26) : (d.x - effSz * 0.26))
    : (side < 0 ? Math.max(24, effSz * 0.34) : Math.min(space.w - 24, space.w - effSz * 0.34));
  let minY = top + half + 12;
  let maxY = floor - half - 18;
  if (useSideDock && matchSideDock) {
    minY = Math.max(minY, d.y + half * 0.75);
    maxY = Math.min(maxY, d.y + d.h - half * 0.75);
  }
  if (maxY < minY + 40) {
    minY = top + half + 12;
    maxY = Math.max(minY + 48, floor - half - 18);
  }
  return { dir: side, baseX, minY, maxY, kind: (useSideDock && matchSideDock) ? 'side_dock' : 'wall', effSz };
}

// 底部 / 底部 Dock / 窗顶三大水平固定区的硬边界走廊（含巡航高度与贴地高度，彻底杜绝飞碟或飞行形态漂出固定区）
function getZoneCorridor(p, zone) {
  if (!space) return null;
  const sz = p?.size ?? planeSize();
  const form = p?.form ?? 'plane';
  const half = sz * 0.36;
  const top = barTop(space);
  const floor = floorY(space);
  const footOff = surfaceFootOffset(form, sz);

  if (zone === 'dock') {
    const surf = getBottomDockSurface(sz);
    if (surf) {
      const minX = Math.min(surf.l, surf.r);
      const maxX = Math.max(surf.l, surf.r);
      return {
        kind: 'dock',
        minX,
        maxX,
        minY: Math.max(top + half + 10, surf.deckY - 82),
        maxY: surf.deckY - footOff,
        cruiseY: Math.max(top + half + 18, surf.deckY - 40),
        surfaceY: surf.deckY - footOff,
        deckY: surf.deckY,
      };
    }
  }
  if (zone === 'win') {
    const spots = listExposedWinSpots(sz);
    if (spots.length) {
      const assigned = p?.perch?.kind === 'win' ? spots.find(s => s.id === p.perch.id) : null;
      const best = assigned ?? spots.slice().sort((a, b) =>
        Math.hypot(clamp(p.x, a.l, a.r) - p.x, a.y - p.y) - Math.hypot(clamp(p.x, b.l, b.r) - p.x, b.y - p.y)
      )[0];
      const wY = best.w.y;
      return {
        kind: 'win',
        id: best.id,
        minX: best.l,
        maxX: best.r,
        minY: Math.max(top + half + 10, wY - 98),
        maxY: wY - footOff,
        cruiseY: Math.max(top + half + 18, wY - 42),
        surfaceY: wY - footOff,
        winY: wY,
      };
    }
  }
  if (zone === 'bottom' || zone === 'dock' || zone === 'win') {
    const fOff = floorFootOffset(form, sz);
    return {
      kind: 'floor',
      minX: half,
      maxX: Math.max(half + 24, space.w - half),
      minY: Math.max(top + half + 12, floor - 138),
      maxY: floor - fOff,
      cruiseY: Math.max(top + half + 20, floor - 74),
      surfaceY: floor - fOff,
    };
  }
  return null;
}

// 底部 Dock 与前景窗顶辅助查询
function getBottomDockSurface(sz = planeSize()) {
  if (!space?.dock || space.dock.pos !== 0) return null;
  const half = sz * 0.36;
  const l = space.dock.x + half;
  const r = space.dock.x + space.dock.w - half;
  if (r <= l + 12) return null;
  return { l, r, y: space.dock.y - sz * 0.24, deckY: space.dock.y, dock: space.dock };
}

function listExposedWinSpots(sz = planeSize()) {
  if (!space) return [];
  const half = sz * 0.36;
  const out = [];
  for (const entry of winField.entries) {
    const segs = exposedWinPerchSegments(entry.w, entry.idx, half);
    for (const [l, r] of segs) {
      out.push({ id: entry.w.id, w: entry.w, idx: entry.idx, l, r, y: entry.w.y - sz * 0.22 });
    }
  }
  return out;
}

// 窗口顶边停栖净空：避开紧贴顶栏的上方窄带
function winHasTopClearance(w, size = planeSize()) {
  if (!w || !space) return false;
  const minTopY = barTop(space) + Math.max(128, size * 1.38);
  return w.y >= minTopY && w.y <= floorY(space) - 34;
}

// 区间挖洞：从 [l, r] 中扣除被遮挡的区段
function cutIntervals(l, r, holes) {
  let segs = [[l, r]];
  for (const [hl, hr] of holes) {
    if (hr <= l || hl >= r) continue;
    const next = [];
    for (const [a, b] of segs) {
      if (hr <= a || hl >= b) { next.push([a, b]); continue; }
      if (hl > a) next.push([a, hl]);
      if (hr < b) next.push([hr, b]);
    }
    segs = next;
    if (!segs.length) break;
  }
  return segs;
}

function segContains(segs, v, slack = 4) {
  if (!segs || !segs.length) return null;
  for (const seg of segs) {
    if (v >= seg[0] - slack && v <= seg[1] + slack) return seg;
  }
  return null;
}

// 2D 矩形并集遮挡判断：目标窗口（扣 4px 边缘误差）是否已被前方一个或多个前景窗完全盖住
function isRectCoveredByFrontJs(target, frontList) {
  const l = target.x + 4, t = target.y + 4, r = target.x + target.w - 4, b = target.y + target.h - 4;
  if (r <= l || b <= t) return true;
  let pieces = [[l, t, r, b]];
  for (const f of frontList) {
    if (!pieces.length) return true;
    const fl = f.x, ft = f.y, fr = f.x + f.w, fb = f.y + f.h;
    const next = [];
    for (const [pl, pt, pr, pb] of pieces) {
      if (fr <= pl || fl >= pr || fb <= pt || ft >= pb) { next.push([pl, pt, pr, pb]); continue; }
      if (ft > pt) next.push([pl, pt, pr, ft]);
      if (fb < pb) next.push([pl, fb, pr, pb]);
      const mt = Math.max(pt, ft), mb = Math.min(pb, fb);
      if (mb > mt) {
        if (fl > pl) next.push([pl, mt, fl, mb]);
        if (fr < pr) next.push([fr, mt, pr, mb]);
      }
    }
    pieces = next.filter(([a, c, d, e]) => (d - a) >= 12 && (e - c) >= 12);
    if (pieces.length > 128) break;
  }
  return pieces.length === 0;
}

// 统一可见窗口场（每次 space 事件重建一次，零帧内开销）：
// 1) 前台单窗或多窗联合盖住的后台窗直接剔除（只看最前方）；
// 2) 未被盖住的多窗自动叠加：为每窗分别预计算「前景遮挡后可见边 (vis*Segs)」与「多窗 2D 并集外轮廓边 (outer*Segs)」。
function rebuildWinField() {
  const raw = space?.windows ?? [];
  const visible = [];
  for (const w of raw) {
    if (!validRect(w)) continue;
    if (isRectCoveredByFrontJs(w, visible)) continue;
    visible.push(w);
  }
  const entries = [];
  const byId = new Map();
  for (let wi = 0; wi < visible.length; wi++) {
    const w = visible[wi];
    const topHolesFront = [], botHolesFront = [], leftHolesFront = [], rightHolesFront = [];
    const topHolesOuter = [], leftHolesOuter = [], rightHolesOuter = [];
    const wy2 = w.y + w.h, wx2 = w.x + w.w;
    for (let oi = 0; oi < visible.length; oi++) {
      if (oi === wi) continue;
      const o = visible[oi];
      const oy2 = o.y + o.h, ox2 = o.x + o.w;
      if (oi < wi) {
        if (o.y <= w.y + 6 && oy2 >= w.y - 6) topHolesFront.push([o.x - 4, ox2 + 4]);
        if (o.y <= wy2 + 8 && oy2 >= wy2 - 8) botHolesFront.push([o.x - 4, ox2 + 4]);
        if (o.x <= w.x + 6 && ox2 >= w.x - 6) leftHolesFront.push([o.y - 4, oy2 + 4]);
        if (o.x <= wx2 + 6 && ox2 >= wx2 - 6) rightHolesFront.push([o.y - 4, oy2 + 4]);
      }
      // 外轮廓并集扣洞：凡另一可见窗覆盖本边外侧（无论前后），该处即为多窗叠加内部接缝，不作为硬反弹外墙
      if (o.y < w.y - 4 && oy2 >= w.y + 2) topHolesOuter.push([o.x - 4, ox2 + 4]);
      if (o.x < w.x - 4 && ox2 >= w.x + 2) leftHolesOuter.push([o.y - 4, oy2 + 4]);
      if (o.x <= wx2 - 2 && ox2 > wx2 + 4) rightHolesOuter.push([o.y - 4, oy2 + 4]);
    }
    const visTopSegs = cutIntervals(w.x, wx2, topHolesFront).filter(([a, b]) => b - a >= 32);
    const visBotSegs = cutIntervals(w.x + 14, wx2 - 14, botHolesFront).filter(([a, b]) => b - a >= 120);
    const visLeftSegs = cutIntervals(w.y + 12, wy2 - 12, leftHolesFront).filter(([a, b]) => b - a >= 36);
    const visRightSegs = cutIntervals(w.y + 12, wy2 - 12, rightHolesFront).filter(([a, b]) => b - a >= 36);
    const outerTopSegs = cutIntervals(w.x, wx2, [...topHolesFront, ...topHolesOuter]).filter(([a, b]) => b - a >= 48);
    const outerLeftSegs = cutIntervals(w.y + 12, wy2 - 12, [...leftHolesFront, ...leftHolesOuter]).filter(([a, b]) => b - a >= 48);
    const outerRightSegs = cutIntervals(w.y + 12, wy2 - 12, [...rightHolesFront, ...rightHolesOuter]).filter(([a, b]) => b - a >= 48);
    const entry = { w, idx: wi, visTopSegs, visBotSegs, visLeftSegs, visRightSegs, outerTopSegs, outerLeftSegs, outerRightSegs };
    entries.push(entry);
    byId.set(w.id, entry);
  }
  winField = { list: visible, entries, byId };
}

function frontWinEntryAt(x, y, pad = 0) {
  for (const e of winField.entries) {
    const w = e.w;
    if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) return e;
  }
  return null;
}

function frontWinAt(x, y, pad = 0) {
  return frontWinEntryAt(x, y, pad)?.w ?? null;
}

// Z 序遮挡检测（只看真实可见窗口队列中排在前面的前景窗）
function isPointOccludedByFrontWin(winIdx, x, y, pad = 4) {
  const wins = winField.list;
  for (let j = 0; j < winIdx && j < wins.length; j++) {
    const o = wins[j];
    if (x >= o.x - pad && x <= o.x + o.w + pad && y >= o.y - pad && y <= o.y + o.h + pad) return true;
  }
  return false;
}

// 窗口顶边安全停栖总区间（避开左上角图标区 56px 与右上角标题栏按钮区 180px）
function winPerchBounds(w, half) {
  if (!w || w.w < 280) return null;
  if (space && !winHasTopClearance(w, half / 0.36)) return null;
  const l = Math.max(half, w.x + Math.max(half, 56));
  const r = Math.min(space ? space.w - half : w.x + w.w, w.x + w.w - Math.max(half, 180));
  return r > l + Math.max(96, half * 2.8) ? { l, r } : null;
}

// 计算窗口顶边真正暴露（未被前方前景窗或灵动岛遮挡）的可停栖区段列表
function exposedWinPerchSegments(w, _winIdx, half) {
  if (!w || !space) return [];
  const entry = winField.byId.get(w.id);
  if (!entry) return [];
  const base = winPerchBounds(w, half);
  if (!base) return [];
  const wins = winField.list;
  const holes = [];
  for (let j = 0; j < entry.idx; j++) {
    const o = wins[j];
    if (o.y < w.y + 8 && o.y + o.h > w.y - half * 1.8) {
      holes.push([o.x - half * 0.8, o.x + o.w + half * 0.8]);
    }
  }
  if (space.island?.open && space.island.y < w.y + 8 && space.island.y + space.island.h > w.y - half * 1.8) {
    holes.push([space.island.x - half, space.island.x + space.island.w + half]);
  }
  const minW = Math.max(96, half * 2.8);
  return cutIntervals(base.l, base.r, holes).filter(([a, b]) => b - a >= minW);
}

// 查找坐标 x 处窗口顶边是否暴露在最前方，若被前方窗口遮挡则返回 null
function winPerchSpotAt(w, winIdx, half, x) {
  const segs = exposedWinPerchSegments(w, winIdx, half);
  for (const [l, r] of segs) {
    if (x >= l - 10 && x <= r + 10) return { l, r };
  }
  return null;
}

// 外轮廓侧壁窄走廊准入：仅与屏幕边和其它可见窗的真实外轮廓侧壁测距，彻底无视被挡后台窗
function outerSideHasClearance(entry, side, y, minGap) {
  if (!space || !entry) return false;
  const w = entry.w;
  if (side === 'left') {
    if (w.x < minGap) return false;
    for (const oe of winField.entries) {
      if (oe === entry) continue;
      if (!segContains(oe.outerRightSegs, y, 14)) continue;
      const gap = w.x - (oe.w.x + oe.w.w);
      if (gap >= -12 && gap < minGap) return false;
    }
    return true;
  }
  const rightEdge = w.x + w.w;
  if (space.w - rightEdge < minGap) return false;
  for (const oe of winField.entries) {
    if (oe === entry) continue;
    if (!segContains(oe.outerLeftSegs, y, 14)) continue;
    const gap = oe.w.x - rightEdge;
    if (gap >= -12 && gap < minGap) return false;
  }
  return true;
}

function sideWallHasClearance(w, side, minGap) {
  if (!space || !w) return false;
  const entry = winField.byId.get(w.id);
  if (!entry) return false;
  return outerSideHasClearance(entry, side, w.y + w.h * 0.5, minGap);
}

function findWinAt(x, y) {
  return frontWinAt(x, y)?.id ?? 'screen';
}

function sendPeer(to, data) {
  if (typeof desk.send !== 'function') return false;
  try { desk.send(to, data); return true; } catch { return false; }
}

function broadcastGenericPeers(data) {
  if (!on('capy', '1') || !genericPeerIds.size) return;
  for (const pid of genericPeerIds) sendPeer(pid, data);
}

function updateCapyPeers(rawList) {
  if (!Array.isArray(rawList)) return;
  const raw = rawList.filter(e =>
    e && e.id === 'capybara' && e.hit !== false
    && Number.isFinite(e.x) && Number.isFinite(e.y) && e.w >= 42 && e.h >= 36
    && !/^(toy|o\d|orange|fx|say)/i.test(String(e.name || ''))
  );
  const next = raw.map(e => ({
    peerId: 'capybara', name: String(e.name), x: e.x, y: e.y, w: e.w, h: e.h,
    cx: e.x + e.w * 0.5,
    headY: e.y + e.h * 0.34,
    footY: e.y + e.h * 0.94,
    isTop: true,
  }));
  for (const c of next) {
    for (const o of next) {
      if (o === c) continue;
      if (Math.abs(o.cx - c.cx) < Math.max(c.w, o.w) * 0.45 && o.y + o.h * 0.72 < c.y + c.h * 0.52) {
        c.isTop = false;
        break;
      }
    }
  }
  const rawOther = rawList.filter(e =>
    e && e.id && e.id !== 'capybara' && e.id !== 'paper-plane' && e.hit !== false
    && Number.isFinite(e.x) && Number.isFinite(e.y) && e.w >= 36 && e.w <= 420 && e.h >= 32 && e.h <= 420
    && !/^(toy|o\d|orange|fx|say|aim|scar|tip|bg|mask|hud|shadow|prop|bullet)/i.test(String(e.name || ''))
  );
  const nextOther = rawOther.map(e => ({
    peerId: String(e.id),
    key: `${e.id}:${e.name}`,
    name: String(e.name), x: e.x, y: e.y, w: e.w, h: e.h,
    cx: e.x + e.w * 0.5,
    headY: e.y + e.h * 0.34,
    footY: e.y + e.h * 0.94,
    isTop: true,
  }));
  for (const c of nextOther) {
    for (const o of nextOther) {
      if (o === c) continue;
      if (Math.abs(o.cx - c.cx) < Math.max(c.w, o.w) * 0.45 && o.y + o.h * 0.72 < c.y + c.h * 0.52) {
        c.isTop = false;
        break;
      }
    }
  }
  genericPeerIds.clear();
  for (const pid of explicitPeerIds) {
    if (genericPeerIds.size < 16) genericPeerIds.add(pid);
  }
  for (const o of nextOther) {
    if (genericPeerIds.size < 16) genericPeerIds.add(o.peerId);
  }

  const prevByName = new Map(capyPeers.map(c => [c.name, c]));
  const prevOtherByKey = new Map(otherPeers.map(o => [o.key, o]));
  capyPeers = next;
  otherPeers = nextOther;

  const allTracked = [
    ...next.map(c => ({ ...c, prev: prevByName.get(c.name) })),
    ...nextOther.map(o => ({ ...o, prev: prevOtherByKey.get(o.key) })),
  ];

  let woke = false;
  for (const p of planes) {
    if (p.mode === 'respawn' || p.mode === 'aim') continue;

    // 1) 头顶折纸帽 / 鼻尖蝴蝶跟随卡皮巴拉或第三方桌宠同步位移
    if (p.mode === 'perch' && (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose')) {
      const pid = p.perch.peerId || 'capybara';
      const cur = pid === 'capybara'
        ? next.find(c => c.name === p.perch.capyName)
        : nextOther.find(o => o.peerId === pid && o.name === p.perch.capyName);
      if (!cur || !cur.isTop) {
        p.takeoff(rand(-220, 220), -rand(220, 320), p.form === 'butterfly' ? L('蝴蝶轻盈起飞～', 'Butterfly fluttered off~') : L('折纸帽展开起飞咯！', 'Origami hat unfolded!'));
        woke = true;
        continue;
      }
      const prev = pid === 'capybara' ? prevByName.get(cur.name) : prevOtherByKey.get(cur.key);
      const dy = prev ? cur.headY - prev.headY : 0;
      const dx = prev ? cur.cx - prev.cx : 0;
      if (dy < -32 || Math.hypot(dx, dy) > 95) {
        p.takeoff(clamp(dx * 5, -340, 340), -rand(220, 320));
        woke = true;
      } else if (Math.abs(dx) >= 0.4 || Math.abs(dy) >= 0.4) {
        if (p.perch.kind === 'capy_nose') {
          p.x = cur.cx + cur.w * 0.16;
          p.y = cur.headY - cur.h * 0.04;
        } else {
          p.x = cur.cx;
          p.y = cur.headY - clamp(cur.w * 0.14, 10, 18);
          p.hatSize = clamp(cur.w * 0.44, 34, 52);
        }
        p.draw(false);
      }
      continue;
    }

    // 2) 卡皮巴拉或其他桌宠真正从上方跳落/坐踩中折纸（严格要求竖直向下位移 cDy >= 2.6 且脚底自上压入）-> 才压扁变成薄薄一张纸！平地擦肩走路绝不误踩
    const grounded = p.mode === 'perch' || p.mode === 'sail' || p.mode === 'walk' || p.mode === 'flat' || (p.form === 'frog' && p.mode === 'glide' && Math.abs(p.vy) < 160);
    if (grounded && allTracked.length) {
      let steppedBy = null;
      let brushedBy = null;
      for (const c of allTracked) {
        const prev = c.prev;
        if (!prev) continue;
        const cDy = c.footY - prev.footY;
        const horizCenter = Math.abs(c.cx - p.x) < c.w * 0.28 + p.size * 0.14;
        const isTopDownStomp = cDy >= 2.6
          && horizCenter
          && prev.footY <= p.y + p.size * 0.12
          && c.footY >= p.y - p.size * 0.22
          && c.footY <= p.y + p.size * 0.36;
        if (isTopDownStomp) {
          steppedBy = { c, cDy };
          break;
        }
        if (p.mode === 'flat' && horizCenter && Math.abs(c.footY - (p.y + p.size * 0.24)) < 26) {
          steppedBy = { c, cDy: 0 };
          break;
        }
        if (!brushedBy && Math.abs(cDy) < 2.6 && Math.abs(c.cx - p.x) < c.w * 0.34 + p.size * 0.10 && Math.abs(c.footY - (p.y + p.size * 0.22)) < 32) {
          brushedBy = c;
        }
      }
      if (steppedBy) {
        const { c } = steppedBy;
        if (p.form === 'crab' && p.mode === 'walk') {
          const dir = p.x >= c.cx ? 1 : -1;
          p.crabDir = dir;
          p.crabBurstVel = dir * 420;
          p.crabSnapUntil = now + 1.05;
          spawnBurst('stars', p.x, p.y - 8);
          sendPeer(c.peerId, { t: 'origami_act', form: 'crab', act: 'crab_dodge', name: c.name, x: Math.round(p.x), y: Math.round(p.y), dir });
          woke = true;
        } else if (p.mode === 'flat') {
          p.flatUntil = Math.max(p.flatUntil, now + 0.9);
        } else if (now > p.squashCd && (p.form === 'frog' || p.form === 'plane' || p.form === 'boat' || p.form === 'shuriken')) {
          if (p.form === 'boat') spawnBurst('water_wave', p.x, p.y + p.size * 0.22, { dir: 0 });
          p.squashToFlatPaper(c.name, p.form === 'frog' ? 3.4 : 2.8);
          sendPeer(c.peerId, { t: 'origami_act', form: p.form, act: 'frog_squashed', name: c.name, x: Math.round(p.x), y: Math.round(p.y) });
          woke = true;
        }
        continue;
      } else if (brushedBy && p.form === 'frog' && p.mode === 'perch' && now > p.capyBonkCd) {
        p.capyBonkCd = now + 4.5;
        const hopDir = p.x >= brushedBy.cx ? 1 : -1;
        p.frogFace = hopDir;
        p.frogLeapNow(hopDir * rand(170, 260), -rand(420, 560));
        woke = true;
        continue;
      }
    }

    // 3) 检测到附近卡皮巴拉或第三方桌宠腾空起跳 -> 停栖的青蛙有 65% 概率同步跟着跳起伴跳！
    if (p.form === 'frog' && p.mode === 'perch' && now > p.capyBonkCd) {
      for (const c of allTracked) {
        const prev = c.prev;
        if (!prev) continue;
        const cDy = c.headY - prev.headY;
        if (cDy < -5.5 && Math.hypot(c.cx - p.x, c.footY - p.y) < 330) {
          p.capyBonkCd = now + 2.5;
          if (Math.random() < 0.65) {
            p.frogFace = c.cx >= p.x ? 1 : -1;
            p.frogStretchUntil = now + 0.20;
            p.takeoff(p.frogFace * rand(150, 260), -rand(520, 690));
            spawnBurst('stars', p.x, p.y);
            woke = true;
          }
          break;
        }
      }
    }
  }
  if (woke) wake();
}

function pollCapyPeers() {
  if (typeof desk.peers === 'function') {
    try {
      const all = desk.peers('');
      if (Array.isArray(all)) updateCapyPeers(all);
      else {
        const cap = desk.peers('capybara');
        if (Array.isArray(cap)) updateCapyPeers(cap);
      }
    } catch {}
  }
}

// 保留空操作静音占位，确保任何场景不主动弹窗说话（纸条卡片已按需求彻底移除）
function showTip() {}

// ---------- 高清动态特效池（fx0, fx1）与独立物理投递队列（deliveries；降频 30Hz 绘制，投递永不被装饰粒子/特效开关/图层回收吞掉） ----------
function allocFxSlot(isDelivery = false) {
  const maxFx = planes.length > 6 ? 1 : FX_SLOTS.length;
  const usedSlots = () => {
    const s = new Set();
    for (const b of fxBursts) if (b.slot) s.add(b.slot);
    for (const d of deliveries) if (d.slot) s.add(d.slot);
    return s;
  };
  const evictDecorative = () => {
    const idx = fxBursts.findIndex(b => b.slot);
    if (idx < 0) return '';
    const [old] = fxBursts.splice(idx, 1);
    setLayer(old.slot, null);
    return old.slot;
  };
  while (usedSlots().size >= maxFx) {
    if (!evictDecorative()) break;
  }
  const used = usedSlots();
  const free = FX_SLOTS.slice(0, maxFx).find(s => !used.has(s));
  if (free) return free;
  const reclaimed = evictDecorative();
  if (reclaimed) return reclaimed;
  // 装饰粒子不挤占/淘汰在途炸弹或空投伞；物理投递在槽位全被其他投递占满时走无图层模式保证准时结算 onHit
  return isDelivery ? '' : null;
}

function spawnBurst(kind, cx, cy, opts = {}) {
  if (!space || space.full) return;
  const isDelivery = kind === 'chute' || kind === 'bomb' || kind === 'star';
  // 关闭视觉特效时，仅保留带物理/回调投递功能的空投伞、许愿星与轰炸纸团本体，全部粒子/光圈/水波/风带零创建！
  if (!isFxOn() && !isDelivery) return;
  const comic = isComic(), slot = allocFxSlot(isDelivery);
  if (slot === null) return;
  const mf = morphFile();
  let w = 260, h = 260, dur = 0.56;
  const items = [];

  if (kind === 'impact' || kind === 'pierce' || kind === 'warp') {
    w = 270; h = 270; dur = kind === 'pierce' ? 0.62 : 0.52;
    const count = kind === 'warp' ? 8 : 9;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(110, kind === 'pierce' ? 400 : 310);
      const useMorph = kind === 'warp' || (opts.ammo === 'slash' && i % 2 === 0);
      const file = useMorph ? mf : FX_FILE;
      const rows = useMorph ? MORPH_ROWS : 4;
      const cell = useMorph
        ? (i % 2 ? MORPH.STAR : MORPH.PETAL)
        : (opts.fire ? (i % 3 === 0 ? FX.FLAME : FX.EMBER) : (opts.ammo === 'glass' ? FX.SHARD : FX.CONFETTI));
      items.push({ x: w / 2, y: h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, sz: rand(16, 26), rot: rand(0, 360), vrot: rand(-420, 420), g: kind === 'warp' ? 110 : 620, cell, file, rows });
    }
    const comicCell = comic ? (kind === 'warp' ? FX.COMIC[2] : any([FX.COMIC[0], FX.COMIC[1]])) : -1;
    const spdK = opts.speed ? clamp((opts.speed - 180) / 1100, 0.50, 1.65) : 1.0;
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h / 2, w, h, born: now, lastDraw: 0, dur, kind, items, comic, fire: !!opts.fire, warp: kind === 'warp', comicStar: comicCell, spdK });
  } else if (kind === 'stars' || kind === 'hearts' || kind === 'firework' || kind === 'splash' || kind === 'lotus') {
    w = kind === 'firework' ? 310 : 240;
    h = kind === 'firework' ? 310 : 240;
    dur = kind === 'firework' ? 0.92 : (kind === 'lotus' ? 1.15 : 0.64);
    const count = kind === 'firework' ? 10 : (kind === 'lotus' ? 5 : 8);
    for (let i = 0; i < count; i++) {
      const a = kind === 'splash' ? rand(-Math.PI * 0.92, -Math.PI * 0.08) : (i / count) * Math.PI * 2 + rand(-0.22, 0.22);
      const sp = kind === 'firework' ? rand(140, 310) : (kind === 'lotus' ? rand(48, 125) : rand(80, 200));
      let cell = MORPH.STAR;
      if (kind === 'lotus') cell = i === 0 ? MORPH.ORIGAMI_LOTUS : (i % 2 ? MORPH.PETAL : MORPH.STAR);
      else if (kind === 'hearts') cell = i % 3 === 0 ? MORPH.PETAL : MORPH.HEART;
      else if (kind === 'firework') cell = [MORPH.STAR, MORPH.PETAL, MORPH.HEART, MORPH.ORIGAMI_LOTUS][i % 4];
      else if (kind === 'splash') cell = i % 2 === 0 ? MORPH.PETAL : MORPH.STAR;
      else cell = i % 2 === 0 ? MORPH.STAR : MORPH.PETAL;
      items.push({
        x: w / 2, y: h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'hearts' || kind === 'lotus' ? 105 : 65),
        sz: kind === 'lotus' && i === 0 ? 44 : rand(18, kind === 'firework' ? 28 : 24), rot: rand(0, 360), vrot: rand(-260, 260),
        g: kind === 'hearts' || kind === 'lotus' ? 110 : (kind === 'splash' ? 460 : 280), cell, file: mf, rows: MORPH_ROWS,
      });
    }
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h / 2, w, h, born: now, lastDraw: 0, dur, kind, items, comic, fire: kind === 'firework', comicStar: comic ? FX.COMIC[1] : -1 });
  } else if (kind === 'shards') {
    w = 290; h = 270; dur = 0.80;
    for (let i = 0; i < 9; i++) {
      items.push({ x: w / 2 + rand(-70, 70), y: 44 + rand(-20, 30), vx: rand(-150, 150), vy: rand(-100, 30), sz: rand(18, 28), rot: rand(0, 360), vrot: rand(-360, 360), g: 860, cell: FX.SHARD, file: FX_FILE, rows: 4 });
    }
    fxBursts.push({ slot, x: cx - w / 2, y: cy - 44, w, h, born: now, lastDraw: 0, dur, kind, items, comic, comicStar: -1 });
  } else if (kind === 'wind') {
    w = 260; h = 150; dur = 0.42;
    const dir = opts.dir >= 0 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      items.push({ x: dir > 0 ? 30 : w - 30, y: 28 + i * 28, vx: dir * rand(380, 540), sz: rand(34, 48), flip: dir < 0 });
    }
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h / 2, w, h, born: now, lastDraw: 0, dur, kind, items, comic, comicStar: -1 });
  } else if (kind === 'confetti' || kind === 'ash') {
    w = 250; h = 250; dur = kind === 'ash' ? 0.88 : 0.66;
    for (let i = 0; i < 9; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = kind === 'ash' ? rand(35, 120) : rand(95, 270);
      const useStar = kind === 'confetti' && i % 3 === 0;
      items.push({
        x: w / 2, y: h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'ash' ? 20 : 100),
        sz: rand(16, 24), rot: rand(0, 360), vrot: rand(-420, 420), g: kind === 'ash' ? 140 : 420,
        cell: useStar ? MORPH.STAR : (kind === 'ash' ? (i % 2 ? FX.EMBER : FX.SHARD) : FX.CONFETTI),
        file: useStar ? mf : FX_FILE, rows: useStar ? MORPH_ROWS : 4,
      });
    }
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h / 2, w, h, born: now, lastDraw: 0, dur, kind, items, comic, comicStar: -1 });
  } else if (kind === 'water_wave') {
    w = 290; h = 150; dur = 0.62;
    const dir = Number(opts.dir) || 0;
    for (let i = 0; i < 8; i++) {
      const spread = dir !== 0 ? (dir > 0 ? rand(-0.35, 1.1) : rand(Math.PI - 1.1, Math.PI + 0.35)) : rand(-Math.PI * 0.92, -Math.PI * 0.08);
      const sp = rand(90, 220);
      items.push({
        x: w / 2 + rand(-14, 14), y: h * 0.66,
        vx: Math.cos(spread) * sp + dir * 70, vy: -Math.abs(Math.sin(spread) * sp) - rand(70, 160),
        sz: rand(2.6, 5.2), g: 580,
      });
    }
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h * 0.66, w, h, born: now, lastDraw: 0, dur, kind, dir, items, comic, comicStar: -1 });
  } else if (kind === 'chute' || kind === 'bomb') {
    w = 180; h = 380;
    const tx = clamp(cx - w / 2, 0, Math.max(0, space.w - w));
    const ty = clamp(cy - 20, barTop(space), Math.max(barTop(space), space.h - h));
    const x0 = cx - tx, y0 = Math.max(24, cy - ty);
    const targetY = clamp((opts.floorY ?? floorY(space)) - ty - 14, 60, h - 22);
    const vx0 = opts.vx ?? 0;
    const vy0 = kind === 'chute' ? 108 : (opts.vy ?? 80);
    dur = kind === 'chute' ? Math.max(3.6, Math.max(0, targetY - y0) / 108 + 0.9) : 1.5;
    deliveries.push({
      slot, x: tx, y: ty, w, h, born: now, lastDraw: 0, dur, kind,
      x0, y0, vx0, vy0, targetY, gift: !!opts.gift,
      onHit: opts.onHit || null, hitDone: false,
    });
  } else if (kind === 'star') {
    // 折纸幸运许愿星（复用独立物理投递槽，0 新增图层槽，最多同时在场 2 颗）
    const existingStars = deliveries.filter(d => d.kind === 'star');
    while (existingStars.length >= 2) {
      const old = existingStars.shift();
      if (old.slot) setLayer(old.slot, null);
      const oi = deliveries.indexOf(old);
      if (oi >= 0) deliveries.splice(oi, 1);
    }
    const sw = 76, sh = 76;
    const sx = clamp(cx, 36, Math.max(36, space.w - 36));
    const sy = clamp(cy, Math.max(18, barTop(space) * 0.5), Math.max(40, floorY(space) - 32));
    deliveries.push({
      slot,
      kind: 'star',
      born: now,
      lastDraw: 0,
      dur: opts.dur ?? 9.5,
      w: sw,
      h: sh,
      wx: sx,
      wy: sy,
      vx: opts.vx ?? rand(-190, 190),
      vy: opts.vy ?? -rand(110, 210),
      rot: rand(0, 360),
      vrot: rand(-260, 260),
      zone: opts.zone || roamMode(),
      wallDir: opts.wallDir || 0,
      caught: false,
    });
  }
}

function activeLuckyStars() {
  return deliveries.filter(d => d.kind === 'star' && !d.caught);
}

function tossLuckyStar(opts = {}) {
  if (!space || space.full) return null;
  const r = opts.zone || roamMode();
  let sx = Number.isFinite(opts.x) ? opts.x : rand(space.w * 0.22, space.w * 0.78);
  let sy = Number.isFinite(opts.y) ? opts.y : (barTop(space) + 64);
  let vx = rand(-180, 180), vy = -rand(110, 210), wallDir = 0;
  if (r === 'topbar') {
    const info = computeTopBarSpots();
    const seg = info.segs.length ? any(info.segs) : [80, Math.max(160, space.w - 80)];
    sx = Number.isFinite(opts.x) ? opts.x : rand(seg[0] + 24, Math.max(seg[0] + 24, seg[1] - 24));
    sy = info.y;
    vx = (Math.random() < 0.5 ? 1 : -1) * rand(75, 130);
    vy = 0;
  } else if (r === 'dock' && space.dock) {
    if (space.dock.pos === 0) {
      sx = rand(space.dock.x + 28, Math.max(space.dock.x + 28, space.dock.x + space.dock.w - 28));
      sy = Math.max(barTop(space) + 48, space.dock.y - 165);
      vx = rand(-110, 110);
      vy = -80;
    } else {
      wallDir = space.dock.pos === 1 ? -1 : 1;
      const m = computeSideWallMetrics(wallDir, planeSize(), true);
      sx = m.baseX + (-wallDir * 24);
      sy = rand(m.minY + 30, Math.max(m.minY + 30, m.maxY - 30));
      vx = 0;
      vy = (Math.random() < 0.5 ? 1 : -1) * rand(65, 115);
    }
  } else if (r === 'wall') {
    const refPet = planes.find(p => p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') ?? planes[0];
    wallDir = refPet?.wallDir || (Math.random() < 0.5 ? -1 : 1);
    const m = computeSideWallMetrics(wallDir, planeSize(), false);
    sx = m.baseX + (-wallDir * 26);
    sy = rand(m.minY + 40, Math.max(m.minY + 40, m.maxY - 40));
    vx = 0;
    vy = (Math.random() < 0.5 ? 1 : -1) * rand(65, 115);
  } else if (r === 'win') {
    const spots = listExposedWinSpots();
    if (spots.length) {
      const sp = any(spots);
      sx = rand(sp.l + 18, Math.max(sp.l + 18, sp.r - 18));
      sy = Math.max(barTop(space) + 48, sp.y - 150);
      vx = rand(-100, 100);
      vy = -70;
    }
  } else if (r === 'bottom') {
    sy = Math.max(barTop(space) + 60, floorY(space) - 210);
  }
  spawnBurst('star', sx, sy, { vx, vy, zone: r, wallDir });
  // 唤醒场内休息中的折纸伙伴冲去抢许愿星！
  for (const p of planes) {
    if (p.mode === 'respawn' || p.mode === 'aim') continue;
    if (p.perch?.kind === 'topbar') {
      p.tbState = 'move';
      p.tbTargetX = clamp(sx, p.perch.l, p.perch.r);
      p.tbUntil = now + 2.4;
      p.tbNextAt = 0;
    } else if (p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') {
      p.swState = 'move';
      p.swTargetY = clamp(sy, p.perch.minY, p.perch.maxY);
      p.swUntil = now + 2.4;
      p.swNextAt = 0;
    } else if (p.mode === 'perch' && p.perch?.kind !== 'capy' && p.perch?.kind !== 'capy_nose') {
      if (p.form === 'frog') p.frogJumpAt = Math.min(p.frogJumpAt, now + 0.12);
      else p.perchUntil = Math.min(p.perchUntil, now + 0.15);
    }
  }
  wake();
  return deliveries[deliveries.length - 1] ?? null;
}

function catchLuckyStar(p, star) {
  if (!p || !star || star.caught) return;
  star.caught = true;
  const slot = star.slot; star.slot = '';
  if (slot) setLayer(slot, null);
  const idx = deliveries.indexOf(star);
  if (idx >= 0) deliveries.splice(idx, 1);
  stats.starsCaught = (stats.starsCaught || 0) + 1;
  markStats();
  p.crownUntil = Math.max(p.crownUntil, now + 15.0);
  p.impactSquashAt = now;
  p.impactSquashAmp = 0.24;
  p.impactSquashDur = 0.30;
  p.lastKey = '';
  spawnBurst('lotus', star.wx, star.wy);
  // 按形态献上接星欢庆动作（固定区内绝不越界！）
  const inPinnedBar = p.perch?.kind === 'topbar';
  const inPinnedWall = p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock';
  if (inPinnedBar) {
    p.tbState = 'emote';
    p.tbUntil = now + 1.9;
    if (p.form === 'crab') p.crabDanceUntil = now + 2.2;
    else if (p.form === 'fox') p.foxTailFanUntil = now + 2.4;
    else if (p.form === 'crane') p.craneBlessUntil = now + 3.0;
    else if (p.form === 'phoenix') p.phoenixHaloUntil = now + 3.0;
    else if (p.form === 'bat') p.sonicUntil = now + 1.5;
  } else if (inPinnedWall) {
    p.swState = 'emote';
    p.swUntil = now + 1.9;
    if (p.form === 'crab') p.crabDanceUntil = now + 2.2;
    else if (p.form === 'fox') p.foxTailFanUntil = now + 2.4;
    else if (p.form === 'crane') p.craneBlessUntil = now + 3.0;
    else if (p.form === 'phoenix') p.phoenixHaloUntil = now + 3.0;
    else if (p.form === 'bat') p.sonicUntil = now + 1.5;
  } else {
    if (p.form === 'plane' && p.mode === 'glide') p.startLoop(p.vx >= 0 ? 1 : -1, false);
    else if (p.form === 'crane') p.craneBlessUntil = now + 3.8;
    else if (p.form === 'phoenix') p.phoenixHaloUntil = now + 3.6;
    else if (p.form === 'fox') p.foxTailFanUntil = now + 2.8;
    else if (p.form === 'crab') { p.crabDanceUntil = now + 2.4; p.crabSnapUntil = now + 2.4; }
    else if (p.form === 'boat') { p.boatBoostUntil = now + 2.4; p.boatRockAmp = 12; }
    else if (p.form === 'dragon') p.dragonPearlShowUntil = now + 3.2;
    else if (p.form === 'koi' && isMixPref() && Math.random() < 0.35) {
      ecoState.koiEvolutions++;
      p.refoldFromShakeBall({ forceForm: 'dragon', crown: true, inHand: false });
    }
  }
  if (panelOpen) drawPanel();
}

function clearAllFx() {
  while (fxBursts.length) {
    const b = fxBursts.pop();
    if (b?.slot) setLayer(b.slot, null);
  }
}

function detachDeliverySlots() {
  for (const d of deliveries) {
    if (d.slot) {
      const s = d.slot;
      d.slot = '';
      setLayer(s, null);
    }
  }
}

function clearBombBursts() {
  for (let i = deliveries.length - 1; i >= 0; i--) {
    if (deliveries[i].kind === 'bomb') {
      const [d] = deliveries.splice(i, 1);
      if (d?.slot) setLayer(d.slot, null);
    }
  }
}

function stepDeliveries(dt = 0.032) {
  if (!deliveries.length || !space || space.full) return 1000;
  const top = barTop(space), floor = floorY(space), mf = morphFile();
  for (const d of [...deliveries]) {
    const age = Math.max(0, now - d.born);
    if (d.kind === 'star') {
      if (d.caught || age >= d.dur) {
        const slot = d.slot; d.slot = '';
        if (slot) setLayer(slot, null);
        const idx = deliveries.indexOf(d);
        if (idx >= 0) deliveries.splice(idx, 1);
        continue;
      }
      if (d.zone === 'topbar') {
        const info = computeTopBarSpots();
        d.wx += d.vx * dt;
        d.wy = info.y + Math.sin(age * 6.5) * 4;
        if (d.wx < 32) { d.wx = 32; d.vx = Math.abs(d.vx); }
        if (d.wx > space.w - 32) { d.wx = space.w - 32; d.vx = -Math.abs(d.vx); }
        d.vx *= Math.exp(-dt * 0.25);
        d.rot += d.vrot * dt;
      } else if (d.zone === 'wall' || (d.zone === 'dock' && space.dock && space.dock.pos !== 0)) {
        const m = computeSideWallMetrics(d.wallDir || -1, planeSize(), d.zone === 'dock');
        d.wx = m.baseX + (-(d.wallDir || -1) * (18 + Math.sin(age * 5.2) * 8));
        d.wy += d.vy * dt;
        if (d.wy < m.minY) { d.wy = m.minY; d.vy = Math.abs(d.vy); }
        if (d.wy > m.maxY) { d.wy = m.maxY; d.vy = -Math.abs(d.vy); }
        d.vy *= Math.exp(-dt * 0.22);
        d.rot += d.vrot * dt;
      } else {
        d.vy += 880 * dt;
        d.wx += d.vx * dt;
        d.wy += d.vy * dt;
        d.rot += d.vrot * dt;
        if (d.wx < 24) { d.wx = 24; d.vx = Math.abs(d.vx) * 0.72; }
        if (d.wx > space.w - 24) { d.wx = space.w - 24; d.vx = -Math.abs(d.vx) * 0.72; }
        if (d.wy < top + 20) { d.wy = top + 20; d.vy = Math.abs(d.vy) * 0.6; }
        if (space.dock && space.dock.pos === 0 && d.wx >= space.dock.x && d.wx <= space.dock.x + space.dock.w && d.vy > 0 && d.wy + 16 >= space.dock.y && d.wy - d.vy * dt <= space.dock.y + 12) {
          d.wy = space.dock.y - 16;
          d.vy = Math.abs(d.vy) > 130 ? -Math.abs(d.vy) * 0.62 : 0;
          d.vx *= 0.86;
          d.vrot *= 0.85;
        } else {
          for (const entry of winField.entries) {
            const w = entry.w;
            if (d.zone === 'bottom' || d.zone === 'dock') break;
            if (d.vy > 0 && segContains(entry.outerTopSegs, d.wx, 6) && d.wy + 16 >= w.y && d.wy - d.vy * dt <= w.y + 14) {
              d.wy = w.y - 16;
              d.vy = Math.abs(d.vy) > 130 ? -Math.abs(d.vy) * 0.60 : 0;
              d.vx *= 0.85;
              d.vrot *= 0.84;
              break;
            }
          }
        }
        if (d.wy > floor - 18) {
          d.wy = floor - 18;
          d.vy = Math.abs(d.vy) > 130 ? -Math.abs(d.vy) * 0.62 : 0;
          d.vx *= 0.84;
          d.vrot *= 0.84;
        }
      }
      // 检测任意存活折纸宠物触碰接星！
      for (const p of planes) {
        if (p.mode === 'respawn' || p.mode === 'aim') continue;
        const catchR = Math.max(36, p.size * 0.50);
        if (Math.hypot(p.x - d.wx, p.y - d.wy) <= catchR) {
          catchLuckyStar(p, d);
          break;
        }
      }
      if (d.caught) continue;
      if (!d.slot) d.slot = allocFxSlot(true);
      if (!d.slot) continue;
      if (d.lastDraw && now - d.lastDraw < 0.032) continue;
      d.lastDraw = now;
      const lx = +clamp(d.wx - d.w / 2, 0, Math.max(0, space.w - d.w)).toFixed(1);
      const ly = +clamp(d.wy - d.h / 2, 0, Math.max(0, space.h - d.h)).toFixed(1);
      const cx = d.w / 2, cy = d.h / 2;
      const pulseR = 20 + Math.sin(age * 9) * 3;
      const draw = [];
      if (isFxOn()) {
        draw.push(`ring ${n1(cx)} ${n1(cy)} ${n1(pulseR)} 1.8 0.85 #FACC15`);
        drawStarDiamond(draw, cx + 16, cy - 14, 4.2, '#FEF08A');
      }
      draw.push(`sprite ${n1(cx - 20)} ${n1(cy - 20)} 40 40 8 ${MORPH_ROWS} ${MORPH.STAR} ${mf} ${n1(degNorm(d.rot))}`);
      setLayer(d.slot, { x: lx, y: ly, w: d.w, h: d.h, hit: false, draw });
      continue;
    }
    if (d.kind === 'chute') {
      const curX = clamp(d.x0 + (1 - Math.cos(age * 4.5)) * (42 / 4.5), 34, d.w - 34);
      const rawY = d.y0 + 108 * age;
      const curY = Math.min(rawY, d.targetY);
      if (rawY >= d.targetY) {
        const slot = d.slot; d.slot = '';
        if (slot) setLayer(slot, null);
        const idx = deliveries.indexOf(d);
        if (idx >= 0) deliveries.splice(idx, 1);
        if (!d.hitDone) {
          d.hitDone = true;
          const cb = d.onHit;
          d.onHit = null;
          if (cb) cb(d.x + curX, d.y + d.targetY);
        }
        continue;
      }
      if (!d.slot) continue;
      if (d.lastDraw && now - d.lastDraw < 0.036) continue;
      d.lastDraw = now;
      const sway = Math.round(Math.sin(age * 4.5) * 14);
      const draw = [`sprite ${n1(curX - 32)} ${n1(curY - 34)} 64 64 8 4 ${d.gift ? FX.CHUTE_GIFT : FX.CHUTE_ORANGE} ${FX_FILE} ${n1(degNorm(sway))}`];
      setLayer(d.slot, { x: +clamp(d.x, 0, Math.max(0, space.w - 4)).toFixed(1), y: +clamp(d.y, 0, Math.max(0, space.h - 4)).toFixed(1), w: d.w, h: d.h, hit: false, draw });
    } else if (d.kind === 'bomb') {
      const curX = clamp(d.x0 + d.vx0 * age, 16, d.w - 16);
      const rawY = d.y0 + d.vy0 * age + 600 * age * age;
      if (rawY >= d.targetY || age >= d.dur) {
        const hitY = rawY >= d.targetY ? d.targetY : Math.min(rawY, d.targetY);
        const slot = d.slot; d.slot = '';
        if (slot) setLayer(slot, null);
        const idx = deliveries.indexOf(d);
        if (idx >= 0) deliveries.splice(idx, 1);
        if (!d.hitDone) {
          d.hitDone = true;
          const cb = d.onHit;
          d.onHit = null;
          if (cb) cb(d.x + curX, d.y + hitY);
        }
        continue;
      }
      if (!d.slot) continue;
      if (d.lastDraw && now - d.lastDraw < 0.036) continue;
      d.lastDraw = now;
      const draw = [`sprite ${n1(curX - 16)} ${n1(rawY - 16)} 32 32 8 4 ${Math.floor(age * 10) % 2 ? BALL_A : BALL_B} ${sheetFile()} ${n1(degNorm(age * 460))}`];
      setLayer(d.slot, { x: +clamp(d.x, 0, Math.max(0, space.w - 4)).toFixed(1), y: +clamp(d.y, 0, Math.max(0, space.h - 4)).toFixed(1), w: d.w, h: d.h, hit: false, draw });
    }
  }
  return deliveries.length ? 32 : 1000;
}

function stepFx(dt) {
  if (!fxBursts.length || !space || space.full) return 1000;
  for (let i = fxBursts.length - 1; i >= 0; i--) {
    const b = fxBursts[i];
    const age = now - b.born, t = age / b.dur;
    if (t >= 1) { if (b.slot) setLayer(b.slot, null); fxBursts.splice(i, 1); continue; }

    // 物理步进始终实时平滑，Direct2D 重绘节流在 ~33ms（30Hz），高刷 144Hz 屏幕下也不吃 CPU！
    if (b.kind === 'wind') {
      for (const it of b.items) it.x += it.vx * dt;
    } else {
      for (const it of b.items) {
        it.vy += it.g * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
      }
    }

    if (!b.slot) continue;
    if (b.lastDraw && now - b.lastDraw < 0.036) continue;
    b.lastDraw = now;

    const draw = [];
    if (b.kind === 'wind') {
      const mf = morphFile();
      for (const it of b.items) {
        const sz = it.sz * (1 - t * 0.30);
        if (it.x < 4 || it.x > b.w - 4) continue;
        draw.push(`sprite ${n1(it.x - sz / 2)} ${n1(it.y - sz / 2)} ${n1(sz)} ${n1(sz)} 8 ${MORPH_ROWS} ${MORPH.WIND_RIBBON} ${mf} ${it.flip ? 180 : 0}`);
      }
    } else if (b.kind === 'water_wave') {
      const cx0 = b.w / 2, cy0 = b.h * 0.66;
      const dark = desk.dark;
      const cOuter = dark ? '#38BDF8' : '#0284C7';
      const cInner = dark ? '#BAE6FD' : '#38BDF8';
      for (let r = 0; r < 2; r++) {
        const rt = clamp(t * 1.25 - r * 0.22, 0, 1);
        if (rt <= 0.02 || rt >= 0.98) continue;
        const rx = 18 + rt * 108, ry = 5 + rt * 18;
        const thick = Math.max(1.2, (3.4 - r * 0.9) * (1 - rt * 0.72));
        const pts = [];
        for (let k = 0; k <= 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          pts.push(n1(cx0 + Math.cos(a) * rx), n1(cy0 + Math.sin(a) * ry));
        }
        draw.push(`poly ${n1(thick)} ${r === 0 ? cOuter : cInner} ${pts.join(' ')}`);
      }
      if (b.dir) {
        const wx = cx0 + b.dir * (16 + t * 88);
        const wPts = [];
        for (let k = -2; k <= 2; k++) {
          wPts.push(n1(wx + k * 9 * b.dir), n1(cy0 - 6 - Math.sin((k + 2) * 0.78) * 14 * (1 - t * 0.55)));
        }
        draw.push(`poly ${n1(Math.max(1.4, 3.2 * (1 - t * 0.6)))} ${cInner} ${wPts.join(' ')}`);
      }
      for (const it of b.items) {
        const r = it.sz * (1 - t * 0.55);
        if (r < 1 || it.x < 4 || it.x > b.w - 4 || it.y < 4 || it.y > b.h - 4) continue;
        draw.push(`circle ${n1(it.x)} ${n1(it.y)} ${n1(r)} ${cInner}`);
      }
    } else {
      if (b.comicStar >= 0 && t < 0.48) {
        const s = 84 + t * 136;
        draw.push(`sprite ${n1(b.w / 2 - s / 2)} ${n1(b.h / 2 - s / 2)} ${n1(s)} ${n1(s)} 8 4 ${b.comicStar} ${FX_FILE} ${n1(degNorm(t * 28))}`);
      }
      if (b.kind === 'impact' || b.kind === 'pierce' || b.kind === 'warp' || b.kind === 'firework') {
        const sk = b.spdK || 1.0;
        const rr = (14 + t * (b.kind === 'firework' ? 124 : (b.kind === 'pierce' ? 108 : 82))) * sk;
        const rw = Math.max(1.2, (4.8 * Math.min(1.4, sk)) * (1 - t));
        const rc = b.warp ? '#60D2FF' : (b.kind === 'firework' ? '#FFD447' : (b.fire ? '#FF7A28' : (b.comic ? '#FF6884' : '#DDF4FF')));
        draw.push(`ring ${n1(b.w / 2)} ${n1(b.h / 2)} ${n1(Math.min(rr, b.w * 0.48))} ${n1(rw)} 1 ${rc}`);
      }
      for (const it of b.items) {
        const sz = it.sz * (1 - t * 0.48);
        if (sz < 4 || it.x < 4 || it.x > b.w - 4 || it.y < 4 || it.y > b.h - 4) continue;
        draw.push(`sprite ${n1(it.x - sz / 2)} ${n1(it.y - sz / 2)} ${n1(sz)} ${n1(sz)} 8 ${it.rows || 4} ${it.cell} ${it.file || FX_FILE} ${n1(degNorm(it.rot))}`);
      }
    }
    setLayer(b.slot, { x: +clamp(b.x, 0, Math.max(0, space.w - 4)).toFixed(1), y: +clamp(b.y, 0, Math.max(0, space.h - 4)).toFixed(1), w: b.w, h: b.h, hit: false, draw });
  }
  return 36;
}

// ---------- 静态 0 FPS 高清破坏贴花池（s0..s5；支持手里剑斩痕、黄黑警戒封条、螃蟹啃咬缺口与千纸鹤治愈） ----------
const totalScars = () => scarClusters.reduce((s, c) => s + (c.repairing ? 0 : c.marks.length), 0);
const isMorphScar = kind => kind === 'slash' || kind === 'tape' || kind === 'bite';

function pickScarCell(kind, lvl) {
  if (kind === 'slash') return MORPH.SLASH_SCAR;
  if (kind === 'tape') return MORPH.CAUTION_TAPE;
  if (kind === 'bite') return MORPH.BITE_SCAR;
  if (kind === 'scorch') return FX.SCORCH[Math.min(1, lvl - 1)];
  if (kind === 'rip') return FX.RIP[Math.min(1, lvl - 1)];
  if (kind === 'ink') return FX.INK;
  return FX.GLASS[Math.min(2, lvl - 1)];
}

function redrawScarCluster(cl) {
  if (!cl.marks.length || !space || space.full) { setLayer(cl.slot, null); return; }
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const m of cl.marks) {
    const h = m.sz * 0.56 + 8;
    minX = Math.min(minX, m.rx - h); minY = Math.min(minY, m.ry - h);
    maxX = Math.max(maxX, m.rx + h); maxY = Math.max(maxY, m.ry + h);
  }
  const w = clamp(Math.ceil(maxX - minX), 48, Math.min(space.w, 860));
  const h = clamp(Math.ceil(maxY - minY), 48, Math.min(space.h, 680));
  cl.ox = minX; cl.oy = minY; cl.w = w; cl.h = h;

  let baseX = 0, baseY = 0;
  if (cl.winId !== 'screen') {
    const win = (space.windows ?? []).find(wn => wn.id === cl.winId);
    if (!win) return;
    baseX = win.x; baseY = win.y;
  }
  cl.x = baseX + cl.ox; cl.y = baseY + cl.oy;

  const draw = [];
  const mf = morphFile();
  for (const m of cl.marks) {
    const cx = m.rx - cl.ox, cy = m.ry - cl.oy;
    const useM = isMorphScar(m.kind);
    draw.push(`sprite ${n1(cx - m.sz / 2)} ${n1(cy - m.sz / 2)} ${n1(m.sz)} ${n1(m.sz)} 8 ${useM ? MORPH_ROWS : 4} ${m.cell} ${useM ? mf : FX_FILE} ${n1(m.deg)}`);
    if (cl.repairing) {
      const patchSz = Math.min(92, m.sz * 0.85);
      draw.push(`sprite ${n1(cx - patchSz / 2)} ${n1(cy - patchSz / 2)} ${n1(patchSz)} ${n1(patchSz)} 8 4 ${FX.BANDAID[m.deg % 2]} ${FX_FILE} ${n1(degNorm(m.deg * 0.2))}`);
    }
  }
  setLayer(cl.slot, { x: +clamp(cl.x, 0, Math.max(0, space.w - 4)).toFixed(1), y: +clamp(cl.y, 0, Math.max(0, space.h - 4)).toFixed(1), w, h, hit: false, draw });
}

function resolveAmmoKind(fire) {
  if (fire) return 'scorch';
  const m = ammoMode();
  if (m !== 'mix') return m;
  return any(['glass', 'glass', 'rip', 'scorch', 'ink']);
}

function addScar(winId, worldX, worldY, power, fire = false, forceKind = '') {
  if (!isChaos() || !space || space.full) return;
  stats.hits++;
  markStats();
  refreshControl();

  let baseX = 0, baseY = 0;
  if (winId !== 'screen') {
    const win = (space.windows ?? []).find(wn => wn.id === winId);
    if (!win) winId = 'screen';
    else { baseX = win.x; baseY = win.y; }
  }
  const rx = worldX - baseX, ry = worldY - baseY;
  const kind = forceKind || resolveAmmoKind(fire);
  const sz = clamp(Math.round((kind === 'tape' ? 104 : 80) + power * (isHeavyChaos() ? 72 : 56)), 74, isHeavyChaos() ? 184 : 152);

  let cl = scarClusters.find(c => c.winId === winId && !c.repairing);
  if (!cl) {
    const slot = winId === 'screen'
      ? 's5'
      : (SCAR_SLOTS.slice(0, 5).find(s => !scarClusters.some(c => c.slot === s))
        ?? scarClusters.filter(c => c.winId !== 'screen').sort((a, b) => (a.marks[0]?.born ?? 0) - (b.marks[0]?.born ?? 0))[0]?.slot
        ?? 's0');
    const oldIdx = scarClusters.findIndex(c => c.slot === slot);
    if (oldIdx >= 0) scarClusters.splice(oldIdx, 1);
    cl = { slot, winId, ox: 0, oy: 0, x: 0, y: 0, w: 0, h: 0, repairing: false, repairUntil: 0, marks: [] };
    scarClusters.push(cl);
  }

  const near = cl.marks.find(m => Math.hypot(m.rx - rx, m.ry - ry) < 48);
  if (near && !isMorphScar(kind)) {
    near.lvl = Math.min(3, near.lvl + 1);
    near.sz = Math.min(isHeavyChaos() ? 196 : 168, near.sz + 26);
    near.cell = pickScarCell(fire ? 'scorch' : near.kind, near.lvl);
    near.born = now;
  } else {
    if (cl.marks.length >= 6) cl.marks.shift();
    const lvl = fire || power > 0.8 || isHeavyChaos() ? 2 : 1;
    const deg = kind === 'tape' ? Math.floor(rand(-18, 18)) : (kind === 'bite' ? 0 : Math.floor(rand(0, 360)));
    cl.marks.push({ rx, ry, sz, lvl, kind, cell: pickScarCell(kind, lvl), deg: degNorm(deg), born: now });
  }

  if (scarMode() === 'pool') {
    while (totalScars() > 16) {
      let oldest = null, ob = 1e18;
      for (const c of scarClusters) if (!c.repairing && c.marks.length && c.marks[0].born < ob) { ob = c.marks[0].born; oldest = c; }
      if (!oldest) break;
      oldest.marks.shift();
      if (oldest !== cl) {
        if (!oldest.marks.length) { setLayer(oldest.slot, null); scarClusters.splice(scarClusters.indexOf(oldest), 1); }
        else redrawScarCluster(oldest);
      }
    }
  }
  redrawScarCluster(cl);
  if (menuCtx.kind === 'bar') refreshMenu();
  if (panelOpen) drawPanel();
}

function healScarNear(wx, wy, radius = 78) {
  if (!scarClusters.length || !space) return null;
  for (let ci = scarClusters.length - 1; ci >= 0; ci--) {
    const cl = scarClusters[ci];
    if (cl.repairing) continue;
    let baseX = 0, baseY = 0;
    if (cl.winId !== 'screen') {
      const wn = (space.windows ?? []).find(w => w.id === cl.winId);
      if (!wn) continue;
      baseX = wn.x; baseY = wn.y;
    }
    const mi = cl.marks.findIndex(m => Math.hypot(baseX + m.rx - wx, baseY + m.ry - wy) <= radius);
    if (mi >= 0) {
      const m = cl.marks[mi];
      const hx = baseX + m.rx, hy = baseY + m.ry;
      cl.marks.splice(mi, 1);
      if (!cl.marks.length) { setLayer(cl.slot, null); scarClusters.splice(ci, 1); }
      else redrawScarCluster(cl);
      stats.healed++;
      markStats();
      refreshControl();
      if (menuCtx.kind === 'bar') refreshMenu();
      if (panelOpen) drawPanel();
      return { x: hx, y: hy };
    }
  }
  return null;
}

function clearAllScars(withBandaid = false) {
  if (!scarClusters.length) return;
  if (withBandaid) {
    for (const cl of scarClusters) {
      cl.repairing = true;
      cl.repairUntil = now + 0.58;
      redrawScarCluster(cl);
    }
    wake();
  } else {
    while (scarClusters.length) setLayer(scarClusters.pop().slot, null);
  }
  refreshControl();
  if (menuCtx.kind === 'bar') refreshMenu();
  if (panelOpen) drawPanel();
}

function syncScarsWithSpace() {
  if (!space || space.full) return;
  const rawWinIds = new Set((space.windows ?? []).map(w => w.id));
  for (let i = scarClusters.length - 1; i >= 0; i--) {
    const cl = scarClusters[i];
    if (cl.winId === 'screen') continue;
    const entry = winField.byId.get(cl.winId);
    if (!entry) {
      // 若窗口真正关闭则撒碎屑；若仅是被新切出的前景窗完全盖住则安静收起贴花，绝不浮在前景窗上
      if (!cl.repairing && !rawWinIds.has(cl.winId)) spawnBurst('shards', cl.x + cl.w / 2, cl.y + cl.h / 2);
      setLayer(cl.slot, null);
      scarClusters.splice(i, 1);
      for (const p of planes) {
        if ((p.mode === 'stuck' && p.stuckWinId === cl.winId) || ((p.mode === 'perch' || p.mode === 'sail' || p.mode === 'walk') && p.perch?.id === cl.winId)) {
          p.takeoff(rand(-200, 200), -180);
        }
      }
      continue;
    }
    const win = entry.w;
    const nx = win.x + cl.ox, ny = win.y + cl.oy;
    if (Math.abs(nx - cl.x) >= 0.5 || Math.abs(ny - cl.y) >= 0.5) {
      cl.x = nx; cl.y = ny;
      setLayer(cl.slot, { x: +clamp(nx, 0, Math.max(0, space.w - 4)).toFixed(1), y: +clamp(ny, 0, Math.max(0, space.h - 4)).toFixed(1) });
    }
  }
}

function stepScars() {
  if (!scarClusters.length) return 1000;
  let soon = 1000;
  for (let i = scarClusters.length - 1; i >= 0; i--) {
    const cl = scarClusters[i];
    if (cl.repairing) {
      if (now >= cl.repairUntil) {
        spawnBurst('stars', cl.x + cl.w / 2, cl.y + cl.h / 2);
        setLayer(cl.slot, null);
        scarClusters.splice(i, 1);
        if (menuCtx.kind === 'bar') refreshMenu();
        if (panelOpen) drawPanel();
      } else {
        soon = Math.min(soon, 60);
      }
      continue;
    }
    if (scarMode() === 'fade') {
      const before = cl.marks.length;
      cl.marks = cl.marks.filter(m => now - m.born < SCAR_FADE_SEC);
      if (cl.marks.length !== before) {
        if (!cl.marks.length) { setLayer(cl.slot, null); scarClusters.splice(i, 1); if (menuCtx.kind === 'bar') refreshMenu(); if (panelOpen) drawPanel(); continue; }
        else redrawScarCluster(cl);
      }
      if (cl.marks.length) {
        const oldestAge = now - cl.marks[0].born;
        soon = Math.min(soon, clamp(Math.ceil((SCAR_FADE_SEC - oldestAge) * 1000) + 50, 80, 1000));
      }
    }
  }
  return soon;
}

// ---------- 桌面窗口「折纸便签角 / 书签卷角」（0 FPS 纯矢量，随窗口 SetWindowPos 零重绘平移） ----------
function clearCornerNote() {
  if (!cornerNote && !liveLayers.has('corner')) return;
  cornerNote = null;
  setLayer('corner', null);
  if (menuCtx.kind === 'corner') {
    menuCtx = { kind: 'bar', slot: '' };
    refreshMenu();
  }
}

function drawCornerNote(cn) {
  if (!cn || !space || space.full) return;
  const comic = isComic(), sk = skinKey();
  const pal = comic
    ? { fold: '#FEF3C7', back: '#1E293B', border: '#1E2642', star: '#F59E0B', accent: '#F472B6' }
    : (sk === 'kraft'
      ? { fold: '#E6C89F', back: '#78350F', border: '#8C5E35', star: '#F59E0B', accent: '#B45309' }
      : (sk === 'origami'
        ? { fold: '#FEE2E2', back: '#991B1B', border: '#DC2626', star: '#FACC15', accent: '#EF4444' }
        : (sk === 'foil'
          ? { fold: '#E2E8F0', back: '#334155', border: '#475569', star: '#38BDF8', accent: '#0284C7' }
          : { fold: '#F8FAFC', back: '#1E293B', border: '#334155', star: '#F59E0B', accent: '#38BDF8' })));
  const draw = [];
  if (cn.anchor === 'bl') {
    // 左下角书页翻折卷角（46x46，绝不遮挡右上窗口按钮）
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      draw.push(`line 2 ${n1(10 + t * 32)} ${n1(6 + t * 32)} 44 5.5 ${pal.back}`);
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      draw.push(`line ${n1(4 + t * 30)} ${n1(12 + t * 28)} ${n1(36)} ${n1(12 + t * 28)} 4.6 ${pal.fold}`);
    }
    draw.push(`poly 2.0 ${pal.border} 2 8 38 44 2 44 2 8`);
    draw.push(`poly 2.0 ${pal.border} 2 8 36 10 38 44 2 8`);
    draw.push(`line 4 10 36 42 1.8 ${pal.accent}`);
    drawStarDiamond(draw, 24, 21, 5.2, pal.star);
  } else {
    // 左上标题栏安全折边书签角（位于 w.x + 84 处，避开左上图标与右上控制钮）
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      draw.push(`line ${n1(6 + t * 14)} 2 ${n1(40 - t * 14)} ${n1(34 - t * 12)} 5.2 ${pal.back}`);
    }
    draw.push(`rect 8 2 30 24 3 ${pal.fold}`);
    draw.push(`poly 2.0 ${pal.border} 8 2 38 2 38 30 23 21 8 30 8 2`);
    draw.push(`line 10 5 36 5 1.8 ${pal.accent}`);
    drawStarDiamond(draw, 23, 13, 5.0, pal.star);
  }
  const lx = +clamp(cn.x, 0, Math.max(0, space.w - cn.w)).toFixed(1);
  const ly = +clamp(cn.y, 0, Math.max(0, space.h - cn.h)).toFixed(1);
  cn.lastPos = `${lx},${ly}`;
  setLayer('corner', { x: lx, y: ly, w: cn.w, h: cn.h, hit: true, draw });
}

function syncCornerWithSpace() {
  if (!space || space.full || space.idle || !canShowCornerNote()) {
    clearCornerNote();
    return;
  }
  if (cornerNote) {
    const entry = winField.byId.get(cornerNote.winId);
    const w = entry?.idx === 0 ? entry.w : null;
    if (!w || w.w < 340 || w.h < 220 || now - cornerNote.born > 45) {
      clearCornerNote();
      return;
    }
    const nx = w.x + cornerNote.ox;
    const ny = w.y + cornerNote.oy;
    if (nx < 0 || ny < barTop(space) || nx + cornerNote.w > space.w || ny + cornerNote.h > floorY(space)) {
      clearCornerNote();
      return;
    }
    if (Math.abs(nx - cornerNote.x) >= 0.5 || Math.abs(ny - cornerNote.y) >= 0.5) {
      cornerNote.x = nx;
      cornerNote.y = ny;
      const lx = +clamp(nx, 0, Math.max(0, space.w - cornerNote.w)).toFixed(1);
      const ly = +clamp(ny, 0, Math.max(0, space.h - cornerNote.h)).toFixed(1);
      const posStr = `${lx},${ly}`;
      if (posStr !== cornerNote.lastPos) {
        cornerNote.lastPos = posStr;
        setLayer('corner', { x: lx, y: ly });
      }
    }
    return;
  }

  if (now < nextCornerAt || liveLayers.size > 13 || !winField.entries.length) return;
  const w = winField.entries[0].w;
  if (!w || w.w < 340 || w.h < 220) return;

  const cw = 46, ch = 46;
  const dock = space.dock;
  let anchor = '', ox = 0, oy = 0;

  // 优先左下角（自然书页折角，完全避开右上角窗口控制按钮）
  const blX = w.x, blY = w.y + w.h - ch;
  const blDockHit = dock && blX < dock.x + dock.w + 8 && blX + cw > dock.x - 8 && blY + ch > dock.y - 8 && blY < dock.y + dock.h + 8;
  if (blX >= 4 && blY >= barTop(space) + 12 && blY + ch <= floorY(space) - 10 && !blDockHit) {
    anchor = 'bl'; ox = 0; oy = w.h - ch;
  } else if (w.w >= 360 && w.y >= barTop(space) + 6 && w.y + ch <= floorY(space) - 24) {
    // 回退左上标题栏安全折边（避开左上图标 64px 与右上控制按钮 190px）
    anchor = 'tl'; ox = 84; oy = 0;
  } else {
    return;
  }

  cornerNote = {
    winId: w.id, anchor, ox, oy,
    x: w.x + ox, y: w.y + oy, w: cw, h: ch,
    born: now, lastPos: '',
  };
  drawCornerNote(cornerNote);
}

function peelCornerNote(byPet = null) {
  if (!cornerNote || !space) return;
  const cx = cornerNote.x + cornerNote.w * 0.5;
  const cy = cornerNote.y + cornerNote.h * 0.5;
  clearCornerNote();
  nextCornerAt = now + rand(36, 56);
  stats.ringScore += 15;
  markStats();
  spawnBurst('stars', cx, cy, { stamp: isComic() ? L('翻角!', 'PEEL!') : '' });

  const targetPet = byPet || planes
    .filter(p => p.mode !== 'aim' && p.mode !== 'respawn' && p.mode !== 'flat')
    .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
  if (targetPet && !byPet) {
    const dx = cx - targetPet.x, dy = cy - targetPet.y;
    const d = Math.hypot(dx, dy) || 1;
    if (targetPet.form === 'frog') {
      targetPet.frogFace = dx >= 0 ? 1 : -1;
      targetPet.frogLeapNow(clamp(dx * 1.1, -460, 460), -clamp(Math.max(420, Math.abs(dy) * 1.4 + 260), 420, 720));
    } else if (targetPet.form === 'boat' && targetPet.mode === 'sail') {
      targetPet.boatDir = dx >= 0 ? 1 : -1;
      targetPet.boatWaveVel = targetPet.boatDir * 440;
      targetPet.boatBoostUntil = now + 2.0;
      targetPet.boatRockAmp = 12;
    } else if (targetPet.form === 'crab' && targetPet.mode === 'walk') {
      targetPet.crabDir = dx >= 0 ? 1 : -1;
      targetPet.crabBurstVel = targetPet.crabDir * 360;
      targetPet.crabSnapUntil = now + 0.9;
    } else {
      const sp = clamp(d * 1.35, 320, 560);
      targetPet.takeoff((dx / d) * sp, (dy / d) * sp - 40);
      if (targetPet.form === 'crane' || targetPet.form === 'butterfly') {
        targetPet.craneBlessUntil = Math.max(targetPet.craneBlessUntil, now + 4.0);
      }
    }
  }
  if (panelOpen) drawPanel();
  wake();
}

// ---------- 皮肤同步折纸小部件（5 款 + 同款多实例最多 6 件 + 双漩涡虫洞配对 + 4 套矢量装饰样式 + 5 套多部件机关赛道 + 16 图层自适应复合渲染） ----------
const PROP_SLOTS = ['prop0', 'prop1', 'prop2', 'prop3', 'prop4', 'prop5'];
const PROP_GROUP_SLOTS = ['props_grp0', 'props_grp1'];
const MAX_PROPS = PROP_SLOTS.length;
const PROP_THEMES = [
  { name: () => L('晴空原色', 'Sky Classic'), primary: '#38A8FF', accent: '#F59E0B', ribbonA: '#38BDF8', ribbonB: '#FACC15' },
  { name: () => L('庆典金绯', 'Festival Gold'), primary: '#F59E0B', accent: '#EF4444', ribbonA: '#EF4444', ribbonB: '#FDE047' },
  { name: () => L('星辉霓虹', 'Starlight'), primary: '#A855F7', accent: '#22D3EE', ribbonA: '#22D3EE', ribbonB: '#F472B6' },
  { name: () => L('翠竹清风', 'Bamboo Mint'), primary: '#10B981', accent: '#14B8A6', ribbonA: '#34D399', ribbonB: '#A7F3D0' },
];
const props = []; // { slot, kind, x, y, baseY, w, h, dir, power, frame, lastDraw, lastShift, phaseOff, combo, lastHit, respawnAt, drag, lastKey, lastPos, wheelCd, styleIdx, failUntil, failDir, failTag, targetedUntil, lastClickAt, hitBox }
let propCourseIdx = 0;
let lastFleetRingHitAt = 0;
let propCompositeActive = false;
let activePropDrag = null;
const propGroupCache = { props_grp0: { key: '', pos: '' }, props_grp1: { key: '', pos: '' } };
const propGroupMembers = { props_grp0: [], props_grp1: [] };

const isCompositePropsMode = () => (planes.length + props.length) > 13;

// 通用画布绘制指令坐标偏移（支持 sprite / line / rect / circle / ring / poly / text，用于复合小部件紧致包围盒合批）
function offsetDrawOps(ops, ox, oy) {
  if (!ox && !oy) return ops.slice();
  const out = [];
  for (const op of ops) {
    const parts = op.split(' ');
    const cmd = parts[0];
    if (cmd === 'sprite' || cmd === 'rect' || cmd === 'circle' || cmd === 'ring' || cmd === 'text') {
      parts[1] = n1(Number(parts[1]) + ox);
      parts[2] = n1(Number(parts[2]) + oy);
      out.push(parts.join(' '));
    } else if (cmd === 'line') {
      parts[1] = n1(Number(parts[1]) + ox);
      parts[2] = n1(Number(parts[2]) + oy);
      parts[3] = n1(Number(parts[3]) + ox);
      parts[4] = n1(Number(parts[4]) + oy);
      out.push(parts.join(' '));
    } else if (cmd === 'poly') {
      for (let i = 3; i + 1 < parts.length; i += 2) {
        parts[i] = n1(Number(parts[i]) + ox);
        parts[i + 1] = n1(Number(parts[i + 1]) + oy);
      }
      out.push(parts.join(' '));
    } else {
      out.push(op);
    }
  }
  return out;
}

function findProp(kind) { return props.find(p => p.kind === kind); }
function countProps(kind) {
  let n = 0;
  for (const p of props) if (p.kind === kind) n++;
  return n;
}
function propDefaultPos(kind) {
  const top = barTop(space), floor = floorY(space);
  return {
    fan:        { w: 112, h: 176, x: space.w * 0.24, y: floor - 72 },
    trampoline: { w: 112, h: 108, x: space.w * 0.48, y: floor - 48 },
    ring:       { w: 112, h: 146, x: space.w * 0.72, y: clamp(space.h * 0.36, top + 92, floor - 120) },
    portal:     { w: 116, h: 124, x: space.w * 0.34, y: clamp(space.h * 0.44, top + 92, floor - 120) },
    balloon:    { w: 104, h: 138, x: space.w * 0.64, y: clamp(space.h * 0.30, top + 95, floor - 150) },
  }[kind];
}

// 智能错位防重叠坐标：同款多次放置自动左右/对角拉开间距，杜绝重叠堆死
function pickPropSpawnSpot(kind, hintX = null, hintY = null) {
  const base = propDefaultPos(kind);
  const top = barTop(space) + 86, floor = floorY(space) - 52;
  const sameN = countProps(kind);
  let x = hintX ?? base.x;
  let y = hintY ?? base.y;
  if (hintX == null && sameN > 0) {
    if (kind === 'portal' && sameN === 1) {
      const p0 = findProp('portal');
      x = p0 ? (p0.x < space.w * 0.5 ? space.w - p0.x : space.w * 0.24) : space.w * 0.72;
      y = p0 ? clamp(p0.y + rand(-36, 36), top + 20, floor - 70) : y;
    } else if (kind === 'trampoline') {
      const step = (sameN % 2 ? 1 : -1) * Math.ceil(sameN / 2) * 165;
      x = clamp(base.x + step, 90, space.w - 90);
      y = floor;
    } else if (kind === 'fan') {
      const step = sameN * 175;
      x = clamp(base.x + step, 96, space.w - 96);
      y = sameN % 2 === 1 ? clamp(space.h * 0.46, top + 30, floor - 64) : floor - 72;
    } else {
      const sign = sameN % 2 ? -1 : 1;
      x = clamp(base.x + sign * Math.ceil(sameN / 2) * 150, 96, space.w - 96);
      y = clamp(base.y + (sameN % 3 - 1) * 58, top + 20, floor - 78);
    }
  }
  // 螺旋避碰微调：确保与任意已有小部件间距 >= 96px
  for (let tries = 0; tries < 12; tries++) {
    const clash = props.some(o => Math.hypot(o.x - x, o.y - y) < 96);
    if (!clash) break;
    const ang = tries * 2.39996;
    const rad = 108 + Math.floor(tries / 4) * 58;
    x = clamp((hintX ?? base.x) + Math.cos(ang) * rad, 84, space.w - 84);
    y = kind === 'trampoline'
      ? floor
      : clamp((hintY ?? base.y) + Math.sin(ang) * (rad * 0.55), top + 16, floor - 52);
  }
  return { x, y };
}

function makeProp(slot, kind, x, y) {
  const def = propDefaultPos(kind);
  const px = x ?? def.x, py = y ?? def.y;
  const slotNum = Math.max(0, PROP_SLOTS.indexOf(slot));
  return {
    slot, kind, x: px, y: py, baseY: py, w: def.w, h: def.h,
    dir: kind === 'fan' && slotNum % 2 === 1 ? 'right' : 'up',
    power: 1.0, frame: slotNum % 4, lastDraw: 0, lastShift: 0, phaseOff: slotNum * 1.35,
    combo: 0, lastHit: 0, respawnAt: 0,
    drag: null, lastKey: '', lastPos: '', wheelCd: 0,
    styleIdx: slotNum % PROP_THEMES.length,
    failUntil: 0, failDir: 1, failTag: '', targetedUntil: 0, hitBox: null,
  };
}

function cyclePropStyle(pr) {
  if (!pr) return;
  pr.styleIdx = (pr.styleIdx + 1) % PROP_THEMES.length;
  pr.lastKey = '';
  drawProp(pr, true);
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) refreshMenu();
  wake();
}

function setPropStyle(pr, idx) {
  if (!pr) return;
  pr.styleIdx = ((Number(idx) || 0) % PROP_THEMES.length + PROP_THEMES.length) % PROP_THEMES.length;
  pr.lastKey = '';
  drawProp(pr, true);
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) refreshMenu();
  wake();
}

function setPropKind(pr, nextKind) {
  if (!pr || !space || !PROP_KINDS.includes(nextKind) || pr.kind === nextKind) return;
  const wasKind = pr.kind;
  const rep = makeProp(pr.slot, nextKind, pr.x, pr.y);
  rep.styleIdx = pr.styleIdx;
  Object.assign(pr, rep);
  drawProp(pr, true);
  if (wasKind === 'fan' || nextKind === 'fan') notifyCapyFan();
  if (wasKind === 'portal' || nextKind === 'portal') {
    for (const o of props) if (o.kind === 'portal') { o.lastKey = ''; drawProp(o, true); }
  }
  refreshMenu(); drawPanel(); wake();
}

function clearAllPropLayers() {
  clearPropHoverCache();
  for (const s of PROP_SLOTS) setLayer(s, null);
  for (const gs of PROP_GROUP_SLOTS) {
    setLayer(gs, null);
    propGroupCache[gs] = { key: '', pos: '' };
    propGroupMembers[gs] = [];
  }
}

function reconcilePropLayerMode(forceRedraw = true) {
  const wantComp = isCompositePropsMode();
  if (wantComp) {
    for (const s of PROP_SLOTS) setLayer(s, null);
    propCompositeActive = true;
    if (forceRedraw) drawCompositeProps(true);
  } else {
    if (propCompositeActive || liveLayers.has('props_grp0') || liveLayers.has('props_grp1')) {
      clearPropHoverCache();
      for (const gs of PROP_GROUP_SLOTS) {
        setLayer(gs, null);
        propGroupCache[gs] = { key: '', pos: '' };
        propGroupMembers[gs] = [];
      }
      propCompositeActive = false;
      if (forceRedraw) {
        for (const pr of props) { pr.lastKey = ''; pr.lastPos = ''; drawProp(pr, true); }
      }
    }
  }
}

// 一键「机关赛道」多件预设：5 套多部件组合循环布设（含双漩涡虫洞、双风车L风道、双跳板跃龙门、三花环回旋廊、顺风双气球）
function deployPropCourse() {
  if (!space || space.full) return;
  props.length = 0;
  clearAllPropLayers();
  const top = barTop(space), floor = floorY(space);
  const course = propCourseIdx % 5;
  propCourseIdx = (propCourseIdx + 1) % 5;
  if (course === 0) {
    // 赛道 1：双漩涡虫洞直连 + 中央花环靶（3 件）
    const p0 = makeProp('prop0', 'portal', clamp(space.w * 0.22, 100, space.w - 260), clamp(space.h * 0.44, top + 115, floor - 140));
    p0.styleIdx = 2;
    const p1 = makeProp('prop1', 'ring', clamp(space.w * 0.50, 160, space.w - 160), clamp(space.h * 0.36, top + 115, floor - 160));
    p1.styleIdx = 2;
    const p2 = makeProp('prop2', 'portal', clamp(space.w * 0.78, 260, space.w - 100), clamp(space.h * 0.44, top + 115, floor - 140));
    p2.styleIdx = 2;
    props.push(p0, p1, p2);
  } else if (course === 1) {
    // 赛道 2：双风车 L 形接力风道 -> 高空热气球靶（3 件）
    const p0 = makeProp('prop0', 'fan', clamp(space.w * 0.22, 96, space.w - 280), clamp(space.h * 0.52, top + 130, floor - 96));
    p0.dir = 'right'; p0.styleIdx = 0;
    const p1 = makeProp('prop1', 'fan', clamp(space.w * 0.54, 160, space.w - 180), floor - 72);
    p1.dir = 'up'; p1.styleIdx = 0;
    const p2 = makeProp('prop2', 'balloon', clamp(space.w * 0.68, 200, space.w - 96), clamp(space.h * 0.32, top + 110, floor - 180));
    p2.styleIdx = 1;
    props.push(p0, p1, p2);
  } else if (course === 2) {
    // 赛道 3：双跳板递进连跳 -> 高空花环龙门靶（3 件）
    const p0 = makeProp('prop0', 'trampoline', clamp(space.w * 0.30, 90, space.w - 220), floor - 48);
    p0.power = 1.48; p0.styleIdx = 1;
    const p1 = makeProp('prop1', 'trampoline', clamp(space.w * 0.56, 160, space.w - 140), floor - 48);
    p1.power = 1.48; p1.styleIdx = 1;
    const p2 = makeProp('prop2', 'ring', clamp(space.w * 0.44, 140, space.w - 140), clamp(space.h * 0.38, top + 115, floor - 190));
    p2.styleIdx = 1;
    props.push(p0, p1, p2);
  } else if (course === 3) {
    // 赛道 4：三连花环空中回旋走廊（3 个同款花环！）
    const p0 = makeProp('prop0', 'ring', clamp(space.w * 0.26, 100, space.w - 240), clamp(space.h * 0.46, top + 115, floor - 150));
    p0.styleIdx = 0;
    const p1 = makeProp('prop1', 'ring', clamp(space.w * 0.50, 160, space.w - 160), clamp(space.h * 0.34, top + 110, floor - 180));
    p1.styleIdx = 1;
    const p2 = makeProp('prop2', 'ring', clamp(space.w * 0.74, 240, space.w - 100), clamp(space.h * 0.46, top + 115, floor - 150));
    p2.styleIdx = 2;
    props.push(p0, p1, p2);
  } else {
    // 赛道 5：右向风车 + 错落双热气球靶场（3 件）
    const p0 = makeProp('prop0', 'fan', clamp(space.w * 0.22, 96, space.w - 240), clamp(space.h * 0.44, top + 120, floor - 120));
    p0.dir = 'right'; p0.styleIdx = 0;
    const p1 = makeProp('prop1', 'balloon', clamp(space.w * 0.56, 180, space.w - 160), clamp(space.h * 0.34, top + 110, floor - 170));
    p1.styleIdx = 1;
    const p2 = makeProp('prop2', 'balloon', clamp(space.w * 0.76, 240, space.w - 96), clamp(space.h * 0.48, top + 125, floor - 150));
    p2.styleIdx = 2;
    props.push(p0, p1, p2);
  }
  reconcilePropLayerMode(false);
  if (isCompositePropsMode()) {
    drawCompositeProps(true);
  } else {
    for (const pr of props) drawProp(pr, true);
  }
  for (const pr of props) spawnBurst('stars', pr.x, pr.y);
  notifyCapyFan();
  for (const p of planes) {
    if (p.mode === 'aim' || p.mode === 'respawn') continue;
    p.propSeekCd = 0;
    p.propGoal = null;
  }
  refreshMenu();
  drawPanel();
  wake();
}

function notifyCapyFan() {
  if (!on('capy', '1')) return;
  const fan = findProp('fan');
  const msg = { t: 'fan_state', on: !!fan, dir: fan ? fan.dir : 'up', x: fan ? Math.round(fan.x) : 0, y: fan ? Math.round(fan.y) : 0 };
  sendPeer('capybara', msg);
  broadcastGenericPeers(msg);
}

function stepFanDir(pr, delta = 1) {
  const idx = FAN_DIRS.indexOf(pr.dir);
  pr.dir = FAN_DIRS[(idx + (delta >= 0 ? 1 : -1) + FAN_DIRS.length) % FAN_DIRS.length];
  pr.lastKey = '';
  drawProp(pr, true);
  notifyCapyFan();
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) refreshMenu();
}

// 新增一个小部件实例（支持同款部件放多个，最多 6 件；满额时优雅替换最早未拖动的旧件）
function addProp(kind, x = null, y = null) {
  if (!space || !PROP_KINDS.includes(kind)) return null;
  if (props.length >= MAX_PROPS) {
    const dropIdx = props.findIndex(p => !p.drag);
    const old = props.splice(dropIdx >= 0 ? dropIdx : 0, 1)[0];
    if (old) {
      clearPropHoverCache(old);
      setLayer(old.slot, null);
      if (old.kind === 'fan') notifyCapyFan();
    }
  }
  const slot = PROP_SLOTS.find(s => !props.some(p => p.slot === s)) ?? 'prop0';
  const spot = pickPropSpawnSpot(kind, x, y);
  const item = makeProp(slot, kind, spot.x, spot.y);
  props.push(item);
  reconcilePropLayerMode(false);
  drawProp(item, true);
  spawnBurst('stars', item.x, item.y);
  if (kind === 'fan') notifyCapyFan();
  // 若新增了第 2 个漩涡，立刻重绘全部漩涡点亮双漩涡虫洞配对标！
  if (kind === 'portal') {
    for (const o of props) if (o.kind === 'portal') { o.lastKey = ''; drawProp(o, true); }
  }
  refreshMenu(); drawPanel(); wake();
  return item;
}

function toggleProp(kind) {
  return addProp(kind);
}

function duplicateProp(pr) {
  if (!pr || !space) return null;
  const offX = pr.x > space.w * 0.72 ? -128 : 128;
  const nx = clamp(pr.x + offX, 84, space.w - 84);
  const ny = pr.kind === 'trampoline' ? pr.y : clamp(pr.y + (Math.random() < 0.5 ? -24 : 24), barTop(space) + 96, floorY(space) - 54);
  const copy = addProp(pr.kind, nx, ny);
  if (copy) {
    if (pr.kind === 'fan') copy.dir = pr.dir;
    if (pr.kind === 'trampoline') copy.power = pr.power;
    copy.styleIdx = pr.styleIdx;
    copy.lastKey = '';
    drawProp(copy, true);
  }
  return copy;
}

function removeProp(pr) {
  const idx = props.indexOf(pr);
  if (idx < 0) return;
  const wasKind = pr.kind;
  clearPropHoverCache(pr);
  if (activePropDrag === pr) activePropDrag = null;
  setLayer(pr.slot, null);
  props.splice(idx, 1);
  reconcilePropLayerMode(true);
  if (wasKind === 'fan') notifyCapyFan();
  if (wasKind === 'portal') {
    for (const o of props) if (o.kind === 'portal') { o.lastKey = ''; drawProp(o, true); }
  }
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) menuCtx = { kind: 'bar', slot: '' };
  refreshMenu(); drawPanel();
}

function removeLastProp() {
  if (!props.length) return;
  removeProp(props[props.length - 1]);
}

function removePropsOfKind(kind) {
  let removed = false;
  for (let i = props.length - 1; i >= 0; i--) {
    if (props[i].kind === kind) {
      const pr = props.splice(i, 1)[0];
      clearPropHoverCache(pr);
      if (activePropDrag === pr) activePropDrag = null;
      setLayer(pr.slot, null);
      if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) menuCtx = { kind: 'bar', slot: '' };
      removed = true;
    }
  }
  if (removed) {
    reconcilePropLayerMode(true);
    if (kind === 'fan') notifyCapyFan();
    refreshMenu(); drawPanel();
  }
}

function cyclePropKind(pr) {
  if (!space) return;
  const wasKind = pr.kind;
  const curIdx = PROP_KINDS.indexOf(pr.kind);
  const nextKind = PROP_KINDS[(curIdx + 1) % PROP_KINDS.length];
  const rep = makeProp(pr.slot, nextKind, pr.x, pr.y);
  rep.styleIdx = pr.styleIdx;
  Object.assign(pr, rep);
  drawProp(pr, true);
  if (wasKind === 'fan' || nextKind === 'fan') notifyCapyFan();
  if (wasKind === 'portal' || nextKind === 'portal') {
    for (const o of props) if (o.kind === 'portal') { o.lastKey = ''; drawProp(o, true); }
  }
  refreshMenu(); drawPanel(); wake();
}

function propAnimInterval(pr) {
  let animCount = 0;
  for (const o of props) if (o.kind === 'fan' || o.kind === 'portal') animCount++;
  if (animCount <= 2) return pr.kind === 'portal' ? 0.092 : 0.095;
  // 多动态小部件性能保护：3 个及以上且无宠物靠近 320px 时自动降频至 ~7.4Hz，大幅省 CPU/GPU
  const nearPet = planes.some(p => p.mode !== 'respawn' && Math.abs(p.x - pr.x) < 320 && Math.abs(p.y - pr.y) < 320);
  return nearPet ? 0.098 : 0.135;
}

function buildPropVisual(pr, force = false, forComposite = false) {
  if (!space || space.full) return null;
  if (pr.kind === 'balloon' && now < pr.respawnAt) {
    return { visible: false };
  }
  const mf = morphFile();

  // 热气球温和上下浮动：节流至 22Hz 且 >= 0.6px 变化才触发宿主零重绘 shift()
  if (pr.kind === 'balloon' && !pr.drag && (force || now - (pr.lastShift || 0) >= 0.045)) {
    pr.lastShift = now;
    const ny = clamp(pr.baseY + Math.sin(now * 2.1 + (pr.phaseOff || 0)) * 13, barTop(space) + pr.h / 2 + 8, floorY(space) - pr.h / 2 - 14);
    if (Math.abs(ny - pr.y) >= 0.6 || force) pr.y = ny;
  }

  let cw = pr.w, ch = pr.h, lx = 0, ly = 0;
  if (pr.kind === 'fan') {
    const horiz = pr.dir === 'left' || pr.dir === 'right';
    cw = horiz ? 176 : 112;
    ch = horiz ? 112 : 176;
    pr.w = cw; pr.h = ch;
    const anchorOx = pr.dir === 'right' ? 50 : (pr.dir === 'left' ? cw - 50 : cw / 2);
    const anchorOy = pr.dir === 'up' ? ch - 54 : (pr.dir === 'down' ? 54 : ch / 2);
    lx = +clamp(pr.x - anchorOx, 0, space.w - cw).toFixed(1);
    ly = +clamp(pr.y - anchorOy, barTop(space), floorY(space) - ch).toFixed(1);
  } else {
    lx = +clamp(pr.x - cw / 2, 0, space.w - cw).toFixed(1);
    ly = +clamp(pr.y - ch / 2, barTop(space), floorY(space) - ch).toFixed(1);
  }
  const posStr = `${lx},${ly}`;

  const theme = PROP_THEMES[(pr.styleIdx || 0) % PROP_THEMES.length];
  const failing = now < (pr.failUntil || 0);
  const fxOn = isFxOn();
  const failTick = failing ? Math.floor(now * 20) % 8 : 0;

  let key = '';
  const draw = [];
  if (pr.kind === 'fan') {
    const iv = propAnimInterval(pr);
    const due = force || now - pr.lastDraw >= iv;
    if (due) {
      pr.lastDraw = now;
      pr.frame = (pr.frame + 1) % 8;
    } else if (!forComposite) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    key = `fan|${mf}|${pr.frame}|${pr.dir}|${fxOn ? 1 : 0}|st${pr.styleIdx}|f${failTick}`;
    if (!forComposite && !force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    const wx = pr.dir === 'right' ? 6 : (pr.dir === 'left' ? cw - 98 : cw / 2 - 46);
    const wy = pr.dir === 'up' ? ch - 98 : (pr.dir === 'down' ? 6 : ch / 2 - 46);
    const ribDeg = pr.dir === 'up' ? 270 : (pr.dir === 'down' ? 90 : (pr.dir === 'left' ? 180 : 0));
    const ribRad = (ribDeg * Math.PI) / 180;
    const hubX = wx + 46, hubY = wy + 46;
    draw.push(`line ${n1(hubX)} ${n1(hubY + 12)} ${n1(hubX)} ${n1(Math.min(ch - 4, wy + 94))} 3.8 #8C5E35`);
    if (fxOn) {
      const phase = (pr.frame % 8) / 8;
      for (let i = 0; i < 3; i++) {
        const t = (phase + i / 3) % 1;
        const spread = (i - 1) * 24;
        let rx = cw / 2, ry = ch / 2;
        if (pr.dir === 'up') { rx = cw / 2 + spread; ry = wy + 12 - t * 66; }
        else if (pr.dir === 'down') { rx = cw / 2 + spread; ry = wy + 82 + t * 66; }
        else if (pr.dir === 'right') { rx = wx + 82 + t * 72; ry = ch / 2 + spread; }
        else { rx = wx + 8 - t * 72; ry = ch / 2 + spread; }
        const rSz = Math.round(30 + (1 - Math.abs(t - 0.5) * 1.4) * 10);
        draw.push(`sprite ${n1(rx - rSz / 2)} ${n1(ry - rSz / 2)} ${rSz} ${rSz} 8 ${MORPH_ROWS} ${MORPH.WIND_RIBBON} ${mf} ${ribDeg}`);
      }
      const guideCol = theme.primary;
      if (pr.dir === 'up' || pr.dir === 'down') {
        const gy0 = pr.dir === 'up' ? 8 : wy + 86, gy1 = pr.dir === 'up' ? wy + 6 : ch - 8;
        draw.push(`line ${n1(cw / 2 - 34)} ${n1(gy0)} ${n1(cw / 2 - 34)} ${n1(gy1)} 1.3 ${guideCol}`);
        draw.push(`line ${n1(cw / 2 + 34)} ${n1(gy0)} ${n1(cw / 2 + 34)} ${n1(gy1)} 1.3 ${guideCol}`);
      } else {
        const gx0 = pr.dir === 'right' ? wx + 86 : 8, gx1 = pr.dir === 'right' ? cw - 8 : wx + 6;
        draw.push(`line ${n1(gx0)} ${n1(ch / 2 - 32)} ${n1(gx1)} ${n1(ch / 2 - 32)} 1.3 ${guideCol}`);
        draw.push(`line ${n1(gx0)} ${n1(ch / 2 + 32)} ${n1(gx1)} ${n1(ch / 2 + 32)} 1.3 ${guideCol}`);
      }
    }
    draw.push(`sprite ${n1(wx)} ${n1(wy)} 92 92 8 ${MORPH_ROWS} ${MORPH.FAN[pr.frame % 4]} ${mf} 0`);
    draw.push(`circle ${n1(hubX)} ${n1(hubY)} 5.2 ${theme.accent}`);
    draw.push(`circle ${n1(hubX)} ${n1(hubY)} 2.2 #FFFFFF`);
    draw.push(`circle ${n1(wx + 78)} ${n1(wy + 78)} 10 ${desk.dark ? '#1E293B' : '#FFFFFF'}`);
    draw.push(chevronPoly(wx + 78, wy + 78, ribRad, 11, theme.primary, 2.6));
  } else if (pr.kind === 'trampoline') {
    const hot = now - pr.lastHit < 0.34;
    key = `tramp|${mf}|${hot ? 1 : 0}|${pr.power > 1.1 ? 2 : 1}|st${pr.styleIdx}|f${failTick}`;
    if (!forComposite && !force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    pr.lastDraw = now;
    const rot = failing ? Math.round(Math.sin((pr.failUntil - now) * 30) * 14 * (pr.failDir || 1)) : 0;
    draw.push(`line ${n1(cw * 0.16)} ${n1(ch - 5)} ${n1(cw * 0.84)} ${n1(ch - 5)} 2.6 ${theme.primary}`);
    draw.push(`poly 1.8 ${theme.accent} 8 ${n1(ch - 14)} 18 ${n1(ch - 26)} 18 ${n1(ch - 10)}`);
    draw.push(`poly 1.8 ${theme.accent} ${n1(cw - 8)} ${n1(ch - 14)} ${n1(cw - 18)} ${n1(ch - 26)} ${n1(cw - 18)} ${n1(ch - 10)}`);
    draw.push(`sprite ${n1((cw - 92) / 2)} ${n1(ch - 96)} 92 92 8 ${MORPH_ROWS} ${hot ? MORPH.TRAMPOLINE_BOUNCE : MORPH.TRAMPOLINE_IDLE} ${mf} ${n1(degNorm(rot))}`);
    if (failing) {
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 16 8 #EF4444`);
      draw.push(`text ${n1(cw / 2 - 22)} 1 44 14 10 c #FFFFFF ${pr.failTag || 'SLIP!'}`);
    } else if (pr.power > 1.1) {
      draw.push(chevronPoly(16, ch - 46, -Math.PI / 2, 10, '#F59E0B', 2.2));
      draw.push(chevronPoly(cw - 16, ch - 46, -Math.PI / 2, 10, '#F59E0B', 2.2));
      draw.push(`rect ${n1(cw / 2 - 22)} 0 44 16 8 ${theme.accent}`);
      draw.push(`text ${n1(cw / 2 - 20)} 1 40 14 10 c #FFFFFF MAX`);
    }
  } else if (pr.kind === 'ring') {
    const hot = now - pr.lastHit < 0.55;
    const targeted = fxOn && !failing && now < (pr.targetedUntil || 0);
    const tgtPulse = targeted ? Math.floor(now * 6) % 2 : 0;
    key = `ring|${mf}|${hot ? 1 : 0}|${pr.combo}|st${pr.styleIdx}|t${tgtPulse}|f${failTick}`;
    if (!forComposite && !force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    pr.lastDraw = now;
    const cxR = cw / 2, cyR = ch - 58;
    const rot = failing ? Math.round(Math.sin((pr.failUntil - now) * 28) * 18 * (pr.failDir || 1)) : 0;
    if (pr.combo >= 2 && !failing) {
      const sway = Math.sin(now * 5) * 4;
      draw.push(`poly 2.4 ${theme.ribbonA} ${n1(cxR - 12)} ${n1(cyR + 36)} ${n1(cxR - 18 + sway)} ${n1(ch - 4)} ${n1(cxR - 10 + sway)} ${n1(ch - 10)} ${n1(cxR - 4 + sway)} ${n1(ch - 4)}`);
      draw.push(`poly 2.4 ${theme.ribbonB} ${n1(cxR + 12)} ${n1(cyR + 36)} ${n1(cxR + 4 + sway)} ${n1(ch - 4)} ${n1(cxR + 12 + sway)} ${n1(ch - 10)} ${n1(cxR + 18 + sway)} ${n1(ch - 4)}`);
    }
    if (targeted) {
      draw.push(`ring ${n1(cxR)} ${n1(cyR)} ${n1(tgtPulse ? 49 : 46)} 2.0 0.85 ${theme.primary}`);
      drawStarDiamond(draw, cxR - 44, cyR, 4.2, theme.accent);
      drawStarDiamond(draw, cxR + 44, cyR, 4.2, theme.accent);
    }
    if (failing) {
      draw.push(`ring ${n1(cxR)} ${n1(cyR)} ${n1(47 + (failTick % 2) * 3)} 2.6 1 #EF4444`);
    }
    draw.push(`sprite ${n1(cxR - 48)} ${n1(cyR - 48)} 96 96 8 ${MORPH_ROWS} ${hot ? MORPH.HOOP_HIT : MORPH.HOOP} ${mf} ${n1(degNorm(rot))}`);
    if (failing) {
      draw.push(`rect ${n1(cw / 2 - 26)} 0 52 18 9 #EF4444`);
      draw.push(`text ${n1(cw / 2 - 24)} 2 48 14 10 c #FFFFFF ${pr.failTag || 'MISS!'}`);
    } else if (pr.combo > 0) {
      const badgeCol = pr.combo >= 3 ? '#F59E0B' : theme.accent;
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 18 9 ${badgeCol}`);
      draw.push(`text ${n1(cw / 2 - 22)} 2 44 14 11 c #FFFFFF x${pr.combo}`);
    }
  } else if (pr.kind === 'portal') {
    const iv = propAnimInterval(pr);
    const due = force || now - pr.lastDraw >= iv;
    if (due) {
      pr.lastDraw = now;
    } else if (!forComposite) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    const portalList = props.filter(o => o.kind === 'portal');
    const paired = portalList.length >= 2;
    const pIdx = paired ? (portalList.indexOf(pr) + 1) : 0;
    const phase = Math.floor(now * 2.4) % 2;
    const deg = Math.round(degNorm(now * (failing ? -190 : 110) + (pr.phaseOff || 0) * 40) / 6) * 6;
    key = `portal|${mf}|${phase}|${deg}|st${pr.styleIdx}|f${failTick}|lk${pIdx}`;
    if (!forComposite && !force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    const cxP = cw / 2, cyP = ch - 58;
    const orbitCol = failing ? '#EF4444' : (paired ? '#22D3EE' : theme.primary);
    draw.push(`ring ${n1(cxP)} ${n1(cyP)} 53 1.8 0.78 ${orbitCol}`);
    if (fxOn) {
      const oa = (deg * Math.PI) / 180;
      drawStarDiamond(draw, clamp(cxP + Math.cos(oa) * 51, 8, cw - 8), clamp(cyP + Math.sin(oa) * 51, 8, ch - 8), 4.4, failing ? '#F87171' : theme.accent);
      drawStarDiamond(draw, clamp(cxP - Math.cos(oa) * 51, 8, cw - 8), clamp(cyP - Math.sin(oa) * 51, 8, ch - 8), 3.6, theme.ribbonA);
    }
    draw.push(`sprite ${n1(cxP - 52)} ${n1(cyP - 52)} 104 104 8 ${MORPH_ROWS} ${MORPH.PORTAL[phase]} ${mf} ${n1(deg)}`);
    if (failing) {
      draw.push(`rect ${n1(cw / 2 - 26)} 0 52 16 8 #EF4444`);
      draw.push(`text ${n1(cw / 2 - 24)} 1 48 14 10 c #FFFFFF ${pr.failTag || 'DIZZY!'}`);
    } else if (paired) {
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 16 8 #0EA5E9`);
      draw.push(`text ${n1(cw / 2 - 22)} 1 44 14 10 c #FFFFFF ⇄#${pIdx}`);
    }
  } else {
    const swayIdx = Math.floor(now * 1.4 + (pr.phaseOff || 0)) % 2;
    key = `balloon|${mf}|${swayIdx}|${pr.combo}|st${pr.styleIdx}|f${failTick}`;
    if (!forComposite && !force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return null;
    }
    pr.lastDraw = now;
    const cxB = cw / 2, cyB = ch - 66;
    const rot = failing ? Math.round(Math.sin((pr.failUntil - now) * 24) * 20 * (pr.failDir || 1)) : 0;
    const tailSway = Math.sin(now * 3.4 + (pr.phaseOff || 0)) * 5;
    draw.push(`line ${n1(cxB)} ${n1(cyB + 36)} ${n1(cxB + tailSway)} ${n1(ch - 4)} 1.4 #94A3B8`);
    draw.push(`poly 1.8 ${theme.ribbonA} ${n1(cxB + tailSway * 0.45)} ${n1(cyB + 42)} ${n1(cxB + tailSway * 0.45 + 10)} ${n1(cyB + 46)} ${n1(cxB + tailSway * 0.45)} ${n1(cyB + 50)} ${n1(cxB + tailSway * 0.45)} ${n1(cyB + 42)}`);
    draw.push(`poly 1.8 ${theme.ribbonB} ${n1(cxB + tailSway * 0.8)} ${n1(cyB + 52)} ${n1(cxB + tailSway * 0.8 - 10)} ${n1(cyB + 56)} ${n1(cxB + tailSway * 0.8)} ${n1(cyB + 60)} ${n1(cxB + tailSway * 0.8)} ${n1(cyB + 52)}`);
    draw.push(`sprite ${n1(cxB - 46)} ${n1(cyB - 46)} 92 92 8 ${MORPH_ROWS} ${MORPH.BALLOON[swayIdx]} ${mf} ${n1(degNorm(rot))}`);
    if (failing) {
      draw.push(`rect ${n1(cw / 2 - 28)} 0 56 18 9 #F59E0B`);
      draw.push(`text ${n1(cw / 2 - 26)} 2 52 14 10 c #FFFFFF ${pr.failTag || 'BOING!'}`);
    } else if (pr.combo > 0) {
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 18 9 ${theme.primary}`);
      draw.push(`text ${n1(cw / 2 - 22)} 2 44 14 11 c #FFFFFF ★${pr.combo}`);
    }
  }
  pr.hitBox = { x: lx, y: ly, w: cw, h: ch };
  return { visible: true, lx, ly, cw, ch, key, posStr, draw };
}

function drawCompositeProps(force = false) {
  if (!space || space.full) return;
  for (const s of PROP_SLOTS) setLayer(s, null);
  propCompositeActive = true;
  const halfW = space.w * 0.5;
  const buckets = { props_grp0: [], props_grp1: [] };
  for (const pr of props) {
    const vis = buildPropVisual(pr, force, true);
    if (!vis || !vis.visible) continue;
    let grpSlot = pr.drag?.grpSlot;
    if (!grpSlot) grpSlot = pr.x < halfW ? 'props_grp0' : 'props_grp1';
    buckets[grpSlot].push({ pr, vis });
  }
  for (const gs of PROP_GROUP_SLOTS) {
    const list = buckets[gs];
    propGroupMembers[gs] = list.map(m => m.pr);
    if (lastHoveredPropByGroup[gs] && !propGroupMembers[gs].includes(lastHoveredPropByGroup[gs])) {
      lastHoveredPropByGroup[gs] = null;
    }
    if (!list.length) {
      setLayer(gs, null);
      propGroupCache[gs] = { key: '', pos: '' };
      continue;
    }
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const { vis } of list) {
      minX = Math.min(minX, vis.lx);
      minY = Math.min(minY, vis.ly);
      maxX = Math.max(maxX, vis.lx + vis.cw);
      maxY = Math.max(maxY, vis.ly + vis.ch);
    }
    const gx = +clamp(minX, 0, Math.max(0, space.w - 4)).toFixed(1);
    const gy = +clamp(minY, barTop(space), Math.max(barTop(space), floorY(space) - 4)).toFixed(1);
    const gw = clamp(Math.ceil(maxX - gx), 16, space.w);
    const gh = clamp(Math.ceil(maxY - gy), 16, space.h);
    const posStr = `${gx},${gy}`;
    const keyParts = list.map(({ pr, vis }) => `${pr.slot}:${vis.key}@${Math.round(vis.lx - gx)},${Math.round(vis.ly - gy)}`);
    const grpKey = `${gw}x${gh}|${keyParts.join('||')}`;
    const cache = propGroupCache[gs];
    if (!force && grpKey === cache.key) {
      if (posStr !== cache.pos) {
        cache.pos = posStr;
        setLayer(gs, { x: gx, y: gy });
      }
      continue;
    }
    const combined = [];
    for (const { vis } of list) {
      const ops = offsetDrawOps(vis.draw, vis.lx - gx, vis.ly - gy);
      for (const op of ops) combined.push(op);
    }
    cache.key = grpKey;
    cache.pos = posStr;
    setLayer(gs, { x: gx, y: gy, w: gw, h: gh, hit: true, draw: combined });
  }
}

function drawProp(pr, force = false) {
  if (!space || space.full) return;
  if (isCompositePropsMode()) {
    drawCompositeProps(force);
    return;
  }
  if (propCompositeActive) reconcilePropLayerMode(false);
  const vis = buildPropVisual(pr, force, false);
  if (!vis) return;
  if (!vis.visible) {
    if (liveLayers.has(pr.slot)) setLayer(pr.slot, null);
    return;
  }
  pr.lastKey = vis.key;
  pr.lastPos = vis.posStr;
  setLayer(pr.slot, { x: vis.lx, y: vis.ly, w: vis.cw, h: vis.ch, hit: true, draw: vis.draw });
}

const lastHoveredPropByGroup = { props_grp0: null, props_grp1: null };
function clearPropHoverCache(target = null) {
  for (const gs of PROP_GROUP_SLOTS) {
    if (!target || lastHoveredPropByGroup[gs] === target) lastHoveredPropByGroup[gs] = null;
  }
}
function findPropInGroup(grpSlot, x, y) {
  const candidates = (propGroupMembers[grpSlot]?.length ? propGroupMembers[grpSlot] : props)
    .filter(pr => !(pr.kind === 'balloon' && now < pr.respawnAt));
  if (!candidates.length) {
    lastHoveredPropByGroup[grpSlot] = null;
    return null;
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    const remembered = lastHoveredPropByGroup[grpSlot];
    return remembered && candidates.includes(remembered) ? remembered : null;
  }
  for (let i = candidates.length - 1; i >= 0; i--) {
    const pr = candidates[i], hb = pr.hitBox;
    if (hb && x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
      lastHoveredPropByGroup[grpSlot] = pr;
      return pr;
    }
  }
  let best = null, bestDist = 96;
  for (let i = candidates.length - 1; i >= 0; i--) {
    const pr = candidates[i];
    const d = Math.hypot(x - pr.x, y - pr.y);
    if (d < bestDist) { bestDist = d; best = pr; }
  }
  lastHoveredPropByGroup[grpSlot] = best;
  return best;
}

// ---------- 立体折纸弹弓瞄准层（aim：3D 折纸 Y 形锚架 + 双层张力纸带 + 蓄力弧环 + 折纸折箭弹道） ----------
function calcFlickVel(path, endX, endY, launchMul, maxV) {
  const recent = path.filter(pt => now - pt.t < 0.11);
  const a = recent[0];
  if (!a) return { vx: 0, vy: 0 };
  const last = recent[recent.length - 1];
  if (now - last.t > 0.07 && Math.hypot(endX - last.x, endY - last.y) < 6) return { vx: 0, vy: 0 };
  const dx = endX - a.x, dy = endY - a.y, dist = Math.hypot(dx, dy);
  if (dist < 10) return { vx: 0, vy: 0 };
  const span = Math.max(now - a.t, 0.04);
  const raw = (dist / span) * 0.56 * launchMul;
  const speed = maxV * Math.tanh(raw / maxV);
  return { vx: (dx / dist) * speed, vy: (dy / dist) * speed };
}

function predictBallistic(plane, ax, ay, vx0, vy0) {
  const pts = [];
  const top = barTop(space) + 18, floor = floorY(space) - 18;
  const grav = plane.form === 'shuriken' ? 35 : (plane.form === 'frog' || plane.form === 'crab' ? 1280 : (plane.form === 'rocket' ? 110 : MODEL_SPEC[plane.model].g * 0.62));
  let sx = ax, sy = ay, svx = vx0, svy = vy0;
  for (let i = 0; i < 12; i++) {
    const dt = plane.form === 'shuriken' ? 0.036 : 0.042;
    svy += grav * dt;
    sx += svx * dt;
    sy += svy * dt;
    if (plane.form === 'shuriken') {
      if (sx < 18) { sx = 18; svx = Math.abs(svx); }
      else if (sx > space.w - 18) { sx = space.w - 18; svx = -Math.abs(svx); }
      if (sy < top) { sy = top; svy = Math.abs(svy); }
      else if (sy > floor) { sy = floor; svy = -Math.abs(svy); }
    }
    pts.push({ x: sx, y: sy });
  }
  return pts;
}

// 弹弓渐进阻尼皮筋拉距、点击/长按/白手套分层阈值（短点绝不闪白手套，长按或拖动 >= 12px 才进入抓持）
const SLING_MAX_RAW_PULL = 420;
const CLICK_DRAG_PX = 12;
const CHARGE_START_MS = 210;
const HOLD_GLOVE_MS = 320;
const PLANE_HOLD_GLOVE_MS = HOLD_GLOVE_MS;
const PLANE_SLING_DISP = CLICK_DRAG_PX;
let lastRightDownAt = 0;
const holdElapsedMs = d => Date.now() - (d.startMs ?? Math.round(d.startT * 1000));
const slingshotVisualDist = r => Math.min(300, r <= 185 ? r : 185 + (r - 185) * 0.36);
function slingshotLaunchPower(rawPull, spec) {
  const eff = clamp(rawPull, 0, SLING_MAX_RAW_PULL);
  const charge = clamp((eff - 24) / (SLING_MAX_RAW_PULL - 24), 0, 1);
  const base = 420 + Math.pow(charge, 0.92) * 1330;
  return clamp(base * (0.85 + 0.15 * (spec?.launch ?? 1.0)), 420, Math.min(spec?.maxV ?? 2350, 1950));
}

function syncSlingshotReticle(plane, d) {
  if (!space || !d) return null;
  const ax = d.anchorX, forkY = d.anchorY - 20;
  const dx = ax - plane.x, dy = forkY - plane.y;
  const visDist = Math.hypot(dx, dy);
  const rawPull = Number.isFinite(d.rawPull) ? d.rawPull : visDist;
  if (rawPull < 24 || (visDist < 1 && !Number.isFinite(d.pullDirX))) {
    d.reticleX = NaN;
    d.reticleY = NaN;
    return null;
  }
  const ux = Number.isFinite(d.pullDirX) ? d.pullDirX : (dx / visDist);
  const uy = Number.isFinite(d.pullDirY) ? d.pullDirY : (dy / visDist);
  const power = slingshotLaunchPower(rawPull, MODEL_SPEC[plane.model]);
  const pts = predictBallistic(plane, ax, forkY, ux * power, uy * power);
  const retPt = pts[Math.min(pts.length - 1, 6)];
  d.reticleX = clamp(retPt.x, 24, space.w - 24);
  d.reticleY = clamp(retPt.y, barTop(space) + 24, floorY(space) - 24);
  return { ux, uy, pts };
}

function drawAim(plane) {
  const d = plane.drag;
  if (!d || d.kind !== 'plane' || !d.slingshot || !space || space.full) { clearAimLayer(plane.slot); return; }
  const ax = d.anchorX, ay = d.anchorY;
  // 愤怒的小鸟同款竖立木质弹弓：发射中心在双叉口正中 (ax, ay - 20)
  const forkY = ay - 20;
  const dx = ax - plane.x, dy = forkY - plane.y;
  const visDist = Math.hypot(dx, dy);
  const rawPull = d.rawPull || visDist;

  // 拖回叉口 24px 内显示柔和取消环，松手优雅取消发射
  if (rawPull < 24 || visDist < 1) {
    const rw = 84, rh = 84;
    const lx = clamp(ax - rw / 2, 0, space.w - rw);
    const ly = clamp(ay - rh / 2, barTop(space), floorY(space) - rh);
    aimOwnerSlot = plane.slot;
    setLayer('aim', {
      x: +lx.toFixed(1), y: +ly.toFixed(1), w: rw, h: rh, hit: false,
      draw: [
        `ring 42 22 20 2.8 1 #94A3B8`,
        `sprite 6 6 72 72 8 4 ${FX.AB_SLING} ${FX_FILE} 0`,
      ],
    });
    return;
  }

  const pct = clamp(rawPull / SLING_MAX_RAW_PULL, 0, 1);
  if (pct >= 0.85) {
    if (!plane.overloadAt) plane.overloadAt = now;
    if (now - plane.overloadAt >= 0.50) {
      plane.onFire = true;
      plane.fireUntil = Math.max(plane.fireUntil || 0, now + 4.4);
    }
  } else {
    plane.overloadAt = 0;
  }

  const calc = syncSlingshotReticle(plane, d);
  if (!calc) return;
  const { ux, uy, pts } = calc;

  // 竖立木质 Y 形弹弓左右双叉固定挂点 + 兜住纸飞机机尾的皮革皮兜坐标
  const fL = { x: ax - 16, y: forkY - 2 };
  const fR = { x: ax + 16, y: forkY - 2 };
  const tier3 = pct >= 0.85;
  const tier2 = pct >= 0.45 && !tier3;
  const vib = (plane.onFire || tier3) ? Math.sin(now * 62) * (plane.onFire ? 2.1 : 1.3) : 0;
  const tailDist = plane.size * 0.28;
  const pouchX = plane.x - ux * tailDist + vib;
  const pouchY = plane.y - uy * tailDist;

  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const pt of [fL, fR, { x: ax, y: ay + 36 }, { x: pouchX, y: pouchY }, ...pts, { x: d.reticleX, y: d.reticleY }]) {
    minX = Math.min(minX, pt.x - 44); minY = Math.min(minY, pt.y - 44);
    maxX = Math.max(maxX, pt.x + 44); maxY = Math.max(maxY, pt.y + 44);
  }
  minX = clamp(minX, 0, space.w - 76); minY = clamp(minY, 0, space.h - 76);
  maxX = clamp(maxX, minX + 76, space.w); maxY = clamp(maxY, minY + 76, space.h);
  const w = Math.ceil(maxX - minX), h = Math.ceil(maxY - minY);

  const aimDeg = degNorm((Math.atan2(uy, ux) * 180) / Math.PI);
  const bandW = clamp(6.6 - pct * 3.0, 3.0, 6.6);
  const bandOuter = (plane.onFire || tier3) ? '#991B1B' : (tier2 ? '#78350F' : '#2D180A');
  const bandInner = (plane.onFire || tier3) ? '#FDE047' : (tier2 ? '#F59E0B' : '#5C3317');

  const draw = [];
  // 0) 三档蓄力环提示（中档琥珀 / 满蓄烈焰高光）
  if (tier2 || tier3) {
    draw.push(`ring ${n1(ax - minX)} ${n1(forkY - minY)} ${n1(22 + pct * 8)} ${tier3 ? '2.8' : '2.0'} ${n1(pct)} ${tier3 ? '#EF4444' : '#F59E0B'}`);
  }
  // 1) 后股弹性皮筋（远侧叉尖 -> 机尾皮兜）
  draw.push(`line ${n1(fR.x - minX)} ${n1(fR.y - minY)} ${n1(pouchX - minX)} ${n1(pouchY - minY)} ${n1(bandW)} ${bandOuter}`);
  draw.push(`line ${n1(fR.x - minX)} ${n1(fR.y - minY)} ${n1(pouchX - minX)} ${n1(pouchY - minY)} ${n1(bandW * 0.48)} ${bandInner}`);
  // 2) 愤怒的小鸟同款竖立木质 Y 形弹弓叉架（绝不倒转！）
  draw.push(`sprite ${n1(ax - minX - 36)} ${n1(ay - minY - 36)} 72 72 8 4 ${FX.AB_SLING} ${FX_FILE} 0`);
  // 3) 前股弹性皮筋（近侧叉尖 -> 机尾皮兜）
  draw.push(`line ${n1(fL.x - minX)} ${n1(fL.y - minY)} ${n1(pouchX - minX)} ${n1(pouchY - minY)} ${n1(bandW)} ${bandOuter}`);
  draw.push(`line ${n1(fL.x - minX)} ${n1(fL.y - minY)} ${n1(pouchX - minX)} ${n1(pouchY - minY)} ${n1(bandW * 0.48)} ${bandInner}`);
  // 4) 兜住纸飞机尾部的缝线皮革皮兜
  draw.push(`sprite ${n1(pouchX - minX - 18)} ${n1(pouchY - minY - 18)} 36 36 8 4 ${FX.SLING_POUCH} ${FX_FILE} ${n1(aimDeg)}`);

  // 5) 经典愤怒的小鸟白点抛物线轨迹（三档色温提示：白 -> 金 -> 烈焰橙黄）
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (pt.x < minX + 8 || pt.x > maxX - 8 || pt.y < minY + 8 || pt.y > maxY - 8) continue;
    const r = Math.max(2.4, 5.2 - i * 0.25);
    const dotCol = (plane.onFire || tier3) ? (i % 2 ? '#FF6B35' : '#FFE066') : (tier2 ? (i % 2 ? '#FDE047' : '#FFFFFF') : '#FFFFFF');
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r + 1.3)} #1E293B`);
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r)} ${dotCol}`);
  }

  if (isChaos()) {
    const rSz = (isHeavyChaos() ? 44 : 38) + Math.sin(now * 16) * 3;
    draw.push(`sprite ${n1(d.reticleX - minX - rSz / 2)} ${n1(d.reticleY - minY - rSz / 2)} ${n1(rSz)} ${n1(rSz)} 8 4 ${FX.RETICLE} ${FX_FILE} ${n1(degNorm(now * 70))}`);
  }
  aimOwnerSlot = plane.slot;
  setLayer('aim', { x: +minX.toFixed(1), y: +minY.toFixed(1), w, h, hit: false, draw });
}

// 青蛙按压蓄力可视化（脚底紧贴地面的不裁切折纸弹簧压板 + 水平蓄力条 + 向上伸展抛物线导引点，绝无弹弓与遮罩截断！）
function frogPressCharge(plane, d = plane.drag) {
  if (!d || d.kind !== 'frog_press') return { pct: 0, vx: 0, vy: -420, dir: plane.frogFace || 1 };
  const held = Math.max(0, now - (d.chargeStartT ?? d.startT));
  const pct = clamp(held / 1.05, 0.08, 1);
  const steerX = clamp((d.curX - d.baseX) / 115, -1, 1);
  const dir = Math.abs(d.curX - d.baseX) > 10 ? (steerX >= 0 ? 1 : -1) : (plane.frogFace || 1);
  const horizK = Math.abs(d.curX - d.baseX) > 10 ? clamp(Math.abs(steerX) * 0.85 + 0.35, 0.35, 1.15) : 0.72;
  const vx = dir * (185 + pct * 485) * horizK;
  const vy = -(390 + pct * 850);
  return { pct, vx, vy, dir };
}

function drawFrogCharge(plane) {
  const d = plane.drag;
  if (!d || d.kind !== 'frog_press' || !space || space.full) { clearAimLayer(plane.slot); return; }
  const { pct, vx, vy } = frogPressCharge(plane);
  const pts = [];
  let sx = plane.x, sy = plane.y, svx = vx, svy = vy;
  for (let i = 0; i < 8; i++) {
    const dt = 0.052;
    svy += 1280 * dt;
    sx += svx * dt; sy += svy * dt;
    pts.push({ x: sx, y: sy });
  }
  const springY = clamp(plane.y + plane.size * 0.25, barTop(space) + 32, floorY(space) - 8);
  let minX = plane.x - 68, maxX = plane.x + 68, minY = plane.y - 68, maxY = springY + 14;
  for (const pt of pts) {
    minX = Math.min(minX, pt.x - 24); maxX = Math.max(maxX, pt.x + 24);
    minY = Math.min(minY, pt.y - 24); maxY = Math.max(maxY, pt.y + 24);
  }
  minX = clamp(minX, 0, Math.max(0, space.w - 84));
  minY = clamp(minY, 0, Math.max(0, space.h - 84));
  maxX = clamp(maxX, minX + 84, space.w);
  maxY = clamp(maxY, minY + 84, space.h);
  const w = Math.ceil(maxX - minX), h = Math.ceil(maxY - minY);
  const col = pct > 0.78 ? '#FF6B35' : (pct > 0.42 ? '#34D399' : '#38BDF8');
  const cx = plane.x - minX, fy = clamp(springY - minY, 16, h - 10);
  const barW = 54, fillW = Math.max(6, barW * pct);
  const spW = 14 + pct * 14, spH = Math.max(3.5, 8.5 - pct * 4.5);
  const draw = [
    `rect ${n1(cx - barW / 2 - 1)} ${n1(fy - 1)} ${n1(barW + 2)} 8 4 #1E293B`,
    `rect ${n1(cx - barW / 2)} ${n1(fy)} ${n1(fillW)} 6 3 ${col}`,
    `poly 2.6 ${col} ${n1(cx - spW)} ${n1(fy - 2)} ${n1(cx - spW * 0.45)} ${n1(fy - 2 - spH)} ${n1(cx)} ${n1(fy - 2)} ${n1(cx + spW * 0.45)} ${n1(fy - 2 - spH)} ${n1(cx + spW)} ${n1(fy - 2)}`,
  ];
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (pt.x < minX + 8 || pt.x > maxX - 8 || pt.y < minY + 8 || pt.y > maxY - 8) continue;
    const r = Math.max(2.3, 4.8 - i * 0.32);
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r + 1.1)} #1E293B`);
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r)} ${i === 0 ? col : '#FFFFFF'}`);
  }
  aimOwnerSlot = plane.slot;
  setLayer('aim', { x: +minX.toFixed(1), y: +minY.toFixed(1), w, h, hit: false, draw });
}

// 旋风手里剑指尖蓄转环（无弹弓）
function drawShurikenCharge(plane) {
  const d = plane.drag;
  if (!d || d.kind !== 'spin_charge' || !space || space.full) { clearAimLayer(plane.slot); return; }
  const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.08, 1);
  const rw = 160, rh = 160;
  const lx = clamp(plane.x - rw / 2, 0, space.w - rw);
  const ly = clamp(plane.y - rh / 2, barTop(space), floorY(space) - rh);
  const cx = plane.x - lx, cy = plane.y - ly;
  const col = pct > 0.75 ? '#FF6B35' : '#60C5FF';
  const dirAng = d.aimAng ?? plane.ang;
  const draw = [
    `ring ${n1(cx)} ${n1(cy)} ${n1(34 + pct * 14)} 3.2 ${n1(pct)} ${col}`,
    chevronPoly(cx + Math.cos(dirAng) * (46 + pct * 18), cy + Math.sin(dirAng) * (46 + pct * 18), dirAng, 14, '#FFFFFF', 2.8),
  ];
  aimOwnerSlot = plane.slot;
  setLayer('aim', { x: +lx.toFixed(1), y: +ly.toFixed(1), w: rw, h: rh, hit: false, draw });
}

// 折纸火箭发射台点火蓄压可视化（无弹弓）
function drawRocketCharge(plane) {
  const d = plane.drag;
  if (!d || d.kind !== 'rocket_charge' || !space || space.full) { clearAimLayer(plane.slot); return; }
  const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.08, 1);
  const rw = 150, rh = 160;
  const lx = clamp(plane.x - rw / 2, 0, space.w - rw);
  const ly = clamp(plane.y - rh / 2, barTop(space), floorY(space) - rh);
  const cx = plane.x - lx, cy = plane.y - ly;
  const col = pct > 0.7 ? '#FF5722' : '#FFB020';
  const ang = d.aimAng ?? (-Math.PI / 2);
  const draw = [
    `ring ${n1(cx)} ${n1(cy + 16)} ${n1(24 + pct * 14)} 3.4 ${n1(pct)} ${col}`,
    chevronPoly(cx + Math.cos(ang) * (44 + pct * 16), cy + Math.sin(ang) * (44 + pct * 16), ang, 14, '#FFE066', 2.8),
  ];
  if (pct > 0.35) {
    draw.push(`sprite ${n1(cx - Math.cos(ang) * 28 - 14)} ${n1(cy - Math.sin(ang) * 28 - 14)} 28 28 8 4 ${FX.FLAME} ${FX_FILE} ${n1(degNorm((ang * 180) / Math.PI + 90))}`);
  }
  aimOwnerSlot = plane.slot;
  setLayer('aim', { x: +lx.toFixed(1), y: +ly.toFixed(1), w: rw, h: rh, hit: false, draw });
}

// ---------- 退出/取消拖拽自愈（配合官方宿主截图丢捕获 220ms 补发 up，以及失焦/切窗/cancel 兼容兜底） ----------
function cancelAimHold(p, resetLayer = false) {
  if (!p) return;
  const d = p.drag;
  p.drag = null;
  p.onFire = false;
  p.overloadAt = 0;
  clearAimLayer(p.slot);
  if (p.mode === 'aim') {
    if (d?.prevMode === 'sail' && (p.form === 'boat' || p.form === 'koi')) {
      p.mode = 'sail';
      p.perch = d.prevPerch || (space ? { kind: 'floor', l: p.size * 0.36, r: space.w - p.size * 0.36, y: floorY(space) - p.size * 0.26 } : null);
      p.vx = p.boatDir * p.boatSpd; p.vy = 0;
    } else if (d?.prevMode === 'walk' && (p.form === 'crab' || p.form === 'fox')) {
      p.mode = 'walk';
      p.perch = d.prevPerch || (space ? { kind: 'floor', l: p.size * 0.36, r: space.w - p.size * 0.36, y: floorY(space) - p.size * 0.28 } : null);
      p.vx = p.crabDir * 88; p.vy = 0;
    } else if (d?.prevMode === 'perch' && d.prevPerch && d.prevPerch.kind !== 'capy' && d.prevPerch.kind !== 'capy_nose') {
      p.mode = 'perch';
      p.perch = d.prevPerch;
      p.vx = 0; p.vy = 0;
      p.perchUntil = now + rand(4, 8);
      if (p.form === 'frog') p.frogJumpAt = now + rand(1.0, 1.8);
    } else {
      p.mode = 'glide';
      p.perch = null;
      p.vx = (p.vx || (Math.random() < 0.5 ? 1 : -1) * 260);
      p.vy = -80;
      p.ang = Math.atan2(p.vy, p.vx);
    }
  }
  p.lastKey = '';
  p.lastPos = '';
  if (resetLayer) setLayer(p.slot, null);
  p.draw(true);
}

function cancelAllAimHolds(resetLayer = false) {
  let anyCancelled = false;
  for (const p of planes) {
    if (p.mode === 'aim' || p.drag) {
      cancelAimHold(p, resetLayer);
      anyCancelled = true;
    }
  }
  if (!anyCancelled && aimOwnerSlot) clearAimLayer();
}

// 被卡皮巴拉踩扁后的「薄纸片 + 三段式自动折纸复原动画」（全皮肤/动漫风同步，0 额外贴图）
function drawFlatPaperSheet(draw, cx, cy, sz, form, foldT = 0) {
  const comic = isComic();
  const sk = skinKey();
  const pal = comic
    ? { bg: '#FDFBF4', inner: '#EAE6F7', border: '#1E2642', crease: '#94A3B8', accent: '#F472B6' }
    : (sk === 'kraft'
      ? { bg: '#D6B48C', inner: '#B89164', border: '#8C5E35', crease: '#A97C50', accent: '#6B4423' }
      : (sk === 'origami'
        ? { bg: '#FFF4F2', inner: '#EF4444', border: '#DC2626', crease: '#FCA5A5', accent: '#EF4444' }
        : (sk === 'foil'
          ? { bg: '#E2E8F0', inner: '#CBD5E1', border: '#475569', crease: '#94A3B8', accent: '#38BDF8' }
          : { bg: '#F8FAFC', inner: '#E2E8F0', border: '#334155', crease: '#93C5FD', accent: '#F87171' })));
  const baseY = cy + sz * 0.30;

  // 阶段 0：平铺薄纸静置（foldT === 0）
  if (foldT <= 0.001) {
    const hw = sz * 0.58, hh = sz * 0.085;
    draw.push(`rect ${n1(cx - hw + 2)} ${n1(baseY - hh + 2.5)} ${n1(hw * 2)} ${n1(hh * 2)} 2 #1E293B`);
    draw.push(`rect ${n1(cx - hw)} ${n1(baseY - hh)} ${n1(hw * 2)} ${n1(hh * 2)} 2 ${pal.bg}`);
    if (!comic && sk === 'lined') {
      draw.push(`line ${n1(cx - hw + 6)} ${n1(baseY - hh * 0.25)} ${n1(cx + hw - 6)} ${n1(baseY - hh * 0.25)} 1.0 ${pal.crease}`);
      draw.push(`line ${n1(cx - hw + 6)} ${n1(baseY + hh * 0.35)} ${n1(cx + hw - 6)} ${n1(baseY + hh * 0.35)} 1.0 ${pal.crease}`);
      draw.push(`line ${n1(cx - hw * 0.55)} ${n1(baseY - hh + 1)} ${n1(cx - hw * 0.55)} ${n1(baseY + hh - 1)} 1.2 ${pal.accent}`);
    }
    draw.push(`poly ${comic ? '2.2' : '1.5'} ${pal.border} ${n1(cx - hw)} ${n1(baseY - hh)} ${n1(cx + hw)} ${n1(baseY - hh)} ${n1(cx + hw * 0.94)} ${n1(baseY + hh)} ${n1(cx - hw * 0.94)} ${n1(baseY + hh)} ${n1(cx - hw)} ${n1(baseY - hh)}`);
    draw.push(`line ${n1(cx - hw * 0.85)} ${n1(baseY - hh * 0.85)} ${n1(cx + hw * 0.85)} ${n1(baseY + hh * 0.85)} 1.2 ${pal.crease}`);
    draw.push(`line ${n1(cx + hw * 0.85)} ${n1(baseY - hh * 0.85)} ${n1(cx - hw * 0.85)} ${n1(baseY + hh * 0.85)} 1.2 ${pal.crease}`);
    draw.push(`line ${n1(cx)} ${n1(baseY - hh)} ${n1(cx)} ${n1(baseY + hh)} 1.1 ${pal.crease}`);
    return;
  }

  // 阶段 1（0..0.44）：左右两翼沿中缝向上对折合拢（Valley Fold）
  if (foldT < 0.44) {
    const p1 = clamp(foldT / 0.44, 0, 1);
    const wingSpan = sz * (0.58 - 0.30 * p1);
    const liftH = sz * (0.08 + 0.36 * p1);
    const bodyY = baseY - p1 * 5;
    draw.push(`rect ${n1(cx - wingSpan * 0.9)} ${n1(baseY - 3)} ${n1(wingSpan * 1.8)} 7 3 #1E293B`);
    // 左翼与右翼对折翻起（外纸面 + 折翼轮廓 + 折痕中脊）
    draw.push(`poly ${comic ? '2.4' : '1.8'} ${pal.border} ${n1(cx)} ${n1(bodyY)} ${n1(cx - wingSpan)} ${n1(bodyY - liftH)} ${n1(cx - wingSpan * 0.72)} ${n1(bodyY - liftH * 0.42)} ${n1(cx)} ${n1(bodyY + 4)}`);
    draw.push(`poly ${comic ? '2.4' : '1.8'} ${pal.border} ${n1(cx)} ${n1(bodyY)} ${n1(cx + wingSpan)} ${n1(bodyY - liftH)} ${n1(cx + wingSpan * 0.72)} ${n1(bodyY - liftH * 0.42)} ${n1(cx)} ${n1(bodyY + 4)}`);
    // 填充折翼亮纸核心线
    draw.push(`line ${n1(cx - 2)} ${n1(bodyY - 2)} ${n1(cx - wingSpan * 0.88)} ${n1(bodyY - liftH * 0.82)} 6.5 ${pal.bg}`);
    draw.push(`line ${n1(cx + 2)} ${n1(bodyY - 2)} ${n1(cx + wingSpan * 0.88)} ${n1(bodyY - liftH * 0.82)} 6.5 ${pal.inner}`);
    draw.push(`line ${n1(cx)} ${n1(bodyY - liftH * 0.15)} ${n1(cx)} ${n1(bodyY + 4)} 2.0 ${pal.accent}`);
    return;
  }

  // 阶段 2（0.44..0.78）：二次折角收拢成立体折纸坯（Corner Tuck & Origami Base）
  const p2 = clamp((foldT - 0.44) / 0.34, 0, 1);
  const peakH = sz * (0.36 + 0.24 * p2);
  const baseW = sz * (0.34 - 0.08 * p2);
  const tuckY = baseY - p2 * 8;
  draw.push(`rect ${n1(cx - baseW)} ${n1(baseY - 3)} ${n1(baseW * 2)} 7 3 #1E293B`);
  // 三面立体折纸棱锥轮廓（左折面 + 中脊 + 右折面）
  draw.push(`rect ${n1(cx - baseW * 0.78)} ${n1(tuckY - peakH * 0.65)} ${n1(baseW * 1.56)} ${n1(peakH * 0.68)} 4 ${pal.bg}`);
  draw.push(`poly ${comic ? '2.6' : '2.0'} ${pal.border} ${n1(cx - baseW)} ${n1(tuckY)} ${n1(cx)} ${n1(tuckY - peakH)} ${n1(cx + baseW)} ${n1(tuckY)} ${n1(cx)} ${n1(tuckY + 5)} ${n1(cx - baseW)} ${n1(tuckY)}`);
  draw.push(`line ${n1(cx)} ${n1(tuckY - peakH)} ${n1(cx)} ${n1(tuckY + 5)} 2.0 ${pal.accent}`);
  draw.push(`line ${n1(cx - baseW * 0.65)} ${n1(tuckY - peakH * 0.35)} ${n1(cx + baseW * 0.65)} ${n1(tuckY - peakH * 0.35)} 1.5 ${pal.crease}`);
  // 折角成型时左右侧微翘小折耳
  const ear = 6 + p2 * 10;
  draw.push(`poly 2.0 ${pal.border} ${n1(cx - baseW * 0.6)} ${n1(tuckY - peakH * 0.4)} ${n1(cx - baseW - ear)} ${n1(tuckY - peakH * 0.72)} ${n1(cx - baseW * 0.3)} ${n1(tuckY - peakH * 0.65)}`);
  draw.push(`poly 2.0 ${pal.border} ${n1(cx + baseW * 0.6)} ${n1(tuckY - peakH * 0.4)} ${n1(cx + baseW + ear)} ${n1(tuckY - peakH * 0.72)} ${n1(cx + baseW * 0.3)} ${n1(tuckY - peakH * 0.65)}`);
}

// ---------- 九大百变折纸宠物实体 ----------
let planes = [];

class Plane {
  constructor(idx) {
    this.idx = idx;
    this.slot = SLOTS[idx] ?? `p${idx}`;
    this.model = this.pickModel();
    this.form = this.pickForm();
    this.size = planeSize();
    this.x = 280 + idx * 140;
    this.y = 190 + idx * 50;
    this.vx = 290 * (idx % 2 ? -1 : 1);
    this.vy = -30;
    this.ang = idx % 2 ? Math.PI : 0;
    this.mode = 'glide'; // glide | perch | sail | walk | hover | aim | ball | stuck | loop | respawn
    this.perch = null;
    this.perchUntil = 0;
    this.hoverUntil = 0;
    this.respawnAt = 0;
    this.hatSize = 42;
    this.stuckWinId = null;
    this.stuckUntil = 0;
    this.stuckBaseAng = 0;
    this.ballUntil = 0;
    this.ballVolleys = 0;
    this.loopEnd = 0;
    this.loopDir = 1;
    this.homeX = 0; this.homeY = 0; this.returnActive = false;
    this.bombTarget = null;
    this.carpetMode = false; this.carpetEnd = 0;
    this.onFire = false; this.fireUntil = 0; this.overloadAt = 0;
    this.crumpleUntil = 0; this.dizzyUntil = 0;
    this.nextBombAt = now + rand(3, 6);
    this.nextDiveAt = now + rand(2.5, 5.5);
    this.airdropTarget = null;
    // 百变形态专属状态与窄空间防卡死/防刷特效护栏
    this.tempMorphUntil = 0;
    this.revertForm = '';
    this.morphedAt = now - rand(0, 8);
    this.manualHoldUntil = 0;
    this.prevAutoForm = '';
    this.morphFoldStart = 0;
    this.morphFoldDur = 0;
    this.morphAutoFold = false;
    this.groupCursor = { sky: 0, land: 0, stunt: 0 };
    this.nextAutoMorphAt = now + 34 + idx * 12 + rand(0, 12);
    this.flatUntil = 0;
    this.flatByCapy = '';
    this.squashCd = 0;
    this.chaosHitCd = 0;
    this.impactFxCd = 0;
    this.passThroughUntil = 0;
    this.bounceTimes = [];
    this.ignoreWinId = null;
    this.ignoreWinUntil = 0;
    this.winHopCount = 0;
    this.perchCd = 0;
    this.stuckCd = 0;
    this.stallAt = now;
    this.stallX = this.x;
    this.stallY = this.y;
    this.dragonRamAt = now + rand(4.0, 6.5);
    this.frogJumpAt = now + rand(1.1, 2.0);
    this.frogFace = idx % 2 ? -1 : 1;
    this.frogChainJumps = 0;
    this.ricochetsLeft = 4;
    this.shurikenSpin = 720;
    this.boatDir = idx % 2 ? -1 : 1;
    this.boatSpd = 78;
    this.boatWaveVel = 0;
    this.boatRockAmp = 0;
    this.boatRockPhase = 0;
    this.boatHover = null;
    this.boatBoostUntil = 0;
    this.boatHasOrange = false;
    this.boatOrangeCd = 0;
    this.crabDir = idx % 2 ? -1 : 1;
    this.crabBurstVel = 0;
    this.crabHover = null;
    this.crabSnapUntil = 0;
    this.crabDodgeUntil = 0;
    this.crabSnipAt = now + rand(3.5, 6.5);
    this.frogCrouchUntil = 0;
    this.dragonTrail = [];
    this.dragonSpine = [];
    this.dragonStuntUntil = 0;
    this.dragonStuntCenter = null;
    this.dragonStuntDir = idx % 2 ? -1 : 1;
    this.dragonPearlAt = now + rand(6, 11);
    this.dragonRainCd = 0;
    this.dragonDrawAt = 0;
    this.orbitSign = idx % 2 ? -1 : 1;
    this.bfStillSince = 0;
    this.bfFollow = null;
    this.bfTarget = null;
    this.rocketEnd = 0;
    this.healCd = 0;
    this.danceCd = 0;
    this.wheelCd = 0;
    this.ringCd = 0; this.portalCd = 0; this.capyBonkCd = 0; this.trampCd = 0;
    this.crownUntil = 0;
    this.lastPropKind = ''; this.lastPropAt = 0; this.fanComboCd = 0;
    this.propGoal = null; this.propSeekCd = now + rand(1.4, 3.8);
    this.ringSnagUntil = 0; this.ringSnagSlot = ''; this.ringSnagSide = 1;
    this.fleetCd = 0;
    this.lastTapAt = 0;
    this.hoverCalmUntil = 0;
    this.crabHoverPauseUntil = 0;
    this.tapHoldUntil = 0;
    this.pendingTapAct = '';
    this.pendingTapAt = 0;
    this.pendingTapVx = 0;
    this.pendingTapVy = 0;
    this.frogFlipUntil = 0;
    this.craneBlessUntil = 0;
    this.crabDanceUntil = 0;
    this.shurikenCloneUntil = 0;
    this.dragonPearlShowUntil = 0;
    this.boatFishUntil = 0;
    this.nextBoatFishAt = now + rand(18, 30);
    // 15 形态扩展、生态学习记忆、摇团折纸重折与五区灵动驻留状态
    this.pinnedTopBar = false;
    this.pinnedBarX = null;
    this.pinnedZone = '';
    this.wallDir = idx % 2 ? 1 : -1;
    this.swState = 'move';
    this.swTargetY = 260;
    this.swUntil = 0;
    this.swNextAt = 0;
    this.swHopPhase = idx * 1.3;
    this.swHopStartY = 0;
    this.swHopStartAt = 0;
    this.swHopDur = 0;
    this.swFaceY = idx % 2 ? -1 : 1;
    this.tbHopStartX = 0;
    this.tbHopStartAt = 0;
    this.tbHopDur = 0;
    this.tbRollUntil = 0;
    this.tbMoveCount = 0;
    this.tbUfoScanUntil = 0;
    this.stackHost = null;
    this.stackRider = null;
    this.paradeUntil = 0;
    this.paradePhase = idx * 0.9;
    this.paradeMode = '';
    this.patCount = 0;
    this.lastPatAt = 0;
    this.hoverEnterAt = 0;
    this.hoverLastX = 0;
    this.hoverLastY = 0;
    this.dodgeCd = 0;
    this.wantDock = false;
    this.wantWin = false;
    this.freeWallUntil = 0;
    this.refoldStart = 0;
    this.refoldDur = 0;
    this.refoldFrom = '';
    this.refoldTo = '';
    this.refoldInHand = false;
    this.ballForceMorph = false;
    this.huntTargetSlot = '';
    this.huntUntil = 0;
    this.huntCd = now + rand(4.0, 7.5);
    this.huntClosest = 9999;
    this.alertFlashUntil = 0;
    this.evadeUntil = 0;
    this.eatenRespawnSafe = false;
    this.lastRingSlot = '';
    this.swallowDiveUntil = 0;
    this.batHang = false;
    this.sonicUntil = 0;
    this.nextSonicAt = now + rand(6, 12);
    this.koiLeapBoost = 0;
    this.foxSitUntil = 0;
    this.foxPounceUntil = 0;
    this.foxTailFanUntil = 0;
    this.foxStalkSlot = '';
    this.foxStalkUntil = 0;
    this.phoenixHaloUntil = 0;
    this.ufoBeamTarget = '';
    this.ufoBeamUntil = 0;
    this.ufoBeamCd = now + rand(4.5, 8.5);
    this.beamHeldBy = '';
    this.beamHeldUntil = 0;
    // v1.1.1：撞边速度弹性形变 + 超高速变身 + 顶栏满帧动静状态机 + 新生态互动状态
    this.impactSquashAt = 0;
    this.impactSquashAmp = 0;
    this.impactSquashDur = 0;
    this.impactMorphCd = 0;
    this.tbState = 'rest';
    this.tbTargetX = 0;
    this.tbUntil = 0;
    this.tbNextAt = 0;
    this.tbGreetCd = 0;
    this.tbHopPhase = idx * 1.1;
    this.tbFace = idx % 2 ? -1 : 1;
    this.nextFleetLinkAt = 0;
    this.vFormUntil = 0;
    this.vFormFxCd = 0;
    this.craneBlessFieldCd = now + rand(6, 12);
    this.antiGravUntil = 0;
    this.trail = [];
    this.trailDrawAt = 0;
    this.drag = null;
    this.pokes = 0; this.lastPoke = 0;
    // 免点击鼠标互动与平滑速度估计
    this.lastCursor = null;
    this.curX = 0; this.curY = 0; this.curVx = 0; this.curVy = 0; this.curT = 0;
    this.cursorEngageAt = 0;
    this.orbitRad = 0;
    this.orbitLastAng = null;
    this.orbitResetAt = 0;
    this.windCd = 0;
    this.enterCd = 0;
    this.lastKey = ''; this.lastPos = '';
  }

  pickModel() {
    const m = String(opt('model', 'mixed'));
    return MODELS.includes(m) ? m : MODELS[this.idx % MODELS.length];
  }

  pickForm() {
    const f = formPref();
    const pool = f === 'party' ? PARTY_FORMS
      : (f === 'sky_mix' ? SKY_FORMS : (f === 'land_mix' ? LAND_FORMS : (f === 'stunt_mix' ? STUNT_FORMS : null)));
    if (pool) {
      const used = new Set(planes.filter(o => o !== this).map(o => o.form));
      const free = pool.filter(k => !used.has(k));
      if (free.length) return free[this.idx % free.length];
      return pool[this.idx % pool.length];
    }
    return FORMS.includes(f) ? f : 'plane';
  }

  currentRenderSize() {
    if (this.perch?.kind === 'topbar') return clamp(Math.round(this.size * 0.58), 40, 56);
    if (this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock') return clamp(Math.round(this.size * 0.84), 56, 112);
    return this.size;
  }

  pinToTopBar(anchorX = null) {
    this.detachFromStack();
    this.pinnedZone = 'topbar';
    this.pinnedTopBar = true;
    this.wantDock = false;
    this.wantWin = false;
    if (Number.isFinite(anchorX)) {
      this.pinnedBarX = anchorX;
      savePinnedBarSpots();
    }
    this.drag = null;
    clearAimLayer(this.slot);
    this.onFire = false;
    this.fireUntil = 0;
    this.overloadAt = 0;
    this.carpetMode = false;
    this.bombTarget = null;
    this.shurikenCloneUntil = 0;
    this.mode = 'perch';
    const spot = pickTopBarAnchor(this.idx, this.pinnedBarX);
    const effSz = clamp(Math.round(this.size * 0.58), 40, 56);
    const barBot = (space?.bar && !space.bar.low) ? (space.bar.y + space.bar.h) : 28;
    const safeMinY = Math.round(effSz * 0.44);
    const initY = this.form === 'bat'
      ? (barBot + Math.round(effSz * 0.24))
      : Math.max(spot.y, safeMinY + (this.form === 'frog' ? 7 : 3));
    this.perch = { kind: 'topbar', l: spot.l, r: spot.r, y: initY, onBar: spot.onBar };
    this.x = spot.x;
    this.y = initY;
    this.vx = 0; this.vy = 0;
    this.batHang = this.form === 'bat';
    this.tbState = 'move';
    const span = Math.max(0, spot.r - spot.l);
    const stepD = Math.min(Math.max(48, span * 0.42), Math.max(48, span * 0.65));
    const dir = (spot.x - spot.l > spot.r - spot.x) ? -1 : 1;
    this.tbTargetX = span >= 30 ? clamp(spot.x + dir * stepD, spot.l, spot.r) : spot.x;
    this.tbUntil = now + rand(1.6, 2.8) / clamp(livelyMul(), 0.75, 1.35);
    this.tbNextAt = 0;
    this.tbHopDur = 0;
    this.tbFace = this.tbTargetX >= this.x ? 1 : -1;
    this.lastKey = '';
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
    this.draw(true);
  }

  clearPin() {
    this.pinnedZone = '';
    this.pinnedTopBar = false;
    this.pinnedBarX = null;
    this.wantDock = false;
    this.wantWin = false;
    this.freeWallUntil = 0;
  }

  unpinTopBar() {
    this.clearPin();
    savePinnedBarSpots();
    if (this.perch?.kind === 'topbar' || this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock') {
      const fromWall = this.perch.kind === 'wall' || this.perch.kind === 'side_dock';
      const wd = this.wallDir || -1;
      this.perch = null;
      this.batHang = false;
      this.takeoff(fromWall ? (-wd * rand(220, 340)) : ((Math.random() < 0.5 ? 1 : -1) * rand(210, 320)), fromWall ? -rand(110, 220) : rand(90, 170));
    }
    this.lastKey = '';
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
    this.draw(true);
  }

  // 调度宠物前往五大固定区或自由模式（完整支持底部 Dock、左右侧栏 Dock、顶栏、底部、窗顶、屏边）
  sendToZone(zone, opts = {}) {
    if (!space) return;
    if (this.mode === 'respawn') this.finishRespawn();
    if (this.mode === 'flat') this.unfoldFromFlatPaper();
    if (this.mode === 'ball') this.unfoldFromBall();
    if (!opts.keepStack) this.detachFromStack();
    this.drag = null;
    clearAimLayer(this.slot);
    this.paradeUntil = 0;
    this.wantDock = false;
    this.wantWin = false;
    this.freeWallUntil = 0;
    const half = this.size * 0.36;
    const floor = floorY(space);

    if (opts.pinSingle) {
      this.pinnedZone = zone === 'free' ? '' : zone;
      this.pinnedTopBar = zone === 'topbar';
      if (zone !== 'topbar') this.pinnedBarX = null;
      savePinnedBarSpots();
    } else if (zone === 'free') {
      this.clearPin();
      savePinnedBarSpots();
    } else if (roamMode() === zone) {
      this.pinnedZone = '';
      this.pinnedTopBar = zone === 'topbar';
    }

    if (zone === 'topbar') {
      const targetX = Number.isFinite(opts.x) ? opts.x : null;
      this.pinToTopBar(targetX);
      if (!opts.pinSingle && roamMode() === 'topbar') {
        this.pinnedZone = '';
      }
      return;
    }

    this.pinnedTopBar = false;
    this.batHang = false;

    if (zone === 'dock') {
      const d = space.dock;
      if (d && d.pos !== 0) {
        // 左右侧栏 Dock：自动贴靠侧栏内沿垂直灵动巡游！
        const dir = d.pos === 1 ? -1 : 1;
        const m = computeSideWallMetrics(dir, this.size, true);
        const spanY = Math.max(24, m.maxY - m.minY);
        const defY = Number.isFinite(opts.y)
          ? clamp(opts.y, m.minY, m.maxY)
          : clamp(m.minY + ((this.idx + 0.5) / Math.max(1, planes.length)) * spanY, m.minY, m.maxY);
        this.wallDir = m.dir;
        this.mode = 'perch';
        this.perch = { kind: 'side_dock', dir: m.dir, x: m.baseX, minY: m.minY, maxY: m.maxY };
        this.x = m.baseX;
        this.y = defY;
        this.vx = 0; this.vy = 0;
        this.swState = 'move';
        this.swTargetY = clamp(defY + (defY > (m.minY + m.maxY) * 0.5 ? -1 : 1) * Math.min(130, spanY * 0.45), m.minY, m.maxY);
        this.swUntil = now + rand(1.8, 3.0) / clamp(livelyMul(), 0.75, 1.35);
        this.swNextAt = 0;
        this.swHopDur = 0;
        this.swFaceY = this.swTargetY >= this.y ? 1 : -1;
        this.ang = this.swFaceY >= 0 ? (Math.PI * 0.5) : (-Math.PI * 0.5);
        if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
        this.lastKey = '';
        this.draw(true);
        return;
      }
      const surf = getBottomDockSurface(this.size);
      if (surf) {
        const span = Math.max(24, surf.r - surf.l);
        const tx = Number.isFinite(opts.x)
          ? clamp(opts.x, surf.l, surf.r)
          : clamp(surf.l + ((this.idx + 0.5) / Math.max(1, planes.length)) * span, surf.l, surf.r);
        const footY = surf.deckY - surfaceFootOffset(this.form, this.size);
        if (CONTINUOUS_FORMS.has(this.form) && this.form !== 'boat' && this.form !== 'koi') {
          this.mode = 'glide';
          this.perch = null;
          this.x = tx;
          this.y = Math.max(barTop(space) + this.size * 0.4, surf.deckY - 40);
          const dir = (this.vx >= 0 ? 1 : -1);
          this.vx = dir * (this.form === 'ufo' ? 165 : (this.form === 'dragon' ? 235 : 195));
          this.vy = 0;
          this.ang = dir > 0 ? 0 : Math.PI;
          if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
          this.lastKey = '';
          this.draw(true);
        } else {
          this.landOn({ kind: 'dock', x: tx, y: footY, l: surf.l, r: surf.r }, tx, { noAutoMorph: true });
          if (this.mode === 'perch') this.perchUntil = now + rand(1.0, 2.2) / livelyMul();
          if (this.form === 'boat' || this.form === 'koi') spawnBurst('water_wave', this.x, surf.deckY, { dir: this.boatDir });
        }
        return;
      }
      // Dock 当前自动隐藏：先在底部边缘待命，Dock 一升起自动跃上
      this.wantDock = true;
      const fx = Number.isFinite(opts.x) ? clamp(opts.x, half, space.w - half) : clamp(space.w * (0.25 + ((this.idx % 5) * 0.12)), half, space.w - half);
      this.landOn({ kind: 'floor', x: fx, y: floor - surfaceFootOffset(this.form, this.size), l: half, r: space.w - half }, fx, { noAutoMorph: true });
      return;
    }

    if (zone === 'wall') {
      const dir = opts.dir ? (opts.dir < 0 ? -1 : 1) : (Number.isFinite(opts.x) ? (opts.x < space.w * 0.5 ? -1 : 1) : (this.idx % 2 === 0 ? -1 : 1));
      const m = computeSideWallMetrics(dir, this.size, false);
      const spanY = Math.max(36, m.maxY - m.minY);
      const ty = Number.isFinite(opts.y)
        ? clamp(opts.y, m.minY, m.maxY)
        : clamp(m.minY + ((this.idx + 0.5) / Math.max(1, planes.length)) * spanY, m.minY, m.maxY);
      this.wallDir = m.dir;
      this.mode = 'perch';
      this.perch = { kind: 'wall', dir: m.dir, x: m.baseX, minY: m.minY, maxY: m.maxY };
      this.x = m.baseX;
      this.y = ty;
      this.vx = 0; this.vy = 0;
      this.swState = 'move';
      this.swTargetY = clamp(ty + (ty > (m.minY + m.maxY) * 0.5 ? -1 : 1) * Math.min(180, spanY * 0.42), m.minY, m.maxY);
      this.swUntil = now + rand(1.8, 3.2) / clamp(livelyMul(), 0.75, 1.35);
      this.swNextAt = 0;
      this.swHopDur = 0;
      this.swFaceY = this.swTargetY >= this.y ? 1 : -1;
      this.ang = this.swFaceY >= 0 ? (Math.PI * 0.5) : (-Math.PI * 0.5);
      if (opts.freeWallDur) this.freeWallUntil = now + opts.freeWallDur;
      if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
      this.lastKey = '';
      this.draw(true);
      return;
    }

    if (zone === 'win') {
      const spots = listExposedWinSpots(this.size);
      let chosen = null;
      if (opts.win && opts.wb) {
        chosen = { id: opts.win.id, l: opts.wb.l, r: opts.wb.r, winY: opts.win.y, y: opts.win.y - surfaceFootOffset(this.form, this.size) };
      } else if (spots.length) {
        const sp = spots[this.idx % spots.length];
        chosen = { id: sp.id, l: sp.l, r: sp.r, winY: sp.w.y, y: sp.w.y - surfaceFootOffset(this.form, this.size) };
      }
      if (chosen) {
        const span = Math.max(20, chosen.r - chosen.l);
        const tx = Number.isFinite(opts.x)
          ? clamp(opts.x, chosen.l, chosen.r)
          : clamp(chosen.l + ((this.idx % 4 + 0.5) / 4) * span, chosen.l, chosen.r);
        if (CONTINUOUS_FORMS.has(this.form) && this.form !== 'boat' && this.form !== 'koi') {
          this.mode = 'glide';
          this.perch = { kind: 'win', id: chosen.id, l: chosen.l, r: chosen.r, y: chosen.y };
          this.x = tx;
          this.y = Math.max(barTop(space) + this.size * 0.4, chosen.winY - 42);
          const dir = (this.vx >= 0 ? 1 : -1);
          this.vx = dir * (this.form === 'ufo' ? 165 : (this.form === 'dragon' ? 235 : 195));
          this.vy = 0;
          this.ang = dir > 0 ? 0 : Math.PI;
          if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
          this.lastKey = '';
          this.draw(true);
        } else {
          this.landOn({ kind: 'win', id: chosen.id, x: tx, y: chosen.y, l: chosen.l, r: chosen.r }, tx, { noAutoMorph: true });
          if (this.mode === 'perch') this.perchUntil = now + rand(1.1, 2.3) / livelyMul();
        }
        return;
      }
      // 桌面暂时无暴露前景窗：平滑先在底部待命，有新窗自动飞上窗顶
      this.wantWin = true;
      const fx = Number.isFinite(opts.x) ? clamp(opts.x, half, space.w - half) : clamp(space.w * (0.18 + ((this.idx % 6) * 0.13)), half, space.w - half);
      this.landOn({ kind: 'floor', x: fx, y: floor - surfaceFootOffset(this.form, this.size), l: half, r: space.w - half }, fx, { noAutoMorph: true });
      return;
    }

    if (zone === 'bottom') {
      const fx = Number.isFinite(opts.x) ? clamp(opts.x, half, space.w - half) : clamp(space.w * (0.14 + ((this.idx % 7) * 0.12)), half, space.w - half);
      if (CONTINUOUS_FORMS.has(this.form) && this.form !== 'boat' && this.form !== 'koi') {
        this.mode = 'glide';
        this.perch = null;
        this.x = fx;
        this.y = Math.max(barTop(space) + this.size * 0.4, floor - 74);
        const dir = (this.vx >= 0 ? 1 : -1);
        this.vx = dir * (this.form === 'ufo' ? 175 : (this.form === 'dragon' ? 255 : 210));
        this.vy = 0;
        this.ang = dir > 0 ? 0 : Math.PI;
        if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
        this.lastKey = '';
        this.draw(true);
      } else {
        this.landOn({ kind: 'floor', x: fx, y: floor - floorFootOffset(this.form, this.size), l: half, r: space.w - half }, fx, { noAutoMorph: true });
        if (this.mode === 'perch') this.perchUntil = now + rand(1.0, 2.2) / livelyMul();
      }
      return;
    }

    // zone === 'free'
    const fx = Number.isFinite(opts.x) ? clamp(opts.x, half, space.w - half) : this.x;
    const fy = Number.isFinite(opts.y) ? clamp(opts.y, barTop(space) + half, floor - half) : this.y;
    this.x = fx; this.y = fy;
    this.takeoff(Number.isFinite(opts.vx) ? opts.vx : (Math.random() < 0.5 ? 1 : -1) * rand(210, 320), Number.isFinite(opts.vy) ? opts.vy : -rand(90, 200));
  }

  // ---------- 折纸叠叠乐（Origami Totem Stack，最多 5 层，支持底座带着整塔巡航与整塔搬家） ----------
  stackRoot() {
    let cur = this, guard = 0;
    while (cur.stackHost && guard++ < 8) cur = cur.stackHost;
    return cur;
  }

  stackTower() {
    const out = [];
    let cur = this, guard = 0;
    while (cur && guard++ < 8) {
      out.push(cur);
      cur = cur.stackRider;
    }
    return out;
  }

  stackDepth() {
    let d = 0, cur = this.stackHost, guard = 0;
    while (cur && guard++ < 8) { d++; cur = cur.stackHost; }
    return d;
  }

  detachFromStack() {
    if (this.stackHost) {
      if (this.stackHost.stackRider === this) this.stackHost.stackRider = null;
      this.stackHost = null;
      this.lastKey = '';
    }
  }

  scatterStack(baseVx = 0) {
    const above = this.stackTower().slice(1);
    if (!above.length) return false;
    this.stackRider = null;
    const inBar = this.perch?.kind === 'topbar';
    const inWall = this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock';
    for (let i = 0; i < above.length; i++) {
      const r = above[i];
      r.stackHost = null;
      r.stackRider = null;
      const side = i % 2 === 0 ? 1 : -1;
      if (inBar) {
        r.pinToTopBar(clamp(this.x + side * (56 + i * 38), 40, space.w - 40));
      } else if (inWall) {
        r.sendToZone(this.perch.kind === 'side_dock' ? 'dock' : 'wall', { dir: this.wallDir, y: this.y + side * (64 + i * 42) });
      } else {
        r.takeoff(baseVx * 0.45 + side * rand(210, 360), -rand(260, 440));
      }
      spawnBurst('stars', r.x, r.y);
    }
    spawnBurst('lotus', this.x, this.y - this.size * 0.4);
    refreshMenu();
    return true;
  }

  attachToStack(host, silent = false) {
    if (!host || host === this || host.mode === 'respawn' || host.mode === 'aim') return false;
    const root = host.stackRoot();
    if (root === this || this.stackTower().includes(root)) return false;
    let top = root, len = 1;
    while (top.stackRider && len < 8) { top = top.stackRider; len++; }
    if (len >= 5) return false;
    this.detachFromStack();
    if (this.stackRider) this.scatterStack(0);
    this.drag = null;
    clearAimLayer(this.slot);
    this.mode = 'stack';
    this.stackHost = top;
    top.stackRider = this;
    this.perch = top.perch ? { ...top.perch } : null;
    this.wallDir = root.wallDir || this.wallDir;
    this.vx = 0; this.vy = 0;
    this.impactSquashAt = now;
    this.impactSquashAmp = 0.22;
    this.impactSquashDur = 0.28;
    top.impactSquashAt = now;
    top.impactSquashAmp = 0.18;
    top.impactSquashDur = 0.24;
    if (len + 1 >= 3) this.crownUntil = Math.max(this.crownUntil, now + 14.0);
    this.syncStackPos();
    if (!silent) spawnBurst('stars', this.x, this.y);
    this.lastKey = '';
    this.draw(true);
    refreshMenu();
    return true;
  }

  syncStackPos() {
    if (!this.stackHost || !space) return;
    const host = this.stackHost;
    const root = this.stackRoot();
    const depth = this.stackDepth();
    const onBar = root.perch?.kind === 'topbar';
    const onWall = root.perch?.kind === 'wall' || root.perch?.kind === 'side_dock';
    const sway = Math.sin(now * 5.2 - depth * 0.75) * (onBar ? 1.8 : 2.6) * depth;
    const step = onBar ? clamp(Math.round(host.size * 0.32), 18, 28) : Math.round(host.size * 0.48);
    if (onWall) {
      const wd = root.wallDir || -1;
      this.wallDir = wd;
      this.x = clamp(host.x - wd * step, 20, space.w - 20);
      this.y = clamp(host.y + sway, barTop(space) + 20, floorY(space) - 20);
    } else {
      this.x = clamp(host.x + sway, 20, space.w - 20);
      this.y = clamp(host.y - step, onBar ? 12 : (barTop(space) + 18), floorY(space) - 18);
    }
    this.perch = root.perch ? { ...root.perch } : null;
    this.tbFace = host.tbFace ?? (host.vx >= 0 ? 1 : -1);
    this.frogFace = this.tbFace;
    this.crabDir = this.tbFace;
    this.boatDir = this.tbFace;
    this.ang = this.tbFace >= 0 ? 0 : Math.PI;
  }

  // 连点撸宠反馈（1 下轻捏软弹，3 连点撒爱心并触发专属卖萌动作！）
  patPet() {
    if (now - this.lastPatAt < 1.45) this.patCount++;
    else this.patCount = 1;
    this.lastPatAt = now;
    this.impactSquashAt = now;
    this.impactSquashAmp = this.patCount >= 3 ? 0.28 : 0.16;
    this.impactSquashDur = 0.26;
    this.lastKey = '';
    if (this.perch?.kind === 'topbar') {
      this.tbState = 'emote';
      this.tbUntil = now + 1.6;
      this.tbNextAt = 0;
    } else if (this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock') {
      this.swState = 'emote';
      this.swUntil = now + 1.6;
      this.swNextAt = 0;
    }
    if (this.patCount >= 3) {
      this.patCount = 0;
      spawnBurst('hearts', this.x, this.y - this.size * 0.22);
      if (this.form === 'fox') this.foxTailFanUntil = now + 2.8;
      else if (this.form === 'crab') { this.crabDanceUntil = now + 2.4; this.crabSnapUntil = now + 2.4; }
      else if (this.form === 'crane') this.craneBlessUntil = now + 3.2;
      else if (this.form === 'phoenix') this.phoenixHaloUntil = now + 3.2;
      else if (this.form === 'bat') this.sonicUntil = now + 1.6;
      else if (this.form === 'boat') { this.boatRockAmp = 12; this.boatRockPhase = 0; }
      else if (this.form === 'dragon') this.dragonPearlShowUntil = now + 2.6;
      else if (this.form === 'ufo') this.tbUfoScanUntil = now + 2.2;
      else if (this.form === 'plane') this.tbRollUntil = now + 0.85;
      else spawnBurst('stars', this.x, this.y);
    } else {
      spawnBurst('stars', this.x, this.y - this.size * 0.18);
    }
    this.draw(true);
  }

  // 鼠标静止停留在停靠宠物身上时自动礼让一小步（防挡顶栏字或窗口按钮）
  tryDodgeCursor(curX, curY) {
    if (!isDodgeOn() || now < this.dodgeCd || this.mode === 'aim' || this.stackHost) return false;
    const pk = this.perch?.kind;
    if (pk === 'topbar') {
      const span = (this.perch.r ?? 0) - (this.perch.l ?? 0);
      if (span < 72) return false;
      const away = this.x >= curX ? 1 : -1;
      let tx = clamp(this.x + away * rand(86, 132), this.perch.l, this.perch.r);
      if (Math.abs(tx - curX) < 56) tx = clamp(this.x - away * rand(86, 132), this.perch.l, this.perch.r);
      this.tbState = 'move';
      this.tbTargetX = tx;
      this.tbFace = tx >= this.x ? 1 : -1;
      this.tbUntil = now + 1.4;
      this.tbNextAt = 0;
      this.dodgeCd = now + 1.6;
      this.hoverEnterAt = 0;
      return true;
    }
    if (pk === 'wall' || pk === 'side_dock') {
      const spanY = (this.perch.maxY ?? 0) - (this.perch.minY ?? 0);
      if (spanY < 96) return false;
      const awayY = this.y >= curY ? 1 : -1;
      let ty = clamp(this.y + awayY * rand(96, 150), this.perch.minY, this.perch.maxY);
      if (Math.abs(ty - curY) < 62) ty = clamp(this.y - awayY * rand(96, 150), this.perch.minY, this.perch.maxY);
      this.swState = 'move';
      this.swTargetY = ty;
      this.swFaceY = ty >= this.y ? 1 : -1;
      this.swUntil = now + 1.5;
      this.swNextAt = 0;
      this.dodgeCd = now + 1.6;
      this.hoverEnterAt = 0;
      return true;
    }
    if (pk === 'dock' || pk === 'win') {
      const span = (this.perch.r ?? 0) - (this.perch.l ?? 0);
      if (span < 80) return false;
      const away = this.x >= curX ? 1 : -1;
      this.dodgeCd = now + 1.8;
      this.hoverEnterAt = 0;
      if (this.mode === 'sail') {
        this.boatDir = away;
        this.boatWaveVel = away * 240;
        this.boatFishUntil = 0;
      } else if (this.mode === 'walk') {
        this.crabDir = away;
        this.foxSitUntil = 0;
        this.crabBurstVel = away * 220;
      } else if (this.form === 'frog') {
        this.frogFace = away;
        this.frogLeapNow(away * 150, -310);
      } else {
        this.takeoff(away * 220, -140);
      }
      return true;
    }
    return false;
  }

  // 三段式折纸重折动画（摇晃纸团随机换模 / 锦鲤跃龙门进化共用！）
  refoldFromShakeBall(opts = {}) {
    const prevForm = this.form;
    const used = new Set(planes.filter(o => o !== this).map(o => o.form));
    const others = FORMS.filter(f => f !== prevForm);
    const fresh = others.filter(f => !used.has(f));
    const targetForm = (opts.forceForm && FORMS.includes(opts.forceForm))
      ? opts.forceForm
      : (fresh.length ? any(fresh) : any(others));
    this.ballForceMorph = false;
    this.refoldFrom = prevForm;
    this.refoldTo = targetForm;
    this.refoldStart = now;
    this.refoldDur = opts.dur || 0.56;
    this.refoldInHand = !!opts.inHand;
    this.refoldCrown = !!opts.crown || Math.random() < 0.16;
    if (opts.inHand && this.drag) {
      // 留在手里直接播放三段折纸展开为新模型，播完后无缝保持白手套拎持！
      this.drag.crumpledInHand = false;
      this.drag.shakeMorph = false;
      this.drag.shakePts = [];
      this.drag.revTimes = [];
      this.drag.segX = opts.holdX ?? this.x;
      this.drag.segY = opts.holdY ?? this.y;
      this.drag.lastDirX = 0;
      this.drag.lastDirY = 0;
      this.drag.kind = 'glove_carry';
      this.drag.slingshot = false;
      this.form = targetForm;
      this.morphedAt = now;
      this.manualHoldUntil = now + rand(48, 65);
      this.nextAutoMorphAt = now + rand(38, 56);
      this.morphFoldStart = now;
      this.morphFoldDur = 0.54;
      this.morphAutoFold = true;
      if (this.refoldCrown) this.crownUntil = Math.max(this.crownUntil, now + 12.0);
      if (targetForm === 'dragon') this.updateDragonSpine(0.016);
      spawnBurst('stars', this.x, this.y, { stamp: isComic() ? FORM_SHORT[targetForm]() : '' });
      if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
      this.lastKey = '';
      this.draw(true);
      return targetForm;
    }
    clearAimLayer(this.slot);
    this.drag = null;
    this.mode = 'refold';
    this.perch = null;
    this.vx = clamp(this.vx * 0.25, -90, 90);
    this.vy = -40;
    this.trail.length = 0;
    this.lastKey = '';
    spawnBurst('stars', this.x, this.y);
    this.draw(true);
    return targetForm;
  }

  syncAppearance(syncForm = false) {
    this.model = this.pickModel();
    this.size = planeSize();
    if (syncForm) {
      const target = this.pickForm();
      if (this.form !== target) this.morphTo(target, { silent: true });
    }
    this.lastKey = '';
  }

  // 销毁后进入呼吸留白期：图层先完全隐藏数秒再优雅折出新一只！
  destroyAndRespawn(fxKind, stamp = '', delayMin = 2.6, delayMax = 3.8) {
    spawnBurst(fxKind, this.x, this.y, { stamp: isComic() ? stamp : '' });
    this.mode = 'respawn';
    this.respawnAt = now + rand(delayMin, delayMax);
    this.onFire = false;
    this.perch = null;
    this.stuckWinId = null;
    this.bombTarget = null;
    this.carpetMode = false;
    this.crownUntil = 0;
    this.propGoal = null;
    this.ringSnagUntil = 0;
    this.ringSnagSlot = '';
    this.tapHoldUntil = 0;
    this.pendingTapAct = '';
    this.pendingTapAt = 0;
    this.frogFlipUntil = 0;
    this.craneBlessUntil = 0;
    this.crabDanceUntil = 0;
    this.shurikenCloneUntil = 0;
    this.dragonPearlShowUntil = 0;
    this.boatFishUntil = 0;
    this.huntTargetSlot = '';
    this.huntUntil = 0;
    this.ufoBeamTarget = '';
    this.ufoBeamUntil = 0;
    this.beamHeldBy = '';
    this.beamHeldUntil = 0;
    this.batHang = false;
    this.trail.length = 0;
    this.dragonTrail.length = 0;
    this.dragonSpine.length = 0;
    this.lastKey = '';
    this.lastPos = '';
    setLayer(this.slot, null);
  }

  finishRespawn() {
    if (!space) return;
    const top = barTop(space), floor = floorY(space);
    this.mode = 'glide';
    this.respawnAt = 0;
    this.onFire = false;
    this.trail.length = 0;
    this.dragonTrail.length = 0;
    this.dragonSpine.length = 0;
    const fromSide = Math.random() < 0.45 && this.form !== 'rocket';
    if (this.form === 'rocket') {
      this.x = clamp(rand(space.w * 0.20, space.w * 0.80), 100, space.w - 100);
      this.y = floor - 96;
      this.vx = rand(-200, 200);
      this.vy = -rand(460, 620);
      this.rocketEnd = now + rand(3.8, 4.8);
    } else if (fromSide) {
      const left = Math.random() < 0.5;
      this.x = left ? 44 : space.w - 44;
      this.y = clamp(rand(top + 90, floor - 220), top + 80, floor - 140);
      this.vx = (left ? 1 : -1) * rand(280, 420);
      this.vy = -rand(40, 120);
    } else {
      this.x = clamp(rand(space.w * 0.18, space.w * 0.82), 100, space.w - 100);
      this.y = top + 46;
      this.vx = (Math.random() < 0.5 ? 1 : -1) * rand(260, 380);
      this.vy = rand(30, 90);
    }
    this.ang = Math.atan2(this.vy, this.vx);
    if (this.eatenRespawnSafe && space) {
      this.eatenRespawnSafe = false;
      const dr = planes.find(o => o.form === 'dragon' && o.mode !== 'respawn');
      if (dr) this.x = dr.x < space.w * 0.5 ? clamp(space.w * 0.82, 90, space.w - 90) : clamp(space.w * 0.18, 90, space.w - 90);
      this.morphFoldStart = now;
      this.morphFoldDur = 0.46;
      this.morphAutoFold = true;
    }
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    const ez = effectiveZone(this);
    if (ez !== 'free') {
      this.sendToZone(ez, { x: this.x, y: this.y, dir: this.wallDir });
      spawnBurst('stars', this.x, this.y);
      return;
    }
    spawnBurst('stars', this.x, this.y);
    this.draw(true);
  }

  // 判断当前是否适合执行混编自然自动变身（避开鼠标互动、特技、垂钓、手动选形锁定期与多宠扎堆）
  canAutoMorph(minStay = 22) {
    if (!isAutoMorph()) return false;
    if (now < this.manualHoldUntil) return false;
    if (now - this.morphedAt < minStay) return false;
    if (planes.length >= 2 && now - lastGlobalAutoMorphAt < 8.0) return false;
    if (this.mode === 'aim' || this.mode === 'respawn' || this.mode === 'flat' || this.mode === 'loop' || this.mode === 'stuck') return false;
    if (this.perch?.kind === 'capy' || this.perch?.kind === 'capy_nose') return false;
    if (this.curT > 0 && now - this.curT < 3.2) return false;
    if (this.onFire || this.carpetMode || this.airdropTarget || this.bombTarget || this.returnActive) return false;
    if (now < this.boatFishUntil || now < this.crabDanceUntil || now < this.craneBlessUntil || now < this.shurikenCloneUntil || now < this.dragonStuntUntil) return false;
    return true;
  }

  // 智能挑选同生境自然形态（防 A->B->A 往返跳、优先补足场上缺席形态，自带同层 0.38s 折纸收折过渡）
  autoMorphTo(candidates, morphOpts = {}) {
    const valid = candidates.filter(f => f !== this.form && FORMS.includes(f));
    if (!valid.length) return false;
    const used = new Set(planes.filter(o => o !== this).map(o => o.form));
    const fresh = valid.filter(f => f !== this.prevAutoForm && !used.has(f));
    const noBack = valid.filter(f => f !== this.prevAutoForm);
    const pick = fresh.length ? any(fresh) : (noBack.length ? any(noBack) : any(valid));
    const oldForm = this.form;
    this.prevAutoForm = oldForm;
    lastGlobalAutoMorphAt = now;
    this.morphTo(pick, { autoFold: true, silent: true, ...morphOpts });
    return true;
  }

  morphTo(newForm, opts = {}) {
    if (!FORMS.includes(newForm)) return;
    clearAimLayer(this.slot);
    const prevForm = this.form;
    this.form = newForm;
    this.tempMorphUntil = opts.tempUntil || 0;
    this.revertForm = opts.revertForm || '';
    this.morphedAt = now;
    if (opts.manual) this.manualHoldUntil = now + rand(48, 65);
    this.nextAutoMorphAt = now + rand(38, 56);
    const wantFold = prevForm && prevForm !== newForm && !opts.keepHold && (opts.autoFold || !opts.silent);
    if (wantFold) {
      this.morphFoldStart = now;
      this.morphFoldDur = opts.autoFold ? 0.38 : 0.26;
      this.morphAutoFold = !!opts.autoFold;
    } else {
      this.morphFoldStart = 0;
      this.morphFoldDur = 0;
      this.morphAutoFold = false;
    }
    this.perch = null;
    this.stuckWinId = null;
    this.bombTarget = null;
    this.carpetMode = false;
    this.returnActive = false;
    this.onFire = false;
    this.overloadAt = 0;
    this.flatUntil = 0;
    this.flatByCapy = '';
    this.frogChainJumps = 0;
    this.boatHasOrange = false;
    this.boatWaveVel = 0;
    this.boatRockAmp = 0;
    this.boatHover = null;
    this.crabBurstVel = 0;
    this.crabHover = null;
    this.dragonStuntUntil = 0;
    this.propGoal = null;
    this.ringSnagUntil = 0;
    this.ringSnagSlot = '';
    this.tapHoldUntil = 0;
    this.pendingTapAct = '';
    this.pendingTapAt = 0;
    this.crabHoverPauseUntil = 0;
    this.frogFlipUntil = 0;
    this.craneBlessUntil = 0;
    this.crabDanceUntil = 0;
    this.shurikenCloneUntil = 0;
    this.dragonPearlShowUntil = 0;
    this.boatFishUntil = 0;
    this.nextBoatFishAt = now + rand(18, 30);
    this.huntTargetSlot = '';
    this.huntUntil = 0;
    this.swallowDiveUntil = 0;
    this.batHang = false;
    this.sonicUntil = 0;
    this.foxSitUntil = 0;
    this.foxPounceUntil = 0;
    this.foxTailFanUntil = 0;
    this.foxStalkSlot = '';
    this.foxStalkUntil = 0;
    this.phoenixHaloUntil = 0;
    this.ufoBeamTarget = '';
    this.ufoBeamUntil = 0;
    this.beamHeldBy = '';
    this.beamHeldUntil = 0;
    this.bfFollow = null;
    this.bfTarget = null;
    this.trail.length = 0;
    this.dragonTrail.length = 0;
    this.dragonSpine.length = 0;
    this.lastKey = '';

    // 若用户正在左键按住拖拽中滚轮切换形态，立刻清掉旧拉弓并平滑接管为新形态的按住交互态
    if (opts.keepHold && space) {
      this.x = opts.holdX ?? this.x;
      this.y = opts.holdY ?? this.y;
      if (newForm === 'dragon') this.updateDragonSpine(0.016);
      beginFormHold(this, this.x, this.y, this.mode);
      if (!opts.silent) spawnBurst('stars', this.x, this.y);
      if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
      this.draw(true);
      return;
    }
    this.drag = null;

    const dir = (this.vx >= 0 ? 1 : -1);
    if (newForm === 'plane') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(280, 380);
      this.vy = opts.vy ?? -120;
    } else if (newForm === 'dragon') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(250, 340);
      this.vy = opts.vy ?? -60;
      this.dragonTrail = [{ x: this.x, y: this.y }];
      this.dragonPearlAt = now + rand(5, 9);
    } else if (newForm === 'butterfly') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(130, 185);
      this.vy = opts.vy ?? -65;
    } else if (newForm === 'crab') {
      this.crabDir = dir;
      if (opts.onSpot) {
        this.mode = 'walk';
        this.perch = opts.onSpot;
        this.y = opts.onSpot.y;
        this.vx = this.crabDir * 88;
        this.vy = 0;
      } else {
        this.mode = 'glide';
        this.vx = opts.vx ?? dir * 150;
        this.vy = opts.vy ?? -160;
      }
    } else if (newForm === 'crane') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(175, 235);
      this.vy = opts.vy ?? -75;
    } else if (newForm === 'frog') {
      this.mode = 'glide';
      this.frogFace = dir;
      this.vx = opts.vx ?? dir * rand(150, 240);
      this.vy = opts.vy ?? -290;
      this.frogJumpAt = now + rand(1.0, 1.8);
    } else if (newForm === 'shuriken') {
      this.mode = 'glide';
      this.ricochetsLeft = 4;
      this.shurikenSpin = 720;
      const sp = Math.max(760, Math.hypot(opts.vx ?? this.vx, opts.vy ?? this.vy));
      const a = Math.atan2(opts.vy ?? (this.vy || -120), opts.vx ?? (dir * 500));
      this.vx = Math.cos(a) * sp;
      this.vy = Math.sin(a) * sp;
    } else if (newForm === 'boat') {
      this.boatDir = dir;
      this.boatSpd = 84;
      if (opts.onSpot) {
        this.mode = 'sail';
        this.perch = opts.onSpot;
        this.y = opts.onSpot.y;
        this.vx = this.boatDir * this.boatSpd;
        this.vy = 0;
      } else {
        this.mode = 'glide';
        this.vx = opts.vx ?? dir * 130;
        this.vy = opts.vy ?? 40;
      }
    } else if (newForm === 'rocket') {
      this.mode = 'glide';
      this.rocketEnd = now + rand(3.8, 4.8);
      this.vx = opts.vx ?? dir * rand(260, 400);
      this.vy = opts.vy ?? -460;
    } else if (newForm === 'swallow') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(320, 430);
      this.vy = opts.vy ?? -90;
    } else if (newForm === 'bat') {
      this.mode = 'glide';
      this.batHang = false;
      this.vx = opts.vx ?? dir * rand(190, 270);
      this.vy = opts.vy ?? -85;
    } else if (newForm === 'koi') {
      this.boatDir = dir;
      this.boatSpd = 88;
      if (opts.onSpot) {
        this.mode = 'sail';
        this.perch = opts.onSpot;
        this.y = opts.onSpot.y;
        this.vx = this.boatDir * this.boatSpd;
        this.vy = 0;
      } else {
        this.mode = 'glide';
        this.vx = opts.vx ?? dir * 160;
        this.vy = opts.vy ?? -120;
      }
    } else if (newForm === 'fox') {
      this.crabDir = dir;
      if (opts.onSpot) {
        this.mode = 'walk';
        this.perch = opts.onSpot;
        this.y = opts.onSpot.y;
        this.vx = this.crabDir * 112;
        this.vy = 0;
      } else {
        this.mode = 'glide';
        this.vx = opts.vx ?? dir * 180;
        this.vy = opts.vy ?? -180;
      }
    } else if (newForm === 'phoenix') {
      this.mode = 'glide';
      this.phoenixHaloUntil = now + 2.4;
      this.vx = opts.vx ?? dir * rand(240, 320);
      this.vy = opts.vy ?? -110;
    } else if (newForm === 'ufo') {
      this.mode = 'glide';
      this.vx = opts.vx ?? dir * rand(170, 240);
      this.vy = opts.vy ?? rand(-50, 50);
    }
    this.ang = Math.atan2(this.vy || 0, this.vx || dir);
    const ez = effectiveZone(this);
    if (ez !== 'free' && space) {
      const savedFoldStart = this.morphFoldStart, savedFoldDur = this.morphFoldDur, savedAutoFold = this.morphAutoFold;
      if (ez === 'topbar') {
        this.pinToTopBar(this.pinnedBarX ?? this.x);
      } else {
        this.sendToZone(ez, { x: this.x, y: this.y, dir: this.wallDir, keepStack: !!this.stackRider });
      }
      this.morphFoldStart = savedFoldStart;
      this.morphFoldDur = savedFoldDur;
      this.morphAutoFold = savedAutoFold;
      if (newForm === 'dragon') this.updateDragonSpine(0.016);
      if (!opts.silent) spawnBurst(opts.fxKind || 'stars', this.x, this.y);
      if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
      this.draw(true);
      return;
    }
    if (newForm === 'dragon') this.updateDragonSpine(0.016);
    if (!opts.silent) spawnBurst(opts.fxKind || 'stars', this.x, this.y);
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
    this.draw(true);
  }

  // 被卡皮巴拉踩扁成贴地的薄薄一张折痕纸
  squashToFlatPaper(byCapyName = '', duration = 3.2) {
    clearAimLayer(this.slot);
    this.drag = null;
    this.mode = 'flat';
    this.flatUntil = now + duration;
    this.flatByCapy = byCapyName;
    this.vx = 0; this.vy = 0;
    this.boatWaveVel = 0; this.boatRockAmp = 0;
    this.crabBurstVel = 0;
    this.trail.length = 0;
    this.lastKey = '';
    spawnBurst('confetti', this.x, this.y + this.size * 0.14);
    this.draw(true);
  }

  unfoldFromFlatPaper() {
    this.flatUntil = 0;
    this.flatByCapy = '';
    this.squashCd = now + 6.5;
    this.lastKey = '';
    spawnBurst('stars', this.x, this.y);
    const ez = effectiveZone(this);
    if (ez !== 'free') {
      this.sendToZone(ez, { x: this.x, y: this.y, dir: this.wallDir });
      return;
    }
    if (this.form === 'frog') {
      this.takeoff(this.frogFace * rand(150, 260), -rand(460, 620));
    } else if (this.form === 'boat' && this.perch) {
      this.mode = 'sail';
      this.boatRockAmp = 10;
      this.draw(true);
    } else {
      this.takeoff((Math.random() < 0.5 ? 1 : -1) * rand(220, 340), -rand(240, 360));
    }
  }

  // 小船左右拍水荡波推力（点左侧向右大冲浪，点右侧向左大冲浪）
  splashBoatWave(clickX, clickY) {
    if (!space) return;
    this.boatFishUntil = 0;
    const dx = this.x - clickX;
    const pushDir = Math.abs(dx) < 8 ? (this.boatDir || 1) : (dx > 0 ? 1 : -1);
    const distK = clamp(1.18 - Math.abs(dx) / 220, 0.72, 1.18);
    const impulse = pushDir * (490 * distK);
    this.boatDir = pushDir;
    this.boatWaveVel = clamp(this.boatWaveVel * 0.55 + impulse, -740, 740);
    this.boatBoostUntil = Math.max(this.boatBoostUntil, now + 1.9);
    this.boatRockAmp = clamp(this.boatRockAmp + 11, 10, 18);
    this.boatRockPhase = 0;
    const wy = clickY ?? (this.y + this.size * 0.26);
    spawnBurst('water_wave', clickX, wy, { dir: pushDir });
    // 若附近有卡皮巴拉或其他桌宠，同步广播浪花降温互动
    if (on('capy', '1')) {
      if (capyPeers.length) {
        const nearC = capyPeers.find(c => Math.hypot(c.cx - this.x, c.footY - this.y) < 260);
        if (nearC) sendPeer('capybara', { t: 'origami_act', form: 'boat', act: 'boat_splash', name: nearC.name, x: Math.round(clickX), y: Math.round(wy), dir: pushDir });
      }
      if (otherPeers.length) {
        const nearO = otherPeers.find(o => Math.hypot(o.cx - this.x, o.footY - this.y) < 260);
        if (nearO) sendPeer(nearO.peerId, { t: 'origami_act', form: 'boat', act: 'boat_splash', name: nearO.name, x: Math.round(clickX), y: Math.round(wy), dir: pushDir });
      }
    }
    this.lastKey = '';
    this.draw(true);
  }

  // 螃蟹左右戳击亮钳极速横冲
  pokeCrabSide(clickX) {
    this.crabDanceUntil = 0;
    const pushDir = clickX <= this.x ? 1 : -1;
    this.crabDir = pushDir;
    this.crabBurstVel = pushDir * 400;
    this.crabSnapUntil = now + 0.95;
    this.crabDodgeUntil = now + 1.05;
    spawnBurst('stars', clickX, this.y);
    this.lastKey = '';
    this.draw(true);
  }

  // 帆船抛锚垂钓 / 提竿收鱼（同层纯矢量鱼竿与浮漂，0 额外图层、0 位图缓存桶）
  toggleBoatFishing() {
    if (!space || this.form !== 'boat' || this.mode !== 'sail') return;
    if (now < this.boatFishUntil) {
      this.reelInBoatFish();
      return;
    }
    this.boatFishUntil = now + rand(5.8, 7.6);
    this.boatWaveVel = 0;
    this.boatBoostUntil = 0;
    this.boatRockAmp = 3.5;
    this.lastKey = '';
    this.draw(true);
  }

  reelInBoatFish() {
    this.boatFishUntil = 0;
    this.nextBoatFishAt = now + rand(22, 34);
    this.boatRockAmp = 10;
    this.boatRockPhase = 0;
    this.boatBoostUntil = now + 1.6;
    this.boatWaveVel = this.boatDir * 220;
    const catchX = this.x + this.boatDir * this.size * 0.56;
    const catchY = this.y + this.size * 0.12;
    spawnBurst('stars', catchX, catchY);
    // 35% 概率钓上王牌折纸皇冠；若附近有卡皮巴拉则顺手甩出一颗新鲜橘子！
    if (Math.random() < 0.35) {
      this.crownUntil = Math.max(this.crownUntil, now + 14.0);
    }
    if (on('capy', '1') && capyPeers.length) {
      const nearC = capyPeers.find(c => c.isTop && Math.hypot(c.cx - this.x, c.footY - this.y) < 300);
      if (nearC) {
        stats.airdrops++; markStats();
        sendPeer('capybara', { t: 'drop_orange', x: Math.round(catchX), y: Math.round(catchY - 12), vx: Math.round(clamp((nearC.cx - catchX) * 1.4, -220, 220)), vy: -220 });
      }
    }
    this.lastKey = '';
    this.draw(true);
  }

  // 十五大形态专属单次短点即时回应（零白手套、零 0.38s 冻结，严格遵守固定区边界，且不瞬间弹远确保连点第二下可稳稳触发双击特技）
  handleSingleClick(clickX, clickY, d) {
    if (!space) return;
    const prevPerch = d?.prevPerch ?? this.perch;
    const ez = effectiveZone(this);
    const onEdge = prevPerch?.kind === 'topbar' || prevPerch?.kind === 'wall' || prevPerch?.kind === 'side_dock';
    if (onEdge) {
      this.mode = 'perch';
      this.perch = prevPerch;
      this.x = d?.baseX ?? this.x;
      this.y = d?.baseY ?? this.y;
      this.patPet();
      return;
    }
    this.impactSquashAt = now;
    this.impactSquashAmp = 0.20;
    this.impactSquashDur = 0.26;
    this.lastKey = '';
    if (this.form === 'frog') {
      // 立即干脆向前蹦跳（绝不原地跳、绝不冻结 0.38s），若点在左侧则向右跳、点在右侧则向左跳
      const sideDx = this.x - clickX;
      if (Math.abs(sideDx) > 8) this.frogFace = sideDx > 0 ? 1 : -1;
      this.perch = prevPerch;
      this.frogLeapNow();
      spawnBurst('stars', this.x, this.y + this.size * 0.20);
      return;
    }
    if (this.form === 'boat' || this.form === 'koi') {
      const cor = ez !== 'free' ? getZoneCorridor(this, ez) : null;
      this.mode = 'sail';
      this.perch = prevPerch || (cor ? { kind: cor.kind, id: cor.id ?? null, l: cor.minX, r: cor.maxX, y: cor.surfaceY } : { kind: 'floor', l: this.size * 0.36, r: space.w - this.size * 0.36, y: floorY(space) - surfaceFootOffset(this.form, this.size) });
      const sideOff = Math.abs(d?.downOffsetX ?? (clickX - this.x));
      if (sideOff > 18) {
        this.splashBoatWave(clickX, clickY);
      } else {
        this.boatRockAmp = Math.max(this.boatRockAmp, 10);
        this.boatRockPhase = 0;
        this.boatWaveVel = this.boatDir * 220;
        spawnBurst('water_wave', this.x, this.y + this.size * 0.24, { dir: this.boatDir });
        this.draw(true);
      }
      return;
    }
    if (this.form === 'crab' || this.form === 'fox') {
      const cor = ez !== 'free' ? getZoneCorridor(this, ez) : null;
      this.mode = 'walk';
      this.perch = prevPerch || (cor ? { kind: cor.kind, id: cor.id ?? null, l: cor.minX, r: cor.maxX, y: cor.surfaceY } : { kind: 'floor', l: this.size * 0.36, r: space.w - this.size * 0.36, y: floorY(space) - surfaceFootOffset(this.form, this.size) });
      const sideOff = Math.abs(d?.downOffsetX ?? (clickX - this.x));
      if (sideOff > 18) {
        this.pokeCrabSide(clickX);
      } else {
        this.crabSnapUntil = now + 0.85;
        this.foxSitUntil = 0;
        if (this.form === 'fox') this.foxTailFanUntil = now + 1.6;
        spawnBurst('stars', this.x, this.y - 8);
        this.draw(true);
      }
      return;
    }
    if (this.form === 'plane') {
      this.mode = 'glide';
      this.perch = null;
      const dir = (this.vx || (Math.abs(this.ang) > Math.PI / 2 ? -1 : 1)) >= 0 ? 1 : -1;
      this.tbRollUntil = now + 0.62;
      this.vx = dir * (ez === 'free' ? 320 : 210);
      this.vy = ez === 'free' ? -80 : -24;
      this.ang = Math.atan2(this.vy, this.vx);
      spawnBurst('stars', this.x, this.y);
      this.draw(true);
      return;
    }
    // 其余天空/奇幻形态：原地轻巧响应（不瞬移逃远，方便连点第二下升级双击特技）
    const dir = (this.vx || (Math.abs(this.ang) > Math.PI / 2 ? -1 : 1)) >= 0 ? 1 : -1;
    this.mode = (prevPerch && d?.prevMode === 'perch' && (this.form === 'crane' || this.form === 'butterfly' || this.form === 'bat')) ? 'perch' : 'glide';
    this.perch = this.mode === 'perch' ? prevPerch : (ez === 'win' ? prevPerch : null);
    if (this.form === 'crane' || this.form === 'phoenix') {
      const healed = healScarNear(this.x, this.y, 200);
      if (this.form === 'crane') this.craneBlessUntil = now + 2.2;
      else this.phoenixHaloUntil = now + 2.2;
      spawnBurst('hearts', healed ? healed.x : this.x, healed ? healed.y : this.y);
    } else if (this.form === 'bat') {
      this.sonicUntil = now + 1.25;
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'ufo') {
      this.tbUfoScanUntil = now + 1.4;
      this.ufoBeamUntil = now + 1.1;
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'dragon') {
      this.dragonPearlShowUntil = now + 2.2;
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'shuriken') {
      this.ricochetsLeft = Math.max(this.ricochetsLeft, 4);
      spawnBurst('impact', this.x, this.y, { ammo: 'slash' });
    } else {
      spawnBurst('stars', this.x, this.y);
    }
    if (this.mode === 'glide') {
      const sp = this.form === 'shuriken' ? (ez === 'free' ? 680 : 280) : (ez === 'free' ? 250 : 185);
      this.vx = dir * sp;
      this.vy = ez === 'free' ? -60 : -15;
      this.ang = Math.atan2(this.vy, this.vx);
      if (this.form === 'dragon') this.updateDragonSpine(0.016);
    }
    this.draw(true);
  }

  // 九大/十五大形态专属双击整活特技（严格遵守固定区走廊，绝不因双击或右键特技脱离固定区！）
  triggerDoubleClickTrick(clickX, clickY) {
    if (!space) return;
    const ez = effectiveZone(this);
    const onBarOrWall = this.perch?.kind === 'topbar' || this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock' || ez === 'topbar' || ez === 'wall' || (ez === 'dock' && space.dock && space.dock.pos !== 0);
    if (onBarOrWall) {
      // 顶栏/屏边/侧栏固定态：原地献上各形态专属招牌特技，绝不飞出固定边栏！
      this.impactSquashAt = now;
      this.impactSquashAmp = 0.28;
      this.impactSquashDur = 0.30;
      if (this.perch?.kind === 'topbar') { this.tbState = 'emote'; this.tbUntil = now + 2.0; }
      else if (this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock') { this.swState = 'emote'; this.swUntil = now + 2.0; }
      if (this.form === 'plane') this.tbRollUntil = now + 0.85;
      else if (this.form === 'crane') this.craneBlessUntil = now + 3.6;
      else if (this.form === 'phoenix') this.phoenixHaloUntil = now + 3.6;
      else if (this.form === 'bat') this.sonicUntil = now + 1.8;
      else if (this.form === 'ufo') this.tbUfoScanUntil = now + 2.2;
      else if (this.form === 'dragon') this.dragonPearlShowUntil = now + 3.0;
      else if (this.form === 'crab') { this.crabDanceUntil = now + 2.4; this.crabSnapUntil = now + 2.4; }
      else if (this.form === 'fox') this.foxTailFanUntil = now + 2.6;
      else if (this.form === 'frog') this.frogFlipUntil = now + 0.64;
      else if (this.form === 'boat') this.boatFishUntil = now + 3.2;
      spawnBurst(this.form === 'phoenix' || this.form === 'crane' || this.form === 'koi' ? 'lotus' : 'firework', this.x, this.y);
      this.lastKey = '';
      this.draw(true);
      return;
    }
    const inCorridor = ez === 'dock' || ez === 'bottom' || ez === 'win';
    const dir = this.vx >= 0 ? 1 : -1;
    if (this.form === 'plane') {
      if (inCorridor) {
        this.tbRollUntil = now + 0.85;
        this.vx = dir * 240; this.vy = -24;
        spawnBurst('firework', this.x, this.y);
      } else {
        if (this.mode !== 'glide') this.takeoff(dir * 340, -220);
        this.startLoop(dir, false);
      }
      this.lastKey = '';
      this.draw(true);
      return;
    }
    if (this.form === 'crane') {
      const healed = healScarNear(this.x, this.y, 260);
      this.craneBlessUntil = now + 4.2;
      if (!inCorridor) this.takeoff(dir * 260, -290);
      else { this.mode = 'glide'; this.vx = dir * 210; this.vy = -35; }
      spawnBurst('hearts', healed ? healed.x : this.x, healed ? healed.y : this.y);
    } else if (this.form === 'dragon') {
      this.dragonPearlShowUntil = now + 2.8;
      if (inCorridor) {
        this.mode = 'glide';
        this.vx = dir * 280; this.vy = -20;
        this.updateDragonSpine(0.016);
      } else {
        this.dragonStuntUntil = now + 2.6;
        this.dragonStuntDir = dir;
        this.dragonStuntCenter = {
          x: clamp(this.x, 190, space.w - 190),
          y: clamp(this.y - 30, barTop(space) + 165, floorY(space) - 165),
        };
        this.takeoff(dir * 460, -140);
        this.updateDragonSpine(0.016);
      }
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'frog') {
      this.frogFlipUntil = now + 0.64;
      this.frogChainJumps = inCorridor ? 0 : 1;
      if (inCorridor) this.frogLeapNow();
      else this.frogLeapNow(this.frogFace * rand(210, 320), -rand(680, 820));
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'boat') {
      if (this.mode !== 'sail') {
        const cor = inCorridor ? getZoneCorridor(this, ez) : null;
        this.mode = 'sail';
        this.perch = this.perch || (cor ? { kind: cor.kind, id: cor.id ?? null, l: cor.minX, r: cor.maxX, y: cor.surfaceY } : { kind: 'floor', l: this.size * 0.36, r: space.w - this.size * 0.36, y: floorY(space) - surfaceFootOffset('boat', this.size) });
      }
      this.toggleBoatFishing();
    } else if (this.form === 'crab') {
      if (this.mode !== 'walk') {
        const cor = inCorridor ? getZoneCorridor(this, ez) : null;
        this.mode = 'walk';
        this.perch = this.perch || (cor ? { kind: cor.kind, id: cor.id ?? null, l: cor.minX, r: cor.maxX, y: cor.surfaceY } : { kind: 'floor', l: this.size * 0.36, r: space.w - this.size * 0.36, y: floorY(space) - surfaceFootOffset('crab', this.size) });
      }
      this.crabDanceUntil = now + 2.4;
      this.crabSnapUntil = now + 2.4;
      this.crabBurstVel = 0;
      spawnBurst('stars', this.x, this.y - 12);
    } else if (this.form === 'butterfly') {
      if (!inCorridor) this.takeoff(dir * 220, -280);
      else { this.mode = 'glide'; this.vx = dir * 180; this.vy = -30; }
      spawnBurst('hearts', this.x, this.y);
      if (!inCorridor) {
        const mate = planes.find(o => o !== this && o.mode === 'glide' && effectiveZone(o) === 'free');
        if (mate) {
          const dx = this.x - mate.x, dy = this.y - mate.y, d = Math.hypot(dx, dy) || 1;
          mate.vx = clamp(mate.vx * 0.4 + (dx / d) * 280, -480, 480);
          mate.vy = clamp(mate.vy * 0.4 + (dy / d) * 240 - 60, -420, 320);
        }
      }
    } else if (this.form === 'shuriken') {
      this.shurikenCloneUntil = now + 3.5;
      this.ricochetsLeft = 5;
      if (inCorridor) {
        this.mode = 'glide';
        this.vx = dir * 320; this.vy = 0;
      } else {
        const a = Math.atan2(this.vy || -220, this.vx || dir * 820);
        this.takeoff(Math.cos(a) * 1280, Math.sin(a) * 1280);
      }
      spawnBurst('impact', this.x, this.y, { ammo: 'slash' });
    } else if (this.form === 'rocket') {
      if (inCorridor) {
        this.mode = 'glide';
        this.vx = dir * 280; this.vy = -30;
        this.rocketEnd = now + 2.4;
      } else {
        this.onFire = true;
        this.fireUntil = now + 3.0;
        this.rocketEnd = now + 1.85;
        this.takeoff(rand(-120, 120), -760);
      }
      spawnBurst('firework', this.x, this.y + 14);
    } else if (this.form === 'swallow') {
      this.swallowDiveUntil = now + 2.2;
      if (inCorridor) { this.mode = 'glide'; this.vx = dir * 300; this.vy = -24; }
      else this.takeoff(dir * 620, -240);
      spawnBurst('lotus', this.x, this.y);
    } else if (this.form === 'bat') {
      this.batHang = false;
      this.sonicUntil = now + 1.8;
      if (inCorridor) { this.mode = 'glide'; this.vx = dir * 210; this.vy = -24; }
      else this.takeoff(dir * 290, -180);
      spawnBurst('warp', this.x, this.y);
      if (!inCorridor) {
        for (const o of planes) {
          if (o === this || o.mode === 'respawn' || o.mode === 'aim' || effectiveZone(o) !== 'free') continue;
          if (Math.hypot(o.x - this.x, o.y - this.y) < 280) {
            const push = o.x >= this.x ? 1 : -1;
            if (o.mode === 'ball') { o.vx = push * 520; o.vy = -440; }
            else if (o.mode === 'perch') o.takeoff(push * 260, -240);
          }
        }
      }
    } else if (this.form === 'koi') {
      this.koiLeapBoost = now + 2.2;
      if (inCorridor) {
        this.mode = 'glide'; this.perch = null;
        this.vx = (this.boatDir || dir) * 210; this.vy = -340;
      } else {
        this.takeoff((this.boatDir || dir) * rand(210, 320), -rand(700, 840));
      }
      spawnBurst('water_wave', this.x, this.y + 14, { dir: this.boatDir || dir });
      spawnBurst('lotus', this.x, this.y);
    } else if (this.form === 'fox') {
      this.foxTailFanUntil = now + 2.6;
      this.foxPounceUntil = now + 1.1;
      this.foxSitUntil = 0;
      if (inCorridor) {
        this.mode = 'glide'; this.perch = null;
        this.vx = (this.crabDir || dir) * 230; this.vy = -320;
      } else {
        this.takeoff((this.crabDir || dir) * rand(300, 420), -rand(540, 680));
      }
      spawnBurst('stars', this.x, this.y);
    } else if (this.form === 'phoenix') {
      this.phoenixHaloUntil = now + 3.8;
      if (inCorridor) { this.mode = 'glide'; this.vx = dir * 240; this.vy = -24; }
      else this.takeoff(dir * 310, -260);
      spawnBurst('lotus', this.x, this.y);
      const healed = healScarNear(this.x, this.y, 320);
      if (healed) spawnBurst('hearts', healed.x, healed.y);
      for (const o of planes) {
        if (o === this || o.mode === 'respawn' || o.mode === 'aim') continue;
        if (o.mode === 'flat') o.unfoldFromFlatPaper();
        else if (o.mode === 'ball') o.unfoldFromBall();
      }
    } else if (this.form === 'ufo') {
      this.ufoBeamUntil = now + 2.2;
      this.tbUfoScanUntil = now + 2.2;
      this.ufoBeamTarget = '';
      if (inCorridor) {
        this.mode = 'glide';
        this.vx = dir * 190; this.vy = 0;
      } else {
        this.takeoff(dir * 220, -60);
      }
      spawnBurst('warp', this.x, this.y + 24);
      if (!inCorridor) {
        for (const o of planes) {
          if (o === this || o.mode === 'respawn' || o.mode === 'aim' || effectiveZone(o) !== 'free') continue;
          if (Math.hypot(o.x - this.x, o.y - this.y) < 300) {
            if (o.mode === 'ball') { o.vx = (this.x - o.x) * 2.2; o.vy = -340; }
            else if (o.mode === 'walk' || o.mode === 'perch') {
              this.ufoBeamTarget = o.slot;
              o.beamHeldBy = this.slot;
              o.beamHeldUntil = now + 1.5;
              o.mode = 'glide'; o.perch = null;
              break;
            }
          }
        }
      }
    } else {
      if (inCorridor) this.refoldFromShakeBall({ inHand: false });
      else this.crumpleToBall(rand(-420, 420), -rand(320, 460));
    }
    this.lastKey = '';
    this.draw(true);
  }

  // 小部件跨机关连携（4.5 秒内连续触发两款不同折纸小部件 -> 连击暴击 + 加冕 15 秒王牌折纸皇冠！）
  recordPropCombo(kind, pr = null) {
    if (this.lastPropKind && this.lastPropKind !== kind && (now - this.lastPropAt <= 4.5)) {
      stats.ringScore += 35;
      if (pr && typeof pr.combo === 'number') pr.combo += 1;
      stats.bestCombo = Math.max(stats.bestCombo, (pr?.combo || 0) + 2);
      markStats();
      this.crownUntil = Math.max(this.crownUntil, now + 15.0);
      this.lastKey = '';
      spawnBurst('firework', this.x, this.y);
      if (panelOpen) drawPanel();
    }
    this.lastPropKind = kind;
    this.lastPropAt = now;
  }

  // 同插件自家折纸生态与群像互撩（N <= 6 零 IPC、0 额外图层：舞龙捕蝶+蝴蝶同类警觉学习、雨燕护蝶、小狐扑蛙+跳蛙警觉、飞碟牵引光束、火凤涅槃救助、抢纸团、跳山羊、双宠折莲花）
  tryFleetLink(dt) {
    if (planes.length < 2 || !space || ecoMode() === 'off') return;
    if (this.perch?.kind === 'topbar') return;
    const vivid = ecoMode() === 'vivid';

    // 0A) 生态核心：舞龙捕食蝴蝶 + 首次被吃或惊险逃脱后全族蝴蝶主动警觉躲避！
    if (vivid && this.form === 'dragon' && this.mode === 'glide') {
      if (this.huntTargetSlot) {
        const prey = planes.find(o => o.slot === this.huntTargetSlot && o.form === 'butterfly' && o.mode !== 'respawn' && o.mode !== 'aim' && o.perch?.kind !== 'topbar');
        if (!prey || now >= this.huntUntil) {
          if (this.huntClosest < 145) {
            alertButterflySpecies(this.x, this.y, 'escaped');
          }
          this.huntTargetSlot = '';
          this.huntUntil = 0;
          this.huntClosest = 9999;
          this.huntCd = now + rand(11, 18);
        } else {
          const dx = prey.x - this.x, dy = prey.y - this.y;
          const dist = Math.hypot(dx, dy) || 1;
          this.huntClosest = Math.min(this.huntClosest, dist);
          // 游龙蜿蜒加速追击蝴蝶
          const chaseSpd = clamp(445 + dist * 0.25, 420, 540);
          const desAng = Math.atan2(dy, dx);
          let vAng = Math.atan2(this.vy, this.vx);
          vAng += clamp(wrapPi(desAng - vAng), -6.4 * dt, 6.4 * dt) + Math.sin(now * 8.5) * 0.6 * dt;
          this.vx = Math.cos(vAng) * chaseSpd;
          this.vy = Math.sin(vAng) * chaseSpd;

          // 贴近扑咬判定：天真蝴蝶首次也有 ~35% 概率惊险擦边闪过并立刻教会全族警觉躲避；警觉态蝴蝶闪避率极高
          const bfAlert = now < ecoState.butterflyAlertUntil;
          if (dist < this.size * 0.78 && !prey.evadeUntil && Math.random() < (bfAlert ? 0.72 : 0.35)) {
            const perpX = -dy / dist, perpY = dx / dist;
            const side = Math.random() < 0.5 ? 1 : -1;
            if (prey.mode === 'perch') prey.takeoff((dx / dist) * 220 + perpX * side * 260, -280);
            else {
              prey.vx = clamp((dx / dist) * 220 + perpX * side * 290, -400, 400);
              prey.vy = clamp((dy / dist) * 180 + perpY * side * 240 - 110, -380, 260);
            }
            prey.evadeUntil = now + 2.4;
            this.huntTargetSlot = '';
            this.huntUntil = 0;
            this.huntClosest = 9999;
            this.huntCd = now + rand(12, 19);
            spawnBurst('stars', prey.x, prey.y);
            alertButterflySpecies(prey.x, prey.y, 'escaped');
          } else if (dist < this.size * 0.44) {
            // 游龙一口吃掉纸蝴蝶 -> 爆出彩色折纸碎屑，游龙闪龙珠，蝴蝶 2s 后在安全侧重新折纸登场，同时唤醒全部同类警觉！
            ecoState.dragonHunts++;
            this.huntTargetSlot = '';
            this.huntUntil = 0;
            this.huntClosest = 9999;
            this.huntCd = now + rand(15, 24);
            this.dragonPearlShowUntil = now + 2.8;
            this.crownUntil = Math.max(this.crownUntil, now + 9.0);
            const ex = prey.x, ey = prey.y;
            prey.eatenRespawnSafe = true;
            prey.destroyAndRespawn('confetti', L('啊呜!', 'CHOMP!'), 1.9, 2.5);
            alertButterflySpecies(ex, ey, 'eaten');
          }
        }
      } else if (now >= this.huntCd && !this.dragonStuntUntil && !(this.curT > 0 && now - this.curT < 0.8)) {
        const prey = planes.find(o => o !== this && o.form === 'butterfly' && (o.mode === 'glide' || o.mode === 'perch') && o.perch?.kind !== 'capy_nose' && o.perch?.kind !== 'topbar' && Math.hypot(o.x - this.x, o.y - this.y) < 440);
        if (prey) {
          this.huntTargetSlot = prey.slot;
          this.huntUntil = now + 3.8;
          this.huntClosest = 9999;
        }
      }
    }

    // 0B) 折纸雨燕侠客护蝶：发现游龙正在追蝴蝶，俯冲拦截游龙掩护蝴蝶脱身！
    if (vivid && this.form === 'swallow' && this.mode === 'glide' && now >= this.fleetCd) {
      const hunter = planes.find(o => o !== this && o.form === 'dragon' && o.huntTargetSlot);
      if (hunter) {
        const dx = hunter.x - this.x, dy = hunter.y - this.y, d = Math.hypot(dx, dy) || 1;
        if (d < 420) {
          this.swallowDiveUntil = now + 0.9;
          this.vx += (dx / d) * 620 * dt;
          this.vy += (dy / d) * 620 * dt;
          if (d < 74) {
            this.fleetCd = now + 5.5;
            hunter.huntTargetSlot = '';
            hunter.huntUntil = 0;
            hunter.huntCd = now + rand(12, 18);
            hunter.dizzyUntil = now + 1.2;
            this.vx = -(dx / d) * 440;
            this.vy = -260;
            spawnBurst('stars', hunter.x, hunter.y);
            alertButterflySpecies(hunter.x, hunter.y, 'escaped');
          }
        }
      }
    }

    // 0C) 折纸小狐潜行扑蛙/扑蝶 & 跳蛙族群警觉学习！
    if (vivid && this.form === 'fox' && this.mode === 'walk' && now >= this.fleetCd) {
      const targetFrog = planes.find(o => o !== this && o.form === 'frog' && o.mode === 'perch' && o.perch?.kind !== 'topbar' && Math.abs(o.y - this.y) < 64 && Math.abs(o.x - this.x) < 220);
      if (targetFrog) {
        const distX = targetFrog.x - this.x;
        this.crabDir = distX >= 0 ? 1 : -1;
        if (Math.abs(distX) < 115) {
          this.fleetCd = now + 5.2;
          this.foxPounceUntil = now + 1.0;
          this.foxSitUntil = 0;
          this.takeoff(this.crabDir * 330, -410);
          // 跳蛙若已警觉则提前大跳逃逸，否则大概率被扑扁成薄纸片并唤醒同类青蛙警觉
          if (now < ecoState.frogAlertUntil || Math.random() < 0.35) {
            const away = targetFrog.x >= this.x ? 1 : -1;
            targetFrog.frogFace = away;
            targetFrog.frogLeapNow(away * rand(280, 420), -rand(620, 780));
            spawnBurst('stars', targetFrog.x, targetFrog.y);
            alertFrogSpecies(targetFrog.x, targetFrog.y);
          } else if (Math.abs(distX) < 88 && now >= targetFrog.squashCd) {
            targetFrog.squashToFlatPaper('fox', 2.6);
            alertFrogSpecies(targetFrog.x, targetFrog.y);
          }
        }
      }
    }

    // 0D) 折纸飞碟反重力牵引光束：吸浮地面同伴或弹力纸团 1.35s 后温柔释放并附带 2.5s 反重力失重光环！
    if (this.form === 'ufo' && this.mode === 'glide') {
      if (this.ufoBeamTarget && now < this.ufoBeamUntil) {
        const held = planes.find(o => o.slot === this.ufoBeamTarget && o.mode !== 'respawn' && o.mode !== 'aim');
        if (!held) {
          this.ufoBeamTarget = '';
        } else {
          const tx = this.x, ty = clamp(this.y + this.size * 0.88, barTop(space) + 60, floorY(space) - 48);
          held.x += (tx - held.x) * Math.min(1, dt * 7);
          held.y += (ty - held.y) * Math.min(1, dt * 7);
          held.vx = this.vx * 0.7;
          held.vy = -12;
          held.beamHeldUntil = now + 0.16;
        }
      } else if (this.ufoBeamTarget) {
        const held = planes.find(o => o.slot === this.ufoBeamTarget);
        if (held) {
          held.beamHeldBy = '';
          held.beamHeldUntil = 0;
          held.antiGravUntil = Math.max(held.antiGravUntil || 0, now + 2.5);
          held.vy = Math.min(held.vy, -65);
          held.lastKey = '';
          spawnBurst('warp', held.x, held.y);
        }
        this.ufoBeamTarget = '';
        this.ufoBeamCd = now + rand(9, 15);
      } else if (now >= this.ufoBeamCd) {
        const cand = planes.find(o => o !== this && (o.mode === 'walk' || o.mode === 'perch' || o.mode === 'ball') && o.perch?.kind !== 'topbar' && o.perch?.kind !== 'capy' && Math.abs(o.x - this.x) < 72 && o.y > this.y + 30 && o.y - this.y < 210);
        if (cand) {
          this.ufoBeamTarget = cand.slot;
          this.ufoBeamUntil = now + 1.35;
          cand.beamHeldBy = this.slot;
          cand.beamHeldUntil = now + 1.4;
          if (cand.mode !== 'ball') { cand.mode = 'glide'; cand.perch = null; }
          spawnBurst('stars', cand.x, cand.y);
        }
      }
    }

    // 100ms 节流护栏：支持 12 只多宠高并发时将 O(N) 配对巡检开销降至极低（上方主动追击/光束仍每帧丝滑更新）
    if (now < this.nextFleetLinkAt) return;
    this.nextFleetLinkAt = now + 0.10;
    const linkDt = Math.max(dt, 0.10);

    // 0E) 折纸火凤涅槃庇护：飞掠被压扁/揉团的同伴时洒金羽助其瞬间折纸复原！
    if (this.form === 'phoenix' && this.mode === 'glide' && now >= this.fleetCd) {
      const hurt = planes.find(o => o !== this && (o.mode === 'flat' || o.mode === 'ball') && Math.hypot(o.x - this.x, o.y - this.y) < 125);
      if (hurt) {
        this.fleetCd = now + 4.5;
        this.phoenixHaloUntil = now + 2.4;
        if (hurt.mode === 'flat') hurt.unfoldFromFlatPaper();
        else hurt.unfoldFromBall();
        hurt.crownUntil = Math.max(hurt.crownUntil, now + 10.0);
        spawnBurst('lotus', hurt.x, hurt.y);
      }
    }

    // 0F) 新生态 1：千纸鹤祈福顺风场——绽放折纸星莲，给路过同伴顺风加速并安抚生态警觉！
    if (this.form === 'crane' && this.mode === 'glide' && now >= this.craneBlessFieldCd) {
      const mates = planes.filter(o => o !== this && o.mode !== 'respawn' && o.mode !== 'aim' && o.perch?.kind !== 'topbar' && Math.hypot(o.x - this.x, o.y - this.y) < 240);
      if (mates.length) {
        this.craneBlessFieldCd = now + rand(10, 16);
        this.craneBlessUntil = Math.max(this.craneBlessUntil, now + 3.2);
        spawnBurst('lotus', this.x, this.y);
        for (const m of mates) {
          if (m.mode === 'glide') {
            m.vx = clamp(m.vx * 1.18, -720, 720);
            m.vy = clamp(m.vy - 45, -480, 320);
          }
          m.alertFlashUntil = 0;
          m.evadeUntil = 0;
        }
        if (ecoState.butterflyAlertUntil > now) ecoState.butterflyAlertUntil = Math.max(now, ecoState.butterflyAlertUntil - 20);
        if (ecoState.frogAlertUntil > now) ecoState.frogAlertUntil = Math.max(now, ecoState.frogAlertUntil - 20);
      }
    }

    // 0G) 新生态 2：人字雁阵滑流编队——3+ 只天空飞禽/纸飞机同向巡航时编成 V 字队形共享顺风！
    const V_FLIERS = ['plane', 'crane', 'butterfly', 'swallow', 'phoenix'];
    if (this.mode === 'glide' && V_FLIERS.includes(this.form) && !this.huntTargetSlot && !isRampage() && !this.returnActive && !this.airdropTarget && !this.bombTarget && Math.abs(this.vx) >= 60) {
      const dir = this.vx >= 0 ? 1 : -1;
      const flock = planes.filter(o =>
        o.mode === 'glide' && V_FLIERS.includes(o.form) && o.perch?.kind !== 'topbar'
        && !o.huntTargetSlot && (o.vx * dir >= 40)
      );
      if (flock.length >= 3) {
        flock.sort((a, b) => (b.x - a.x) * dir);
        const lead = flock[0];
        const posIdx = flock.indexOf(this);
        if (posIdx === 0) {
          this.vFormUntil = now + 1.2;
          if (now >= this.vFormFxCd) {
            this.vFormFxCd = now + 8.0;
            spawnBurst('wind', this.x, this.y, { dir });
          }
        } else if (posIdx > 0) {
          const rank = Math.ceil(posIdx / 2);
          const side = posIdx % 2 === 1 ? 1 : -1;
          const lSpd = Math.hypot(lead.vx, lead.vy) || 1;
          const ux = lead.vx / lSpd, uy = lead.vy / lSpd;
          const tx = lead.x - ux * (68 * rank) - uy * (46 * rank * side);
          const ty = lead.y - uy * (68 * rank) + ux * (46 * rank * side);
          const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
          if (d < 460) {
            this.vFormUntil = now + 1.2;
            if (d > 24) {
              this.vx += (dx / d) * 240 * linkDt + ux * 65 * linkDt;
              this.vy += (dy / d) * 240 * linkDt + uy * 45 * linkDt;
            }
          }
        }
      }
    }

    // 0H) 新生态 3：小狐 / 小蟹 / 跳蛙发现附近弹跳纸团主动冲去踢球传球！
    if ((this.form === 'fox' || this.form === 'crab' || this.form === 'frog') && (this.mode === 'walk' || this.mode === 'perch') && now >= this.fleetCd) {
      const ball = planes.find(o => o !== this && o.mode === 'ball' && Math.abs(o.x - this.x) < 320 && Math.abs(o.y - this.y) < 190);
      if (ball) {
        const dir = ball.x >= this.x ? 1 : -1;
        if (this.form === 'frog') {
          this.frogFace = dir;
          if (Math.abs(ball.x - this.x) < 180) {
            this.fleetCd = now + 1.1;
            this.frogLeapNow(dir * rand(220, 340), -rand(460, 620));
          }
        } else {
          this.crabDir = dir;
          this.foxSitUntil = 0;
          this.crabBurstVel = clamp(this.crabBurstVel + dir * 240, -420, 420);
        }
      }
    }

    // 1) 弹力纸团抢球 / 花式传球赛（全面涵盖小狐、小蟹、跳蛙与空中同伴）
    if (this.mode === 'ball') {
      for (const o of planes) {
        if (o === this || o.mode === 'aim' || o.mode === 'respawn' || o.mode === 'ball' || o.mode === 'flat') continue;
        if (now < o.fleetCd) continue;
        if (Math.hypot(o.x - this.x, o.y - this.y) < o.size * 0.58 + 26) {
          o.fleetCd = now + 0.75;
          // 优先朝场上另一名同伴传球！
          const receiver = planes.find(m => m !== this && m !== o && m.mode !== 'respawn' && m.mode !== 'aim' && m.perch?.kind !== 'topbar');
          const pushDir = receiver ? (receiver.x >= this.x ? 1 : -1) : (this.x >= o.x ? 1 : -1);
          if (o.form === 'frog') {
            o.frogFace = pushDir;
            o.frogLeapNow(pushDir * rand(160, 240), -rand(380, 480));
            this.vx = pushDir * rand(320, 480);
            this.vy = -rand(500, 650);
          } else if (o.form === 'fox') {
            o.crabDir = pushDir;
            o.foxSitUntil = 0;
            o.foxPounceUntil = now + 0.85;
            o.foxTailFanUntil = now + 1.4;
            o.takeoff(pushDir * 240, -340);
            this.vx = pushDir * rand(340, 500);
            this.vy = -rand(520, 660);
          } else if (o.form === 'crab') {
            o.crabDir = pushDir;
            o.crabSnapUntil = now + 0.85;
            this.vx = pushDir * rand(340, 480);
            this.vy = -rand(460, 580);
          } else if (o.form === 'dragon') {
            this.vx = (Math.cos(o.ang) || pushDir) * 560;
            this.vy = -rand(380, 520);
          } else if (o.form === 'boat') {
            o.boatRockAmp = 12;
            o.boatBoostUntil = now + 1.4;
            this.vx = pushDir * rand(280, 420);
            this.vy = -rand(440, 560);
            spawnBurst('water_wave', o.x, o.y + o.size * 0.24, { dir: pushDir });
          } else {
            this.vx = pushDir * rand(320, 480);
            this.vy = -rand(400, 540);
          }
          this.ballVolleys++;
          stats.volleys++;
          markStats();
          this.ballUntil = Math.min(now + 8.5, Math.max(this.ballUntil, now + 3.6));
          if (this.ballVolleys >= 3) {
            o.crownUntil = Math.max(o.crownUntil, now + 14.0);
            o.lastKey = '';
          }
          spawnBurst('stars', this.x, this.y);
          if (panelOpen) drawPanel();
          break;
        }
      }
      return;
    }

    // 2) 青蛙跳山羊：腾空下落掠过其他地面伙伴背上时借力二段高跳！
    if (this.form === 'frog' && this.mode === 'glide' && this.vy > 40 && now >= this.fleetCd) {
      for (const o of planes) {
        if (o === this || !(o.mode === 'perch' || o.mode === 'walk' || o.mode === 'sail')) continue;
        if (Math.abs(this.x - o.x) < o.size * 0.46 && Math.abs(this.y - o.y) < o.size * 0.44) {
          this.fleetCd = o.fleetCd = now + 2.2;
          this.vy = -rand(520, 660);
          this.vx = this.frogFace * rand(240, 360);
          if (o.form === 'boat') o.boatRockAmp = 11;
          else if (o.form === 'frog') o.frogCrouchUntil = now + 0.45;
          else if (o.form === 'crab') o.crabSnapUntil = now + 0.7;
          spawnBurst('stars', o.x, o.y - 10);
          break;
        }
      }
    }

    // 3) 折纸螃蟹恶作剧夹纸：同平台巡逻碰见发呆的纸飞机或青蛙，亮钳冷不丁夹扁成薄纸片或吓得原地跳起！
    if (this.form === 'crab' && this.mode === 'walk' && now >= this.fleetCd) {
      for (const o of planes) {
        if (o === this || o.mode !== 'perch' || o.perch?.kind === 'capy' || o.perch?.kind === 'capy_nose') continue;
        if (o.form !== 'plane' && o.form !== 'frog') continue;
        if (now < o.squashCd) continue;
        if (Math.abs(o.y - this.y) < 28 && Math.abs(o.x - this.x) < this.size * 0.54) {
          this.fleetCd = now + 5.5;
          o.fleetCd = now + 3.5;
          this.crabSnapUntil = now + 0.95;
          this.crabDir = this.x < o.x ? -1 : 1;
          if (Math.random() < 0.45) {
            o.squashToFlatPaper('crab', 2.8);
          } else {
            if (o.form === 'frog') o.frogLeapNow((o.x >= this.x ? 1 : -1) * rand(220, 320), -rand(480, 620));
            else o.takeoff((o.x >= this.x ? 1 : -1) * rand(260, 380), -rand(260, 360));
            spawnBurst('stars', o.x, o.y - 8);
          }
          break;
        }
      }
    }

    // 4) 游龙领航护航（仅在非捕食或友爱模式下，纸飞机/千纸鹤/雨燕/未警觉蝴蝶柔和伴飞游龙侧后翼）
    if (this.mode === 'glide' && (this.form === 'plane' || this.form === 'crane' || this.form === 'swallow' || (this.form === 'butterfly' && now >= ecoState.butterflyAlertUntil)) && !isRampage() && !this.returnActive && !this.airdropTarget && !this.bombTarget && !(this.form === 'butterfly' && this.bfTarget)) {
      const leadDragon = planes.find(o => o !== this && o.form === 'dragon' && o.mode === 'glide' && !o.huntTargetSlot);
      if (leadDragon) {
        const side = this.idx % 2 === 1 ? 1 : -1;
        const tx = leadDragon.x - Math.cos(leadDragon.ang) * 96 - Math.sin(leadDragon.ang) * (58 * side);
        const ty = leadDragon.y - Math.sin(leadDragon.ang) * 96 + Math.cos(leadDragon.ang) * (58 * side);
        const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
        if (d > 54 && d < 420) {
          this.vx += (dx / d) * 190 * dt;
          this.vy += (dy / d) * 190 * dt;
        }
      }
    }

    // 5) 手里剑/火箭高速掠过帆船尾流鼓帆加速
    if (this.mode === 'glide' && (this.form === 'shuriken' || this.form === 'rocket')) {
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 780) {
        for (const o of planes) {
          if (o === this || o.form !== 'boat' || o.mode !== 'sail' || now < o.fleetCd) continue;
          if (Math.hypot(o.x - this.x, o.y - this.y) < 78) {
            o.fleetCd = now + 2.0;
            const pushDir = this.vx >= 0 ? 1 : -1;
            o.boatDir = pushDir;
            o.boatFishUntil = 0;
            o.boatWaveVel = clamp(o.boatWaveVel + pushDir * 320, -680, 680);
            o.boatBoostUntil = now + 2.0;
            o.boatRockAmp = 12;
            spawnBurst('water_wave', o.x, o.y + o.size * 0.24, { dir: pushDir });
          }
        }
      }
    }

    // 6) 天空双机镜像交叉花式通场（纸飞机双向镜像回环；千纸鹤/蝴蝶/雨燕/火凤相遇旋舞折出幸运折纸莲花！）
    if (this.mode === 'glide' && (this.form === 'plane' || this.form === 'crane' || this.form === 'butterfly' || this.form === 'swallow' || this.form === 'phoenix') && now >= this.fleetCd && now >= this.dizzyUntil && now >= this.tapHoldUntil) {
      for (const o of planes) {
        if (o.idx <= this.idx || o.mode !== 'glide' || now < o.fleetCd || now < o.dizzyUntil || now < o.tapHoldUntil) continue;
        if (!(o.form === 'plane' || o.form === 'crane' || o.form === 'butterfly' || o.form === 'swallow' || o.form === 'phoenix')) continue;
        if (Math.hypot(o.x - this.x, o.y - this.y) < 70 && this.vx * o.vx < -15000) {
          this.fleetCd = o.fleetCd = now + 4.8;
          const mx = (this.x + o.x) * 0.5, my = (this.y + o.y) * 0.5;
          if (this.form === 'plane' && o.form === 'plane' && Math.random() < 0.6) {
            this.startLoop(this.vx >= 0 ? 1 : -1, false);
            o.startLoop(o.vx >= 0 ? 1 : -1, false);
            spawnBurst('stars', mx, my);
          } else {
            this.vy -= 140; o.vy -= 140;
            spawnBurst(Math.random() < 0.55 ? 'lotus' : 'hearts', mx, my);
          }
          break;
        }
      }
    }

    // 7) 双帆船同水面并排鼓帆竞速激浪
    if (this.form === 'boat' && this.mode === 'sail' && now >= this.fleetCd && now >= this.boatFishUntil) {
      for (const o of planes) {
        if (o.idx <= this.idx || o.form !== 'boat' || o.mode !== 'sail' || now < o.fleetCd || now < o.boatFishUntil) continue;
        if (Math.abs(o.y - this.y) < 22 && Math.abs(o.x - this.x) < 76) {
          this.fleetCd = o.fleetCd = now + 5.0;
          this.boatBoostUntil = Math.max(this.boatBoostUntil, now + 2.1);
          o.boatBoostUntil = Math.max(o.boatBoostUntil, now + 2.1);
          this.boatRockAmp = Math.max(this.boatRockAmp, 10);
          o.boatRockAmp = Math.max(o.boatRockAmp, 10);
          this.boatWaveVel = clamp(this.boatWaveVel + this.boatDir * 220, -640, 640);
          o.boatWaveVel = clamp(o.boatWaveVel + o.boatDir * 220, -640, 640);
          spawnBurst('water_wave', (this.x + o.x) * 0.5, this.y + this.size * 0.24, { dir: 0 });
          break;
        }
      }
    }

    // 8) 折纸生态彩蛋：蝴蝶或千纸鹤掠过正在航行的乌篷船时偶发停落篷顶“搭便船同游”！
    if (this.mode === 'glide' && (this.form === 'butterfly' || this.form === 'crane') && !this.stackHost && !this.stackRider && now >= this.fleetCd && now >= this.perchCd) {
      for (const o of planes) {
        if (o === this || o.form !== 'boat' || o.mode !== 'sail' || o.stackRider || o.stackHost) continue;
        if (Math.hypot(o.x - this.x, o.y - this.y) < 58 && Math.random() < 0.25) {
          this.fleetCd = now + 9.0;
          this.attachToStack(o);
          break;
        }
      }
    }

    // 9) 双螃蟹迎头相遇对钳比武弹开
    if (this.form === 'crab' && this.mode === 'walk' && now >= this.fleetCd) {
      for (const o of planes) {
        if (o.idx <= this.idx || o.form !== 'crab' || o.mode !== 'walk' || now < o.fleetCd) continue;
        if (Math.abs(o.y - this.y) < 22 && Math.abs(o.x - this.x) < 56 && (this.x - o.x) * this.crabDir < 0) {
          this.fleetCd = o.fleetCd = now + 3.8;
          const push = this.x >= o.x ? 1 : -1;
          this.crabDir = push; o.crabDir = -push;
          this.crabBurstVel = push * 320; o.crabBurstVel = -push * 320;
          this.crabSnapUntil = now + 0.9; o.crabSnapUntil = now + 0.9;
          spawnBurst('stars', (this.x + o.x) * 0.5, this.y - 10);
          break;
        }
      }
    }
  }

  takeoff(vx, vy, bubble = '') {
    this.mode = 'glide';
    this.perch = null;
    this.stuckWinId = null;
    this.returnActive = false;
    this.bombTarget = null;
    this.bfFollow = null;
    this.perchCd = now + 9.0;
    this.corFlyUntil = now + rand(4.0, 6.8);
    this.stallAt = now;
    this.stallX = this.x;
    this.stallY = this.y;
    this.vx = vx; this.vy = vy;
    this.ang = Math.atan2(vy, vx);
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    if (this.form === 'rocket' && !(this.rocketEnd > now)) this.rocketEnd = now + 2.95;
    this.trail.length = 0;
    this.lastKey = '';
    if (bubble) showTip(this.x, this.y - 24, bubble, 1.8);
  }

  crumpleToBall(vx, vy, bubble = '', opts = {}) {
    this.mode = 'ball';
    this.perch = null;
    this.stuckWinId = null;
    this.bombTarget = null;
    this.onFire = false;
    this.ballVolleys = 0;
    this.ballForceMorph = !!opts.forceMorph;
    this.vx = vx; this.vy = vy;
    this.ballUntil = now + (opts.dur ?? (opts.forceMorph ? rand(1.15, 1.55) : rand(3.2, 4.4)));
    this.trail.length = 0;
    this.lastKey = '';
    spawnBurst('confetti', this.x, this.y, { stamp: isComic() ? L('揉团!', 'CRUMPLE!') : '' });
    if (bubble) showTip(this.x, this.y - 26, bubble, 2.0);
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
  }

  unfoldFromBall(opts = {}) {
    if (opts.restoreOriginal) {
      this.ballForceMorph = false;
    } else if (this.ballForceMorph) {
      this.refoldFromShakeBall({ inHand: false });
      return;
    }
    this.mode = 'glide';
    const nvx = (this.vx >= 0 ? 1 : -1) * rand(280, 420);
    const nvy = -rand(210, 320);
    if (!opts.restoreOriginal && isMixPref() && isAutoMorph() && now >= this.manualHoldUntil && Math.random() < 0.72) {
      const nearFloor = space && this.y > floorY(space) - 135;
      const pool = nearFloor
        ? ['frog', 'crab', 'boat', 'koi', 'fox', 'plane', 'butterfly', 'crane']
        : ['dragon', 'crane', 'butterfly', 'swallow', 'bat', 'phoenix', 'ufo', 'shuriken', 'plane'];
      if (this.autoMorphTo(pool, { vx: nvx, vy: nvy })) {
        spawnBurst('stars', this.x, this.y);
        if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
        return;
      }
    }
    this.vx = nvx;
    this.vy = nvy;
    this.ang = Math.atan2(this.vy, this.vx);
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    if (this.form === 'rocket') this.rocketEnd = now + rand(3.4, 4.4);
    this.lastKey = '';
    const ez = effectiveZone(this);
    if (ez !== 'free') {
      this.sendToZone(ez, { x: this.x, y: this.y, dir: this.wallDir });
      spawnBurst('stars', this.x, this.y);
      if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
      return;
    }
    spawnBurst('stars', this.x, this.y);
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
  }

  startLoop(dir = 1, bubble = true) {
    this.mode = 'loop';
    this.perch = null;
    this.stuckWinId = null;
    this.loopDir = dir >= 0 ? 1 : -1;
    this.loopEnd = now + 0.72;
    const spd = Math.max(540, Math.hypot(this.vx, this.vy) * 1.25);
    this.vx = Math.cos(this.ang) * spd;
    this.vy = Math.sin(this.ang) * spd;
    stats.maxSpd = Math.max(stats.maxSpd, spd);
    markStats();
    if (bubble) showTip(this.x, this.y - 24, L('360° 翻筋斗大回环！', '360° Loop-the-loop!'), 1.6);
  }

  landAsHat(capy) {
    const peerId = capy.peerId || 'capybara';
    this.mode = 'perch';
    this.perch = { kind: 'capy', peerId, capyName: capy.name };
    this.hatSize = clamp(capy.w * 0.44, 34, 52);
    this.x = capy.cx;
    this.y = capy.headY - clamp(capy.w * 0.14, 10, 18);
    this.vx = 0; this.vy = 0;
    this.perchUntil = now + rand(12, 22);
    this.bombTarget = null;
    this.trail.length = 0;
    this.lastKey = '';
    nextAutoHatAt = now + 60;
    spawnBurst('stars', this.x, this.y);
    showTip(this.x, this.y - 24, L('折成迷你将军帽戴在卡皮巴拉头上！', 'Folded into a mini origami helmet!'), 2.2);
    sendPeer(peerId, { t: 'plane_land', name: capy.name, x: Math.round(this.x), y: Math.round(this.y), note: false, noteText: '' });
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
    this.draw(true);
  }

  landButterflyOnCapy(capy) {
    const peerId = capy.peerId || 'capybara';
    this.mode = 'perch';
    this.perch = { kind: 'capy_nose', peerId, capyName: capy.name };
    this.x = capy.cx + capy.w * 0.16;
    this.y = capy.headY - capy.h * 0.04;
    this.vx = 0; this.vy = 0;
    this.perchUntil = now + rand(7, 13);
    this.lastKey = '';
    spawnBurst('hearts', this.x, this.y - 8);
    showTip(this.x, this.y - 28, L('折纸蝴蝶悄悄停在卡皮巴拉鼻尖上 ♥', 'Butterfly perched on Capybara nose ♥'), 2.2);
    sendPeer(peerId, { t: 'plane_land', name: capy.name, x: Math.round(this.x), y: Math.round(this.y), note: true, noteText: L('蝴蝶停在鼻尖上啦～', 'Butterfly on your nose~') });
    this.draw(true);
  }

  landOn(spot, x, landOpts = {}) {
    // 场景 1：飞行形态平稳降落水岸/窗口高台时顺势折成水陆系折纸
    if (!landOpts.noAutoMorph && formPref() === 'party' && ['plane', 'crane', 'butterfly'].includes(this.form) && !isRampage() && this.canAutoMorph(16)) {
      const isShore = spot.kind === 'dock' || spot.kind === 'floor';
      const isWin = spot.kind === 'win';
      if (isShore && Math.random() < 0.45) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        this.y = spot.y;
        const picked = this.autoMorphTo(['boat', 'crab', 'frog'], { onSpot: { ...spot } });
        if (picked) {
          if (this.form === 'frog') {
            this.mode = 'perch';
            this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
            this.vx = 0; this.vy = 0;
            this.frogJumpAt = now + rand(1.1, 2.0);
            this.draw(true);
          }
          return;
        }
      } else if (isWin && Math.random() < 0.40) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        this.y = spot.y;
        const winPool = (spot.r - spot.l >= 240) ? ['frog', 'crab', 'boat'] : ['frog', 'crab'];
        const picked = this.autoMorphTo(winPool, { onSpot: { ...spot } });
        if (picked) {
          if (this.form === 'frog') {
            this.mode = 'perch';
            this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
            this.vx = 0; this.vy = 0;
            this.winHopCount = 0;
            this.frogJumpAt = now + rand(1.0, 1.8);
            this.draw(true);
          }
          return;
        }
      }
    } else if (formPref() === 'plane' && this.form === 'plane' && isAutoMorph() && !isRampage() && !this.onFire && now >= this.manualHoldUntil) {
      if ((spot.kind === 'dock' || spot.kind === 'floor') && Math.random() < 0.36) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        const pick = Math.random() < 0.58 ? 'boat' : 'crab';
        this.morphTo(pick, { tempUntil: now + rand(14, 22), revertForm: 'plane', onSpot: { ...spot }, autoFold: true, silent: true });
        return;
      }
      if (spot.kind === 'win' && Math.random() < 0.28) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        this.y = spot.y;
        this.morphTo('frog', { tempUntil: now + rand(14, 20), revertForm: 'plane', autoFold: true, silent: true });
        this.mode = 'perch';
        this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
        this.vx = 0; this.vy = 0;
        this.winHopCount = 0;
        this.frogJumpAt = now + rand(0.9, 1.6);
        this.lastKey = '';
        this.draw(true);
        return;
      }
    }
    const sameWin = this.perch?.kind === 'win' && spot.kind === 'win' && this.perch.id === spot.id;
    this.winHopCount = sameWin ? (this.winHopCount + 1) : 0;
    if (Math.abs(this.vx) > 5) {
      this.tbFace = this.vx >= 0 ? 1 : -1;
      this.frogFace = this.tbFace;
    }
    this.mode = (this.form === 'boat' || this.form === 'koi') ? 'sail' : ((this.form === 'crab' || this.form === 'fox') ? 'walk' : 'perch');
    this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
    this.x = clamp(x ?? spot.x, spot.l, spot.r);
    this.y = spot.y;
    this.vx = (this.form === 'boat' || this.form === 'koi') ? this.boatDir * this.boatSpd : ((this.form === 'crab' || this.form === 'fox') ? this.crabDir * 92 : 0);
    this.vy = 0;
    this.ang = Math.abs(this.ang) > Math.PI / 2 ? Math.PI : 0;
    this.perchUntil = now + rand(3.0, 5.2) * circadianPerchMul();
    if (this.form === 'frog') this.frogJumpAt = now + rand(1.1, 2.1) * circadianPerchMul();
    this.bombTarget = null;
    this.returnActive = false;
    this.trail.length = 0;
    this.lastKey = '';
    this.draw(true);
  }

  releaseParachute(capy, gift = false) {
    stats.airdrops++;
    markStats();
    const ox = capy ? capy.cx : this.x;
    const oy = this.y + 18;
    const floorTarget = capy ? capy.headY : floorY(space);
    spawnBurst('chute', ox, oy, {
      floorY: floorTarget,
      gift,
      onHit: (hx, hy) => {
        if (gift) {
          spawnBurst('firework', hx, hy, { stamp: isComic() ? L('彩蛋!', 'GIFT!') : '' });
          showTip(hx, hy - 28, L('空投彩蛋礼盒炸出漫天折纸星！', 'Gift crate burst into origami stars!'), 2.2);
        } else {
          sendPeer('capybara', { t: 'drop_orange', x: Math.round(hx), y: Math.round(hy - 12), vx: rand(-40, 40), vy: 60 });
        }
      },
    });
    showTip(this.x, this.y - 24, gift ? L('投下彩蛋降落伞补给！', 'Dropping gift parachute!') : L('降落伞橘子补给已投放！', 'Parachute orange dropped!'), 2.0);
    if (panelOpen) drawPanel();
  }

  rollPropFail(pr, baseRate) {
    const rate = (now < this.crownUntil) ? baseRate * 0.45 : baseRate;
    return Math.random() < rate;
  }

  // 模型按生境主动挑战桌面小部件（花环靶多环接力 / 气球追击 / 双漩涡虫洞穿梭 / 风车借风）
  seekProps(dt) {
    if (!props.length || !space || this.mode !== 'glide' || this.perch?.kind === 'topbar') return;
    if (now < this.dizzyUntil || now < this.ringSnagUntil || now < this.tapHoldUntil || now < this.hoverCalmUntil) return;
    if (this.airdropTarget || this.bombTarget || this.returnActive || this.carpetMode || this.huntTargetSlot) return;
    if (this.curT > 0 && now - this.curT < 0.75) return;

    const isSky = ['plane', 'crane', 'butterfly', 'swallow', 'bat', 'dragon', 'phoenix', 'ufo', 'shuriken'].includes(this.form);
    const isHunter = ['plane', 'shuriken', 'rocket', 'dragon', 'swallow', 'phoenix'].includes(this.form);

    if (this.propGoal) {
      const targetPr = props.find(pr => pr.slot === this.propGoal.slot && pr.kind === this.propGoal.kind);
      if (!targetPr || now > this.propGoal.until || (targetPr.kind === 'balloon' && now < targetPr.respawnAt)) {
        this.propGoal = null;
      }
    }

    if (!this.propGoal && now >= this.propSeekCd) {
      const freqK = dayPhase() === 'night' ? 1.55 : 1.0;
      // 多同款花环优先挑选与上次不同的下一个花环形成空中走廊连击
      const ringPr = isSky ? (props.find(pr => pr.kind === 'ring' && pr.slot !== this.lastRingSlot && now > this.ringCd) || props.find(pr => pr.kind === 'ring' && now > this.ringCd)) : null;
      const balPr = isHunter ? props.find(pr => pr.kind === 'balloon' && now >= pr.respawnAt && now > this.ringCd) : null;
      const portPr = isSky ? props.find(pr => pr.kind === 'portal' && now > this.portalCd) : null;
      const fanPr = (this.form === 'plane' || this.form === 'crane' || this.form === 'butterfly' || this.form === 'swallow') ? props.find(pr => pr.kind === 'fan') : null;

      if (ringPr && Math.random() < 0.78) {
        this.propGoal = { slot: ringPr.slot, kind: 'ring', dir: this.x <= ringPr.x ? 1 : -1, until: now + 3.6 };
        this.propSeekCd = now + rand(3.2, 5.8) * freqK;
      } else if (balPr && Math.random() < 0.72) {
        this.propGoal = { slot: balPr.slot, kind: 'balloon', dir: this.x <= balPr.x ? 1 : -1, until: now + 3.4 };
        this.propSeekCd = now + rand(3.4, 6.2) * freqK;
      } else if (portPr && Math.random() < 0.55) {
        this.propGoal = { slot: portPr.slot, kind: 'portal', dir: this.x <= portPr.x ? 1 : -1, until: now + 3.2 };
        this.propSeekCd = now + rand(5.5, 9.2) * freqK;
      } else if (fanPr && Math.random() < 0.45) {
        this.propGoal = { slot: fanPr.slot, kind: 'fan', dir: 1, until: now + 2.8 };
        this.propSeekCd = now + rand(5.0, 8.5) * freqK;
      } else {
        this.propSeekCd = now + rand(2.4, 4.4) * freqK;
      }
    }

    if (!this.propGoal) return;
    const pr = props.find(k => k.slot === this.propGoal.slot);
    if (!pr) { this.propGoal = null; return; }

    let tx = pr.x, ty = pr.y;
    if (pr.kind === 'ring') {
      pr.targetedUntil = Math.max(pr.targetedUntil || 0, now + 0.65);
      ty = pr.y + 8;
      // 若离环心横向较远且高度落差大，先拉齐助跑高度再冲刺穿环
      if (Math.abs(this.x - pr.x) > 135 && Math.abs(this.y - ty) > 60) {
        tx = pr.x - this.propGoal.dir * 82;
      }
    } else if (pr.kind === 'fan') {
      tx = pr.x + (pr.dir === 'right' ? 75 : (pr.dir === 'left' ? -75 : 0));
      ty = pr.y + (pr.dir === 'up' ? -95 : (pr.dir === 'down' ? 95 : 0));
    }

    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const pull = this.form === 'butterfly' ? 380 : (this.form === 'crane' ? 460 : 620);
    this.vx += (dx / d) * pull * dt;
    this.vy += (dy / d) * pull * dt;
    // 临近花环中心线时平滑稳定纵向速度，让穿环轨迹利落漂亮
    if (pr.kind === 'ring' && d < 120) {
      this.vy += (ty - this.y) * 2.6 * dt;
    }
  }

  // 穿花环失败喜剧整活：连击清零 + 花环撞歪摇晃 + 卡环扑腾 / 撞框弹晕 / 撞皱揉团
  triggerRingFail(pr) {
    pr.combo = 0;
    pr.failUntil = now + 0.88;
    pr.failDir = this.vx >= 0 ? 1 : -1;
    const canSnag = ['plane', 'crane', 'butterfly', 'frog'].includes(this.form) && this.mode !== 'ball';
    const doSnag = canSnag && Math.random() < 0.42;
    pr.failTag = doSnag ? L('卡住!', 'SNAG!') : 'MISS!';
    pr.lastKey = '';
    drawProp(pr, true);
    this.propGoal = null;
    this.propSeekCd = now + rand(4.5, 7.5);
    this.dizzyUntil = now + 1.55;

    if (doSnag) {
      this.ringSnagUntil = now + 0.74;
      this.ringSnagSlot = pr.slot;
      this.ringSnagSide = this.x >= pr.x ? 1 : -1;
      this.vx = 0; this.vy = 0;
      this.x = pr.x + this.ringSnagSide * 26;
      this.y = pr.y + 10;
      this.lastKey = '';
      spawnBurst('confetti', this.x, this.y, { stamp: isComic() ? L('卡住了!', 'STUCK!') : '' });
      this.draw(true);
      return;
    }

    const pushX = (this.x >= pr.x ? 1 : -1) * Math.max(210, Math.abs(this.vx) * 0.55);
    if (this.form === 'plane' && this.mode !== 'ball') {
      if (Math.hypot(this.vx, this.vy) > 520 || Math.random() < 0.5) {
        this.crumpleToBall(pushX, -rand(160, 240));
      } else {
        this.crumpleUntil = now + 1.1;
        this.vx = pushX;
        this.vy = rand(120, 220);
        this.ang = Math.atan2(this.vy, this.vx);
        spawnBurst('confetti', pr.x, pr.y + 8, { stamp: isComic() ? L('咚!', 'BONK!') : '' });
      }
    } else if (this.form === 'shuriken') {
      this.vx = pushX * 1.3;
      this.vy = rand(-220, 260);
      this.ricochetsLeft = Math.max(1, this.ricochetsLeft - 1);
      spawnBurst('impact', pr.x, pr.y + 8, { ammo: 'slash' });
    } else if (this.form === 'rocket') {
      this.vx = pushX * 1.4;
      this.vy = -rand(140, 260);
      this.rocketEnd = Math.min(this.rocketEnd || (now + 0.55), now + 0.52);
      spawnBurst('confetti', pr.x, pr.y + 8);
    } else if (this.form === 'dragon') {
      this.dragonStuntUntil = 0;
      this.vx = pushX * 1.1;
      this.vy = rand(-160, 180);
      this.ang = Math.atan2(this.vy, this.vx);
      spawnBurst('confetti', pr.x, pr.y + 8);
    } else {
      this.vx = pushX;
      this.vy = rand(110, 210);
      spawnBurst('confetti', pr.x, pr.y + 8);
    }
    this.lastKey = '';
    this.draw(true);
  }

  tryProps(dt) {
    if (!props.length || this.perch?.kind === 'topbar') return;
    for (const pr of props) {
      // 无分支曼哈顿包围盒快筛，显著降低多小部件（<=6）与多模型（<=6）的每帧距离计算开销
      const adx = Math.abs(this.x - pr.x), ady = Math.abs(this.y - pr.y);
      if (pr.kind === 'fan') {
        if (adx > 460 || ady > 440) continue;
        const inUp = pr.dir === 'up' && adx < 88 && this.y < pr.y && pr.y - this.y < 430;
        const inDn = pr.dir === 'down' && adx < 88 && this.y > pr.y && this.y - pr.y < 430;
        const inR = pr.dir === 'right' && this.x > pr.x && this.x - pr.x < 450 && ady < 110;
        const inL = pr.dir === 'left' && this.x < pr.x && pr.x - this.x < 450 && ady < 110;
        if (inUp || inDn || inR || inL) {
          if (now >= this.fanComboCd) { this.fanComboCd = now + 1.4; this.recordPropCombo('fan', pr); }
          if (this.mode === 'glide' && this.form === 'plane' && now >= this.dizzyUntil && Math.hypot(this.x - pr.x, this.y - pr.y) < 115) {
            const against = (inR && this.vx < -220) || (inL && this.vx > 220);
            if (against && this.rollPropFail(pr, 0.25)) {
              this.dizzyUntil = now + 1.1;
              this.startLoop(inR ? 1 : -1, false);
              spawnBurst('wind', pr.x, pr.y, { dir: inR ? 1 : -1 });
              continue;
            }
          }
          if (this.mode === 'sail') {
            this.boatBoostUntil = now + 1.8;
            if (inR) this.boatDir = 1;
            if (inL) this.boatDir = -1;
            this.boatSpd = Math.min(285, this.boatSpd + 920 * dt);
            if (this.form === 'koi' && inUp) {
              this.koiLeapBoost = now + 2.2;
              this.takeoff(this.boatDir * 240, -680);
            }
          } else if (this.mode === 'walk') {
            if (inR) this.crabDir = 1;
            if (inL) this.crabDir = -1;
            if (inUp) this.takeoff(this.crabDir * 240, -480);
          } else {
            if (inUp) { this.vy -= (this.mode === 'ball' ? 2150 : 1580) * dt; this.vx += Math.sin(now * 9 + this.idx) * 24; }
            if (inDn) { this.vy += 1480 * dt; }
            if (inR) { this.vx += 1520 * dt; this.vy -= 200 * dt; }
            if (inL) { this.vx -= 1520 * dt; this.vy -= 200 * dt; }
          }
        }
      } else if (pr.kind === 'trampoline' && now > this.trampCd) {
        if (adx > 64 || ady > 58) continue;
        const dxT = adx;
        if (dxT < 56 && Math.abs(this.y - (pr.y - 6)) < 48 && this.vy >= -40) {
          this.trampCd = now + 0.55;
          const slipRate = dxT >= 36 ? 0.42 : 0.20;
          if (this.mode !== 'ball' && this.form !== 'koi' && this.rollPropFail(pr, slipRate)) {
            pr.failUntil = now + 0.68;
            pr.failDir = this.x >= pr.x ? 1 : -1;
            pr.failTag = 'SLIP!';
            pr.lastKey = '';
            drawProp(pr, true);
            this.propGoal = null;
            this.dizzyUntil = now + 1.3;
            if (['frog', 'crab', 'plane', 'fox'].includes(this.form) && Math.abs(floorY(space) - this.y) < 110) {
              this.squashToFlatPaper('trampoline_slip', 2.4);
            } else {
              this.takeoff(pr.failDir * rand(320, 460), -rand(210, 310));
              spawnBurst('confetti', pr.x, pr.y - 10);
            }
            continue;
          }
          pr.lastHit = now;
          drawProp(pr, true);
          this.recordPropCombo('trampoline', pr);
          const launchV = clamp(780 * pr.power, 720, 1220);
          if (this.mode === 'ball') {
            this.vy = -launchV;
            this.vx = clamp(this.vx * 1.12 + rand(-140, 140), -720, 720);
            this.ballUntil = Math.max(this.ballUntil, now + 3.8);
          } else {
            const pairedRing = props.find(o => o !== pr && o.kind === 'ring');
            const nextTramp = !pairedRing ? props.find(o => o !== pr && o.kind === 'trampoline') : null;
            const aimTarget = pairedRing || nextTramp;
            const aimVx = aimTarget ? clamp((aimTarget.x - this.x) * 1.25, -520, 520) : clamp(this.vx * 1.15 || rand(-240, 240), -640, 640);
            if (this.form === 'koi') this.koiLeapBoost = now + 2.4;
            this.takeoff(aimVx, -launchV);
            if (this.form === 'plane' && pr.power > 1.1) this.startLoop(this.vx >= 0 ? 1 : -1, false);
          }
          spawnBurst('stars', pr.x, pr.y - 16, { stamp: isComic() ? L('弹射!', 'BOING!') : '' });
        }
      } else if (pr.kind === 'ring' && now > this.ringCd) {
        if (adx > 64 || ady > 68) continue;
        const distR = Math.hypot(this.x - pr.x, this.y - (pr.y + 8));
        if (distR < 54) {
          this.ringCd = now + 0.78;
          // 创意生态彩蛋：「鲤鱼跃龙门」——折纸锦鲤腾空穿过花环靶圈，当场折纸化龙并加冕皇冠！
          if (this.form === 'koi' && this.mode === 'glide') {
            pr.combo += 3;
            pr.lastHit = now;
            pr.failUntil = 0;
            stats.ringScore += 60;
            stats.bestCombo = Math.max(stats.bestCombo, pr.combo);
            ecoState.koiEvolutions++;
            markStats();
            drawProp(pr, true);
            spawnBurst('firework', pr.x, pr.y);
            spawnBurst('lotus', pr.x, pr.y);
            this.refoldFromShakeBall({ forceForm: 'dragon', crown: true, dur: 0.56 });
            if (panelOpen) drawPanel();
            continue;
          }
          const failRate = distR >= 36 ? 0.42 : 0.22;
          if (this.rollPropFail(pr, failRate)) {
            this.triggerRingFail(pr);
            continue;
          }
          this.propGoal = null;
          this.propSeekCd = now + rand(2.6, 5.0);
          const diffRingRelay = (this.lastRingSlot && this.lastRingSlot !== pr.slot && now - this.lastPropAt <= 4.5) ? 1 : 0;
          this.lastRingSlot = pr.slot;
          const relayBonus = ((planes.length >= 2 && now - lastFleetRingHitAt < 2.6) ? 1 : 0) + diffRingRelay;
          lastFleetRingHitAt = now;
          const bonus = ((this.form === 'shuriken' || this.form === 'dragon' || this.form === 'phoenix') ? 2 : 1) + relayBonus;
          pr.combo = (now - pr.lastHit < 8.0) ? pr.combo + bonus : bonus;
          pr.lastHit = now;
          pr.failUntil = 0;
          stats.ringScore += pr.combo * 10;
          stats.bestCombo = Math.max(stats.bestCombo, pr.combo);
          markStats();
          drawProp(pr, true);
          this.recordPropCombo('ring', pr);
          if (diffRingRelay) { this.crownUntil = Math.max(this.crownUntil, now + 15.0); this.lastKey = ''; }
          spawnBurst(diffRingRelay ? 'firework' : 'stars', pr.x, pr.y + 8, { stamp: isComic() ? `x${pr.combo}!` : '' });
          if (on('capy', '1')) {
            const ringMsg = { t: 'ring_bullseye', x: Math.round(pr.x), y: Math.round(pr.y), combo: pr.combo, ball: this.mode === 'ball' };
            sendPeer('capybara', ringMsg);
            broadcastGenericPeers(ringMsg);
          }
          if (panelOpen) drawPanel();
        }
      } else if (pr.kind === 'balloon' && now >= pr.respawnAt && now > this.ringCd) {
        if (adx > 58 || ady > 58) continue;
        const distB = Math.hypot(this.x - pr.x, this.y - (pr.y + 4));
        if (distB < 48) {
          this.ringCd = now + 0.70;
          const canMissBal = !(this.form === 'shuriken' || this.onFire || this.form === 'swallow');
          if (canMissBal && this.rollPropFail(pr, distB >= 34 ? 0.38 : 0.24)) {
            const dodgeDir = this.vx >= 0 ? 1 : -1;
            pr.failUntil = now + 0.90;
            pr.failDir = dodgeDir;
            pr.failTag = 'BOING!';
            pr.x = clamp(pr.x + dodgeDir * 72, 80, space.w - 80);
            pr.lastKey = '';
            drawProp(pr, true);
            this.propGoal = null;
            this.dizzyUntil = now + 1.25;
            this.vx = -dodgeDir * Math.max(240, Math.abs(this.vx) * 0.65);
            this.vy = -rand(120, 220);
            this.ang = Math.atan2(this.vy, this.vx);
            spawnBurst('confetti', pr.x, pr.y);
            this.lastKey = '';
            this.draw(true);
            continue;
          }
          this.propGoal = null;
          const bonus = (this.form === 'shuriken' || this.form === 'rocket' || this.form === 'dragon' || this.form === 'phoenix') ? 2 : 1;
          pr.combo += bonus;
          pr.lastHit = now;
          pr.failUntil = 0;
          stats.ringScore += 15 * bonus;
          stats.bestCombo = Math.max(stats.bestCombo, pr.combo);
          markStats();
          this.recordPropCombo('balloon', pr);
          spawnBurst('firework', pr.x, pr.y, { stamp: isComic() ? L('爆星!', 'POP!') : '' });
          pr.respawnAt = now + 1.4;
          pr.x = clamp(rand(space.w * 0.16, space.w * 0.84), 80, space.w - 80);
          pr.baseY = clamp(rand(barTop(space) + 100, floorY(space) - 170), barTop(space) + 95, floorY(space) - 150);
          pr.y = pr.baseY;
          pr.lastKey = '';
          if (isCompositePropsMode()) drawCompositeProps(true);
          else setLayer(pr.slot, null);
          if (panelOpen) drawPanel();
        }
      } else if (pr.kind === 'portal' && now > this.portalCd) {
        if (adx > 52 || ady > 52) continue;
        if (Math.hypot(this.x - pr.x, this.y - pr.y) < 44) {
          this.portalCd = now + 1.25;
          this.propGoal = null;
          if (this.mode !== 'ball' && this.rollPropFail(pr, 0.20)) {
            pr.failUntil = now + 0.78;
            pr.failTag = 'DIZZY!';
            pr.lastKey = '';
            drawProp(pr, true);
            const spitDir = this.x >= pr.x ? 1 : -1;
            this.dizzyUntil = now + 1.5;
            this.crumpleToBall(spitDir * rand(380, 540), -rand(260, 380));
            spawnBurst('warp', pr.x, pr.y);
            continue;
          }
          spawnBurst('warp', pr.x, pr.y);
          // 多漩涡虫洞配对直连：场上 >= 2 个漩涡时直接从下一个漩涡中心喷射跃迁而出！
          const portals = props.filter(o => o.kind === 'portal');
          const curPIdx = portals.indexOf(pr);
          const exitPortal = portals.length >= 2 ? portals[(curPIdx + 1) % portals.length] : null;
          const outX = exitPortal ? exitPortal.x : (pr.x < space.w * 0.5 ? space.w - 90 : 90);
          const outY = exitPortal ? exitPortal.y : clamp(space.h - pr.y, barTop(space) + 84, floorY(space) - 104);
          const dirX = exitPortal ? (this.vx >= 0 ? 1 : -1) : (outX > space.w * 0.5 ? -1 : 1);
          const boost = clamp(Math.hypot(this.vx, this.vy) * 1.38, 760, MODEL_SPEC[this.model].maxV);
          this.x = outX + dirX * 26; this.y = outY;
          this.vx = dirX * boost * 0.94;
          this.vy = rand(-180, 120);
          this.ang = Math.atan2(this.vy, this.vx);
          this.trail.length = 0;
          this.dragonTrail.length = 0;
          this.dragonSpine.length = 0;
          if (isAutoMorph() && this.mode !== 'ball' && Math.random() < 0.68) {
            const nextF = any(['dragon', 'butterfly', 'crane', 'swallow', 'phoenix', 'ufo', 'shuriken', 'rocket', 'plane']);
            this.morphTo(nextF, {
              vx: this.vx, vy: this.vy, silent: true, autoFold: true,
              tempUntil: formPref() === 'plane' && nextF !== 'plane' ? now + 12 : 0,
              revertForm: formPref() === 'plane' ? 'plane' : '',
            });
          }
          this.recordPropCombo('portal', exitPortal || pr);
          spawnBurst('warp', outX, outY, { stamp: isComic() ? L('虫洞!', 'WARP!') : '' });
          if (isChaos() && ['plane', 'shuriken', 'rocket', 'dragon', 'phoenix'].includes(this.form)) {
            const bx = clamp(outX + dirX * rand(320, 560), 60, space.w - 60);
            const by = clamp(outY + rand(-60, 80), barTop(space) + 60, floorY(space) - 60);
            this.bombTarget = { x: bx, y: by, winId: findWinAt(bx, by), tMax: now + 1.2 };
          }
        }
      }
    }
  }

  tryCapybaraLink(dt) {
    if (!on('capy', '1')) return false;
    const topCapy = capyPeers.filter(c => c.isTop);
    if (!topCapy.length) return this.tryGenericPeerLink(dt);

    if (this.airdropTarget && this.mode === 'glide' && (!this.airdropTarget.peerId || this.airdropTarget.peerId === 'capybara')) {
      const c = topCapy.find(k => k.name === this.airdropTarget.name) ?? topCapy[0];
      const tx = c ? c.cx : this.airdropTarget.x;
      const ty = Math.max(barTop(space) + 52, (c ? c.headY : this.airdropTarget.y) - 145);
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 46) {
        this.releaseParachute(c, !!this.airdropTarget.gift);
        this.airdropTarget = null;
      } else {
        this.vx += (dx / d) * 1550 * dt;
        this.vy += (dy / d) * 1550 * dt;
      }
      return false;
    }

    // 1) 折纸游龙靠近卡皮巴拉：盘旋祈福下 2 颗新鲜橘子雨！
    if (this.form === 'dragon' && this.mode === 'glide' && now > this.dragonRainCd) {
      const targetC = topCapy.find(c => Math.abs(this.x - c.cx) < 110 && this.y < c.headY - 20 && c.headY - this.y < 240);
      if (targetC) {
        this.dragonRainCd = now + 14;
        stats.airdrops += 2; markStats();
        sendPeer('capybara', { t: 'drop_orange', x: Math.round(targetC.cx - 24), y: Math.round(this.y + 10), vx: -35, vy: 50 });
        sendPeer('capybara', { t: 'drop_orange', x: Math.round(targetC.cx + 24), y: Math.round(this.y + 10), vx: 35, vy: 50 });
        spawnBurst('firework', targetC.cx, this.y);
        showTip(this.x, this.y - 32, L('折纸游龙盘旋祈福！给卡皮巴拉下橘子雨 🍊', 'Origami Dragon showered oranges! 🍊'), 2.3);
      }
    }

    // 2) 帆船载橘子靠岸自动投喂卡皮巴拉！
    if (this.form === 'boat' && this.mode === 'sail' && now > this.boatOrangeCd) {
      const nearC = topCapy.find(c => Math.abs(c.footY - this.y) < 110 && Math.abs(c.cx - this.x) < 360);
      if (nearC) {
        if (!this.boatHasOrange) {
          this.boatHasOrange = true;
          this.boatDir = nearC.cx >= this.x ? 1 : -1;
          this.lastKey = '';
        } else if (Math.abs(nearC.cx - this.x) < 62) {
          this.boatHasOrange = false;
          this.boatOrangeCd = now + 14;
          this.lastKey = '';
          stats.airdrops++; markStats();
          sendPeer('capybara', { t: 'drop_orange', x: Math.round(nearC.cx), y: Math.round(nearC.headY - 24), vx: this.boatDir * 40, vy: -90 });
          spawnBurst('hearts', nearC.cx, nearC.headY - 12);
          showTip(this.x, this.y - 30, L('帆船靠岸给卡皮巴拉卸下新鲜橘子！', 'Sailboat delivered an orange to Capybara!'), 2.1);
        }
      }
    }

    // 3) 折纸螃蟹横行遇到卡皮巴拉：停下举钳咔嚓打招呼冒星星！
    if (this.form === 'crab' && this.mode === 'walk' && now > this.capyBonkCd) {
      const nearC = topCapy.find(c => Math.abs(c.footY - this.y) < 85 && Math.abs(c.cx - this.x) < 72);
      if (nearC) {
        this.capyBonkCd = now + 6.0;
        this.crabSnapUntil = now + 1.1;
        this.crabDir = this.x < nearC.cx ? -1 : 1;
        spawnBurst('stars', (this.x + nearC.cx) / 2, nearC.headY);
        sendPeer('capybara', { t: 'origami_act', form: 'crab', act: 'crab_snip', name: nearC.name, x: Math.round(this.x), y: Math.round(this.y), dir: this.crabDir });
        return false;
      }
    }

    // 4) 旋风手里剑高速飞近卡皮巴拉：触发「护友急刹旋停」迸星花折返，绝不误撞！
    if (this.form === 'shuriken' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearC = topCapy.find(c => Math.hypot(this.x - c.cx, this.y - c.headY) < c.w * 0.72 + 24);
      if (nearC) {
        this.capyBonkCd = now + 2.2;
        this.vx = (this.x >= nearC.cx ? 1 : -1) * Math.max(520, Math.abs(this.vx) * 0.85);
        this.vy = -Math.max(240, Math.abs(this.vy) * 0.7);
        this.ricochetsLeft = Math.max(this.ricochetsLeft, 2);
        spawnBurst('stars', (this.x + nearC.cx) / 2, nearC.headY - 10);
        sendPeer('capybara', { t: 'origami_act', form: 'shuriken', act: 'shuriken_spin', name: nearC.name, x: Math.round(this.x), y: Math.round(this.y) });
        return true;
      }
    }

    // 5) 纸火箭在卡皮巴拉身旁升空：同步广播礼花围观
    if (this.form === 'rocket' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearC = topCapy.find(c => Math.hypot(this.x - c.cx, this.y - c.headY) < 220);
      if (nearC) {
        this.capyBonkCd = now + 5.0;
        sendPeer('capybara', { t: 'origami_act', form: 'rocket', act: 'rocket_launch', name: nearC.name, x: Math.round(this.x), y: Math.round(this.y) });
      }
    }

    // 6) 千纸鹤低空经过卡皮巴拉身旁：有概率轻轻落在一旁 56px 处折翼陪伴
    if (this.form === 'crane' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearC = topCapy.find(c => Math.abs(this.x - c.cx) < 120 && Math.abs(this.y - c.headY) < 95);
      if (nearC) {
        this.capyBonkCd = now + 7.5;
        spawnBurst('hearts', nearC.cx, nearC.headY - 14);
        sendPeer('capybara', { t: 'origami_act', form: 'crane', act: 'crane_bless', name: nearC.name, x: Math.round(nearC.cx), y: Math.round(nearC.headY) });
        if (Math.random() < 0.35 && space) {
          const sx = clamp(nearC.cx + (this.x >= nearC.cx ? 58 : -58), 44, space.w - 44);
          this.landOn({ kind: 'floor', x: sx, y: clamp(nearC.footY - this.size * 0.26, barTop(space) + 60, floorY(space) - this.size * 0.26), l: 44, r: space.w - 44 }, sx);
          return true;
        }
        return false;
      }
    }

    if (this.form === 'plane' && this.model === 'bomber' && this.mode === 'glide' && now > this.nextBombAt && !isChaos()) {
      for (const c of topCapy) {
        if (Math.abs(this.x - c.cx) < 40 && this.y < c.headY - 70 && c.headY - this.y < 290) {
          this.releaseParachute(c, false);
          this.nextBombAt = now + rand(12, 20);
          break;
        }
      }
    }

    const spd = Math.hypot(this.vx, this.vy);
    for (const c of topCapy) {
      if (Math.abs(this.x - c.cx) < c.w * 0.44 && Math.abs(this.y - c.headY) < c.h * 0.38) {
        if (this.mode === 'ball' && now > this.capyBonkCd) {
          this.capyBonkCd = now + 0.55;
          this.ballUntil = Math.max(this.ballUntil, now + 3.5);
          this.vy = -Math.max(360, Math.abs(this.vy) * 0.88);
          this.vx = (this.x >= c.cx ? 1 : -1) * Math.max(300, Math.abs(this.vx) * 0.85);
          sendPeer('capybara', { t: 'bonk', name: c.name, x: Math.round(c.cx), y: Math.round(c.headY), vx: Math.round(this.vx), vy: Math.round(this.vy), fire: false, ball: true });
          return true;
        }
        // 4) 折纸蝴蝶温柔降落卡皮巴拉鼻尖扇翅冒爱心！
        if (this.form === 'butterfly' && this.mode === 'glide' && now > this.capyBonkCd && Math.random() < 0.25) {
          this.capyBonkCd = now + 15;
          this.landButterflyOnCapy(c);
          return true;
        }
        // 5) 跳跳蛙把卡皮巴拉当鞍马玩「跳山羊」！
        if (this.form === 'frog' && this.mode === 'glide' && this.vy > 0 && now > this.capyBonkCd) {
          this.capyBonkCd = now + 4.0;
          this.vy = -rand(560, 700);
          this.vx = (this.vx >= 0 ? 1 : -1) * rand(280, 420);
          spawnBurst('stars', c.cx, c.headY - 6);
          showTip(c.cx, c.headY - 34, L('呱！借卡皮巴拉背玩跳山羊～', 'Ribbit! Leapfrog over Capybara~'), 2.0);
          sendPeer('capybara', { t: 'bonk', name: c.name, x: Math.round(c.cx), y: Math.round(c.headY), vx: Math.round(this.vx * 0.3), vy: -180, fire: false, ball: false });
          return true;
        }
        // 6) 千纸鹤掠过卡皮巴拉头顶温柔撒折纸爱心
        if (this.form === 'crane' && this.mode === 'glide' && now > this.capyBonkCd) {
          this.capyBonkCd = now + 5.0;
          spawnBurst('hearts', c.cx, c.headY - 14);
          showTip(c.cx, c.headY - 30, L('千纸鹤给卡皮巴拉撒折纸爱心～', 'Crane sprinkled origami hearts~'), 1.9);
          return false;
        }
        if (this.form === 'plane' && this.mode === 'glide' && !isChaos() && !this.onFire && spd < 190 && this.vy > 15 && now >= nextAutoHatAt && Math.random() < 0.05) {
          this.landAsHat(c);
          return true;
        }
        if (this.mode === 'glide' && spd > 420 && now > this.capyBonkCd) {
          this.capyBonkCd = now + 1.6;
          this.vy = -Math.max(240, Math.abs(this.vy) * 0.65);
          spawnBurst('stars', c.cx, c.headY, { stamp: isComic() ? L('通场!', 'WHOOSH!') : '' });
          sendPeer('capybara', { t: 'bonk', name: c.name, x: Math.round(c.cx), y: Math.round(c.headY), vx: Math.round(this.vx), vy: Math.round(this.vy), fire: this.onFire, ball: false });
          return true;
        }
      }
    }
    return this.tryGenericPeerLink(dt);
  }

  // 面向任意第三方 layer 桌宠插件的通用物理互动与协议广播（无其他插件时零开销）
  tryGenericPeerLink(dt) {
    if (!on('capy', '1')) return false;
    const topPeers = otherPeers.filter(o => o.isTop);

    if (this.airdropTarget && this.mode === 'glide' && this.airdropTarget.peerId && this.airdropTarget.peerId !== 'capybara') {
      const o = topPeers.find(k => k.peerId === this.airdropTarget.peerId && (!this.airdropTarget.name || k.name === this.airdropTarget.name)) ?? topPeers.find(k => k.peerId === this.airdropTarget.peerId);
      const tx = o ? o.cx : this.airdropTarget.x;
      const ty = Math.max(barTop(space) + 52, (o ? o.headY : this.airdropTarget.y) - 145);
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 46) {
        const pid = this.airdropTarget.peerId;
        const pname = o?.name ?? this.airdropTarget.name ?? '';
        this.releaseParachute(o ?? { cx: tx, headY: ty + 145 }, true);
        sendPeer(pid, { t: 'airdrop_gift', name: pname, x: Math.round(tx), y: Math.round(o ? o.headY : ty + 145) });
        this.airdropTarget = null;
      } else {
        this.vx += (dx / d) * 1550 * dt;
        this.vy += (dy / d) * 1550 * dt;
      }
      return false;
    }
    if (!topPeers.length) return false;

    if (this.form === 'crab' && this.mode === 'walk' && now > this.capyBonkCd) {
      const nearO = topPeers.find(o => Math.abs(o.footY - this.y) < 85 && Math.abs(o.cx - this.x) < 72);
      if (nearO) {
        this.capyBonkCd = now + 6.0;
        this.crabSnapUntil = now + 1.1;
        this.crabDir = this.x < nearO.cx ? -1 : 1;
        spawnBurst('stars', (this.x + nearO.cx) / 2, nearO.headY);
        sendPeer(nearO.peerId, { t: 'origami_act', form: 'crab', act: 'crab_snip', name: nearO.name, x: Math.round(this.x), y: Math.round(this.y), dir: this.crabDir });
        return false;
      }
    }

    if (this.form === 'shuriken' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearO = topPeers.find(o => Math.hypot(this.x - o.cx, this.y - o.headY) < o.w * 0.72 + 24);
      if (nearO) {
        this.capyBonkCd = now + 2.2;
        this.vx = (this.x >= nearO.cx ? 1 : -1) * Math.max(520, Math.abs(this.vx) * 0.85);
        this.vy = -Math.max(240, Math.abs(this.vy) * 0.7);
        this.ricochetsLeft = Math.max(this.ricochetsLeft, 2);
        spawnBurst('stars', (this.x + nearO.cx) / 2, nearO.headY - 10);
        sendPeer(nearO.peerId, { t: 'origami_act', form: 'shuriken', act: 'shuriken_spin', name: nearO.name, x: Math.round(this.x), y: Math.round(this.y) });
        return true;
      }
    }

    if (this.form === 'rocket' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearO = topPeers.find(o => Math.hypot(this.x - o.cx, this.y - o.headY) < 220);
      if (nearO) {
        this.capyBonkCd = now + 5.0;
        sendPeer(nearO.peerId, { t: 'origami_act', form: 'rocket', act: 'rocket_launch', name: nearO.name, x: Math.round(this.x), y: Math.round(this.y) });
      }
    }

    if (this.form === 'crane' && this.mode === 'glide' && now > this.capyBonkCd) {
      const nearO = topPeers.find(o => Math.abs(this.x - o.cx) < 120 && Math.abs(this.y - o.headY) < 95);
      if (nearO) {
        this.capyBonkCd = now + 7.5;
        spawnBurst('hearts', nearO.cx, nearO.headY - 14);
        sendPeer(nearO.peerId, { t: 'origami_act', form: 'crane', act: 'crane_bless', name: nearO.name, x: Math.round(nearO.cx), y: Math.round(nearO.headY) });
        return false;
      }
    }

    const spd = Math.hypot(this.vx, this.vy);
    for (const o of topPeers) {
      if (Math.abs(this.x - o.cx) < o.w * 0.44 && Math.abs(this.y - o.headY) < o.h * 0.38) {
        if (this.mode === 'ball' && now > this.capyBonkCd) {
          this.capyBonkCd = now + 0.55;
          this.ballUntil = Math.max(this.ballUntil, now + 3.5);
          this.vy = -Math.max(360, Math.abs(this.vy) * 0.88);
          this.vx = (this.x >= o.cx ? 1 : -1) * Math.max(300, Math.abs(this.vx) * 0.85);
          sendPeer(o.peerId, { t: 'bonk', name: o.name, x: Math.round(o.cx), y: Math.round(o.headY), vx: Math.round(this.vx), vy: Math.round(this.vy), fire: false, ball: true });
          return true;
        }
        if (this.form === 'butterfly' && this.mode === 'glide' && now > this.capyBonkCd && Math.random() < 0.25) {
          this.capyBonkCd = now + 15;
          this.landButterflyOnCapy(o);
          return true;
        }
        if (this.form === 'frog' && this.mode === 'glide' && this.vy > 0 && now > this.capyBonkCd) {
          this.capyBonkCd = now + 4.0;
          this.vy = -rand(560, 700);
          this.vx = (this.vx >= 0 ? 1 : -1) * rand(280, 420);
          spawnBurst('stars', o.cx, o.headY - 6);
          sendPeer(o.peerId, { t: 'bonk', name: o.name, x: Math.round(o.cx), y: Math.round(o.headY), vx: Math.round(this.vx * 0.3), vy: -180, fire: false, ball: false });
          return true;
        }
        if (this.mode === 'glide' && spd > 420 && now > this.capyBonkCd) {
          this.capyBonkCd = now + 1.6;
          this.vy = -Math.max(240, Math.abs(this.vy) * 0.65);
          spawnBurst('stars', o.cx, o.headY, { stamp: isComic() ? L('通场!', 'WHOOSH!') : '' });
          sendPeer(o.peerId, { t: 'bonk', name: o.name, x: Math.round(o.cx), y: Math.round(o.headY), vx: Math.round(this.vx), vy: Math.round(this.vy), fire: this.onFire, ball: false });
          return true;
        }
      }
    }
    return false;
  }

  slamWindowSurface(winId, ix, iy) {
    const spd = Math.hypot(this.vx, this.vy);
    const heavy = isHeavyChaos();
    const ammo = this.form === 'shuriken' ? 'slash' : (this.form === 'rocket' ? 'scorch' : resolveAmmoKind(this.onFire));
    const power = clamp((spd - 400) / 1300 + (this.onFire || this.form === 'rocket' ? 0.52 : 0.28) + (heavy ? 0.25 : 0), 0.35, 1.65);
    addScar(winId, ix, iy, power, this.onFire || this.form === 'rocket', ammo);
    if (heavy) {
      if (winId !== 'screen' && Math.random() < 0.55) {
        addScar(winId, ix + rand(-26, 26), iy + rand(-18, 18), 0.7, false, Math.random() < 0.65 ? 'tape' : 'bite');
      }
      if ((this.onFire || spd > 1850) && Math.random() < 0.38) {
        spawnBurst('impact', ix, iy, { fire: true, ammo });
        this.destroyAndRespawn('ash', '', 2.7, 3.9);
        return;
      }
    }
    spawnBurst(this.form === 'rocket' ? 'firework' : 'impact', ix, iy, { fire: this.onFire || this.form === 'rocket', ammo });
    if (this.form === 'shuriken') {
      this.vx = -this.vx * 0.92;
      this.vy = -this.vy * 0.92;
      return;
    }
    if (this.form === 'plane' && now >= this.stuckCd && (this.model === 'dart' || ammo === 'rip' || spd >= 1050) && !this.onFire && Math.random() < 0.45) {
      this.mode = 'stuck';
      this.stuckWinId = winId;
      this.stuckUntil = now + 0.65;
      this.stuckCd = now + 6.0;
      this.stuckBaseAng = Math.atan2(this.vy, this.vx);
      this.x = ix - Math.cos(this.stuckBaseAng) * (this.size * 0.14);
      this.y = iy - Math.sin(this.stuckBaseAng) * (this.size * 0.14);
      this.vx = 0; this.vy = 0;
      return;
    }
    this.crumpleUntil = now + 0.45;
    this.vx = -this.vx * 0.42 + rand(-180, 180);
    this.vy = -Math.max(220, Math.abs(this.vy) * 0.48);
    this.ang = Math.atan2(this.vy, this.vx);
  }

  recordBounce() {
    this.bounceTimes.push(now);
    while (this.bounceTimes.length && now - this.bounceTimes[0] > 0.95) this.bounceTimes.shift();
    if (this.bounceTimes.length >= 3 && space) {
      this.bounceTimes.length = 0;
      this.passThroughUntil = now + 1.5;
      const cx = space.w * 0.5, cy = barTop(space) + (floorY(space) - barTop(space)) * 0.48;
      const dx = cx - this.x, dy = cy - this.y, d = Math.hypot(dx, dy) || 1;
      const escSpd = this.form === 'shuriken' ? 620 : 390;
      this.vx = (dx / d) * escSpd;
      this.vy = (dy / d) * escSpd;
      this.ang = Math.atan2(this.vy, this.vx);
      return true;
    }
    return false;
  }

  handleEdgeImpact(hitKind, winId, ix, iy, nx, ny) {
    if (this.recordBounce()) return 'escape';
    const spd = Math.hypot(this.vx, this.vy);
    const spec = MODEL_SPEC[this.model];
    const chaos = isChaos(), heavy = isHeavyChaos();
    const canChaosHit = now >= this.chaosHitCd;
    const canFx = now >= this.impactFxCd;
    const ammo = this.form === 'shuriken' ? 'slash' : (this.form === 'rocket' ? 'scorch' : resolveAmmoKind(this.onFire));
    const power = clamp((spd - 380) / 1350 + (heavy ? 0.22 : 0), 0.25, 1.55);

    // 速度正比弹性挤压形变：任意撞边反弹（spd >= 180）触发阻尼弹簧挤压回弹！
    if (spd >= 180) {
      const amp = clamp((spd - 160) / 1300, 0.08, 0.50);
      this.impactSquashAt = now;
      this.impactSquashAmp = amp;
      this.impactSquashDur = 0.22 + amp * 0.24;
      this.lastKey = '';
    }

    // 超高速撞边创意变身（纸飞机 spd >= 1180、冷却 5s、auto_morph 开启）
    if (this.form === 'plane' && spd >= 1180 && now >= this.impactMorphCd && on('auto_morph', '1')) {
      const dot0 = this.vx * nx + this.vy * ny;
      const rvx = dot0 < 0 ? (this.vx - 2 * dot0 * nx) * 0.68 : this.vx;
      const rvy = dot0 < 0 ? (this.vy - 2 * dot0 * ny) * 0.68 : this.vy;
      const normRatio = Math.abs(this.vx * nx + this.vy * ny) / (spd || 1);
      if (normRatio > 0.76) {
        // 正面高速猛撞墙 -> 揉成高速旋转弹跳纸团，弹跳数下后三段折纸随机重折！
        this.impactMorphCd = now + 5.0;
        if (chaos && canChaosHit) { this.chaosHitCd = now + 0.85; addScar(winId, ix, iy, power, this.onFire, ammo); }
        const bvx = Math.abs(rvx) < 160 ? (nx !== 0 ? nx * 360 : (this.vx >= 0 ? 1 : -1) * 260) : rvx;
        const bvy = Math.abs(rvy) < 160 ? (ny !== 0 ? ny * 340 : -280) : rvy;
        this.crumpleToBall(bvx, bvy, L('啪！高速撞墙揉成纸团！', 'SMASH! Crumpled into a paper ball!'), { forceMorph: true });
        return 'morph';
      }
      if (normRatio < 0.45 && spd >= 1240) {
        // 高速锐角擦边 -> 迸火花闪光，直接折成高速双影旋风手里剑连续反弹！
        this.impactMorphCd = now + 5.0;
        if (chaos && canChaosHit) { this.chaosHitCd = now + 0.85; addScar(winId, ix, iy, Math.max(0.55, power), false, 'slash'); }
        spawnBurst('impact', ix, iy, { ammo: 'slash', speed: spd });
        const sSpd = clamp(spd * 0.92, 980, 1850);
        const sAng = Math.atan2(rvy || (ny * 260), rvx || (nx * 260));
        this.morphTo('shuriken', { vx: Math.cos(sAng) * sSpd, vy: Math.sin(sAng) * sSpd, autoFold: true, silent: true });
        this.shurikenCloneUntil = now + 3.2;
        this.ricochetsLeft = 5;
        return 'morph';
      }
      if (spd >= 1280 || rvy < -220) {
        // 其余超高速斜向反弹 -> 触发音爆火花环，折成喷火加速的冲天小火箭！
        this.impactMorphCd = now + 5.0;
        if (chaos && canChaosHit) { this.chaosHitCd = now + 0.85; addScar(winId, ix, iy, power, true, 'scorch'); }
        spawnBurst('firework', ix, iy, { fire: true, speed: spd });
        const rSpd = clamp(spd * 0.85, 860, 1550);
        const rAng = Math.atan2(Math.min(rvy, -240), rvx || (nx * 300));
        this.morphTo('rocket', { vx: Math.cos(rAng) * rSpd, vy: Math.sin(rAng) * rSpd, autoFold: true, silent: true });
        this.onFire = true;
        this.fireUntil = now + 3.4;
        this.rocketEnd = now + 2.4;
        return 'morph';
      }
    }

    if (this.form === 'shuriken') {
      if (this.ricochetsLeft > 0) this.ricochetsLeft--;
      else if (hitKind === 'wall' || hitKind === 'bar' || hitKind === 'floor' || hitKind === 'dock') this.ricochetsLeft = 2;
      if (chaos && spd >= 320 && canChaosHit) {
        this.chaosHitCd = now + 0.85;
        addScar(winId, ix, iy, Math.max(0.45, power), false, 'slash');
      }
      if (canFx) {
        this.impactFxCd = now + 0.45;
        spawnBurst('impact', ix, iy, { ammo: 'slash', speed: spd });
      }
      const dot = this.vx * nx + this.vy * ny;
      if (dot < 0) { this.vx = (this.vx - 2 * dot * nx) * 0.94; this.vy = (this.vy - 2 * dot * ny) * 0.94; }
      // 杜绝手里剑贴顶栏/贴底边低角擦地打滑：保证清晰的法向与切向反弹初速
      if (ny !== 0) {
        if (Math.abs(this.vy) < 240) this.vy = ny * rand(250, 340);
        if (Math.abs(this.vx) < 220) this.vx = (this.vx >= 0 ? 1 : -1) * rand(260, 380);
      }
      if (nx !== 0) {
        if (Math.abs(this.vx) < 260) this.vx = nx * rand(280, 380);
        if (Math.abs(this.vy) < 160) this.vy = (this.vy >= 0 ? 1 : -1) * rand(180, 280);
      }
      this.ang = Math.atan2(this.vy, this.vx);
      return 'bounce';
    }

    if (this.form === 'plane' && chaos && (spd >= spec.pierce || this.onFire) && (hitKind === 'bar' || hitKind === 'win_top') && this.model === 'dart') {
      if (canChaosHit) {
        this.chaosHitCd = now + 0.85;
        addScar(winId, ix, iy, power + 0.35, this.onFire, ammo);
      }
      if (canFx) { this.impactFxCd = now + 0.45; spawnBurst('pierce', ix, iy, { fire: this.onFire, ammo, speed: spd }); }
      this.vx *= 0.86; this.vy *= 0.86;
      return 'pierce';
    }
    if (chaos && (spd >= 540 || this.onFire || this.form === 'rocket')) {
      if (canChaosHit) {
        this.chaosHitCd = now + 0.85;
        addScar(winId, ix, iy, power, this.onFire || this.form === 'rocket', ammo);
        if (heavy && winId !== 'screen' && Math.random() < 0.45) addScar(winId, ix, iy, 0.65, false, 'tape');
      }
      if (canFx) {
        this.impactFxCd = now + 0.45;
        spawnBurst(this.form === 'rocket' ? 'firework' : 'impact', ix, iy, { fire: this.onFire || this.form === 'rocket', ammo, speed: spd });
      }
      if (this.form === 'plane' && now >= this.stuckCd && (this.model === 'dart' || spd >= 920) && hitKind !== 'floor' && !this.onFire && Math.random() < 0.4) {
        this.mode = 'stuck';
        this.stuckWinId = winId;
        this.stuckUntil = now + 0.65;
        this.stuckCd = now + 6.0;
        this.stuckBaseAng = Math.atan2(this.vy, this.vx);
        this.x = ix - Math.cos(this.stuckBaseAng) * (this.size * 0.14);
        this.y = iy - Math.sin(this.stuckBaseAng) * (this.size * 0.14);
        this.vx = 0; this.vy = 0;
        return 'stuck';
      }
      this.crumpleUntil = now + 0.4;
    } else if (spd >= 420 && canFx) {
      this.impactFxCd = now + 0.45;
      spawnBurst('impact', ix, iy, { fire: this.onFire, ammo, speed: spd });
      this.crumpleUntil = now + 0.35;
    }
    const dot = this.vx * nx + this.vy * ny;
    if (dot < 0) { this.vx = (this.vx - 2 * dot * nx) * 0.58; this.vy = (this.vy - 2 * dot * ny) * 0.58; }
    this.ang = Math.atan2(this.vy, this.vx);
    return 'bounce';
  }

  notifyFrogLeap() {
    if (!on('capy', '1')) return;
    if (capyPeers.length) {
      const nearC = capyPeers.find(c => Math.hypot(c.cx - this.x, c.footY - this.y) < 360);
      if (nearC) {
        sendPeer('capybara', {
          t: 'frog_leap', name: nearC.name,
          x: Math.round(this.x), y: Math.round(this.y),
          vx: Math.round(this.vx), vy: Math.round(this.vy),
          face: this.frogFace,
        });
      }
    }
    if (otherPeers.length) {
      const nearO = otherPeers.find(o => Math.hypot(o.cx - this.x, o.footY - this.y) < 360);
      if (nearO) {
        sendPeer(nearO.peerId, {
          t: 'frog_leap', name: nearO.name,
          x: Math.round(this.x), y: Math.round(this.y),
          vx: Math.round(this.vx), vy: Math.round(this.vy),
          face: this.frogFace,
        });
      }
    }
  }

  frogLeapNow(customVx = null, customVy = null) {
    if (!space) return;
    const top = barTop(space), floor = floorY(space);
    if (customVx !== null && customVy !== null) {
      this.frogFace = customVx >= 0 ? 1 : -1;
      this.mode = 'glide';
      this.perch = null;
      this.y = Math.min(this.y, floor - this.size * 0.38);
      this.vx = customVx;
      this.vy = customVy;
      this.ang = Math.atan2(this.vy, this.vx);
      this.lastKey = '';
      this.notifyFrogLeap();
      return;
    }

    const effZ = effectiveZone(this);
    if (effZ === 'dock') {
      const surf = getBottomDockSurface(this.size);
      if (surf) {
        const span = Math.max(24, surf.r - surf.l);
        const minHop = Math.min(72, span * 0.45);
        const hopD = Math.min(Math.max(85, span * 0.55), 220);
        let tx = clamp(this.x + this.frogFace * rand(minHop, hopD), surf.l, surf.r);
        if (Math.abs(tx - this.x) < minHop * 0.72 && span >= 54) {
          this.frogFace *= -1;
          tx = clamp(this.x + this.frogFace * rand(minHop, hopD), surf.l, surf.r);
        }
        const dx = tx - this.x;
        this.frogFace = dx >= 0 ? 1 : -1;
        this.mode = 'glide'; this.perch = null;
        const flyT = 0.52;
        this.vx = clamp(dx / flyT, -360, 360);
        if (Math.abs(this.vx) < 135 && span >= 64) this.vx = this.frogFace * 155;
        this.vy = -rand(320, 410);
        this.ang = Math.atan2(this.vy, this.vx);
        this.lastKey = '';
        this.notifyFrogLeap();
        return;
      }
    }
    if (effZ === 'win') {
      const spots = listExposedWinSpots(this.size);
      if (spots.length) {
        const curSpot = spots.find(s => s.id === this.perch?.id) ?? spots[0];
        const dst = curSpot;
        const dstSpan = Math.max(24, dst.r - dst.l);
        const minHop = Math.min(78, dstSpan * 0.45);
        let tx = clamp(this.x + this.frogFace * rand(minHop, Math.max(minHop + 20, 185)), dst.l + 8, dst.r - 8);
        if (Math.abs(tx - this.x) < minHop * 0.72 && dstSpan >= 60) {
          this.frogFace *= -1;
          tx = clamp(this.x + this.frogFace * rand(minHop, Math.max(minHop + 20, 185)), dst.l + 8, dst.r - 8);
        }
        const dx = tx - this.x;
        this.frogFace = dx >= 0 ? 1 : -1;
        this.mode = 'glide'; this.perch = null;
        this.vx = clamp(dx * 1.65, -340, 340);
        if (Math.abs(this.vx) < 140 && dstSpan >= 64) this.vx = this.frogFace * 160;
        this.vy = -rand(320, 405);
        this.ang = Math.atan2(this.vy, this.vx);
        this.lastKey = '';
        this.notifyFrogLeap();
        return;
      }
    }
    if (effZ === 'bottom') {
      const half = this.size * 0.36;
      let tx = clamp(this.x + this.frogFace * rand(120, 250), half + 16, space.w - half - 16);
      if (Math.abs(tx - this.x) < 76) {
        this.frogFace *= -1;
        tx = clamp(this.x + this.frogFace * rand(120, 250), half + 16, space.w - half - 16);
      }
      const dx = tx - this.x;
      this.frogFace = dx >= 0 ? 1 : -1;
      this.mode = 'glide'; this.perch = null;
      this.vx = clamp(dx * 1.55, -390, 390);
      if (Math.abs(this.vx) < 165) this.vx = this.frogFace * 190;
      this.vy = -rand(320, 420);
      this.ang = Math.atan2(this.vy, this.vx);
      this.lastKey = '';
      this.notifyFrogLeap();
      return;
    }

    if (this.perch?.kind === 'win' && (this.y < top + 210 || this.winHopCount >= 2)) {
      this.ignoreWinId = this.perch.id;
      this.ignoreWinUntil = now + 0.9;
      this.winHopCount = 0;
      const outDir = this.x < space.w * 0.5 ? 1 : -1;
      this.frogFace = outDir;
      this.mode = 'glide'; this.perch = null;
      this.vx = outDir * rand(240, 360);
      this.vy = -rand(220, 310);
      this.ang = Math.atan2(this.vy, this.vx);
      this.lastKey = '';
      this.notifyFrogLeap();
      return;
    }

    let targetX = this.x + this.frogFace * rand(140, 290);
    let targetY = this.y - rand(90, 210);
    // 场上有弹簧跳板或低空花环靶时，青蛙主动朝机关蹦去挑战！
    let aimedProp = false;
    if (now >= this.propSeekCd && props.length) {
      const trampPr = props.find(pr => pr.kind === 'trampoline' && Math.abs(pr.x - this.x) < 460 && Math.abs(pr.y - this.y) < 180);
      const lowRing = props.find(pr => pr.kind === 'ring' && pr.y > floor - 320 && Math.abs(pr.x - this.x) < 260);
      if (trampPr && Math.random() < 0.72) {
        targetX = clamp(trampPr.x + rand(-24, 24), 60, space.w - 60);
        targetY = trampPr.y - 14;
        this.propSeekCd = now + rand(2.5, 4.5);
        aimedProp = true;
      } else if (lowRing && Math.random() < 0.55) {
        targetX = clamp(lowRing.x, 60, space.w - 60);
        targetY = lowRing.y;
        this.propSeekCd = now + rand(3.5, 5.5);
        aimedProp = true;
      }
    }
    if (!aimedProp) {
      const cands = [];
      for (const entry of winField.entries) {
        const wn = entry.w;
        if (Math.abs(wn.y - this.y) >= 340) continue;
        const segs = exposedWinPerchSegments(wn, entry.idx, this.size * 0.36);
        if (segs.length) cands.push({ wn, seg: any(segs) });
      }
      if (cands.length && Math.random() < 0.65) {
        const pick = any(cands);
        targetX = clamp(rand(pick.seg[0], pick.seg[1]), 60, space.w - 60);
        targetY = pick.wn.y - this.size * 0.22;
      }
    }
    const dx = targetX - this.x;
    this.frogFace = dx >= 0 ? 1 : -1;
    this.mode = 'glide';
    this.perch = null;
    this.vx = clamp(dx * 1.45, -520, 520);
    if (Math.abs(this.vx) < 130) this.vx = this.frogFace * rand(180, 280);
    this.vy = -clamp(Math.max(460, Math.abs(targetY - this.y) * 2.2 + 320), 460, 820);
    this.ang = Math.atan2(this.vy, this.vx);
    this.lastKey = '';
    // 双青蛙追逐竞跳接力：唤起附近同平台伙伴 0.18s 后跟跳！
    if (planes.length >= 2) {
      for (const o of planes) {
        if (o === this || o.form !== 'frog' || o.mode !== 'perch' || now < o.fleetCd) continue;
        if (Math.abs(o.y - this.y) < 32 && Math.abs(o.x - this.x) < 260 && Math.random() < 0.65) {
          o.fleetCd = now + 4.2;
          o.frogFace = this.frogFace;
          o.frogJumpAt = Math.min(o.frogJumpAt, now + 0.18);
          break;
        }
      }
    }
    this.notifyFrogLeap();
  }

  rocketFirework() {
    if (formPref() === 'rocket') {
      showTip(this.x, this.y - 26, L('高空折纸礼花绽放！稍等折出下一枚火箭…', 'Origami firework! Folding next rocket…'), 2.1);
      this.destroyAndRespawn('firework', L('礼花!', 'BOOM!'), 2.6, 3.6);
    } else if (formPref() === 'party' && !this.revertForm) {
      spawnBurst('firework', this.x, this.y, { stamp: isComic() ? L('礼花!', 'BOOM!') : '' });
      if (!this.autoMorphTo(['butterfly', 'crane', 'plane'], { vx: rand(-260, 260), vy: -110 })) {
        this.morphTo('butterfly', { vx: rand(-260, 260), vy: -110, autoFold: true, silent: true });
      }
    } else {
      spawnBurst('firework', this.x, this.y, { stamp: isComic() ? L('礼花!', 'BOOM!') : '' });
      this.morphTo(this.revertForm || 'plane', { vx: rand(-320, 320), vy: -140, autoFold: true, silent: true });
      showTip(this.x, this.y - 28, L('穿云礼花绽放！折回纸飞机飘落～', 'Firework bloom! Gliding back~'), 2.0);
    }
  }

  tick(dt) {
    if (!space || space.full) return 1000;
    const top = barTop(space), floor = floorY(space), half = this.size * 0.36;

    // 销毁留白重生冷却：完全隐藏且极低唤醒，零消耗！
    if (this.mode === 'respawn') {
      if (now >= this.respawnAt) {
        this.finishRespawn();
        return motionMs();
      }
      return Math.min(680, Math.max(80, Math.round((this.respawnAt - now) * 1000)));
    }

    if (this.mode === 'aim') {
      const d = this.drag;
      if (!d) { this.mode = 'glide'; clearAimLayer(this.slot); return motionMs(); }
      // 摇晃揉成纸团后在手里稍停顿 0.32s（或满 0.55s）-> 直接在指尖播放折纸动画变身为随机新模型！
      if (d.crumpledInHand && d.shakeMorph) {
        const sinceCrumple = now - (d.crumpledAt || d.startT);
        const sinceShake = now - (d.lastShakeMoveAt || d.crumpledAt || d.startT);
        if (sinceShake >= 0.32 || sinceCrumple >= 0.55) {
          this.refoldFromShakeBall({ inHand: true, holdX: d.curX, holdY: d.curY });
          return motionMs(true);
        }
        this.draw(true);
        return motionMs(true);
      }
      // 统一点击/长按分层等待态（press_pending）：短点绝不弹白手套，原地长按满阈值才优雅升级为蓄力或白手套抓持！
      if (d.kind === 'press_pending' && (d.maxDisp || 0) < CLICK_DRAG_PX) {
        const elapsedMs = holdElapsedMs(d);
        const isEdge = d.prevPerch?.kind === 'topbar' || d.prevPerch?.kind === 'wall' || d.prevPerch?.kind === 'side_dock';
        if (!isEdge && !d.carryStack && (this.form === 'frog' || this.form === 'shuriken' || this.form === 'rocket')) {
          if (elapsedMs >= CHARGE_START_MS) {
            d.chargeStartT = now;
            this.perch = null;
            if (this.form === 'frog') {
              d.kind = 'frog_press';
              drawFrogCharge(this);
            } else if (this.form === 'shuriken') {
              d.kind = 'spin_charge';
              d.aimAng = this.ang;
              drawShurikenCharge(this);
            } else {
              d.kind = 'rocket_charge';
              d.aimAng = -Math.PI / 2;
              this.ang = d.aimAng;
              drawRocketCharge(this);
            }
            this.draw(true);
            return motionMs(true);
          }
        } else if (elapsedMs >= HOLD_GLOVE_MS) {
          promoteToGloveCarry(this, d, d.curX, d.curY);
          this.impactSquashAt = now;
          this.impactSquashAmp = 0.14;
          this.impactSquashDur = 0.20;
          this.draw(true);
          return motionMs(true);
        }
        this.draw(false);
        return motionMs(true);
      }
      // 纸飞机混合模式原地长按 >= 320ms 且期间最大位移 < 12px（且未锁定弹弓）-> 自动切白手套自由全屏拖动
      if (d.kind === 'plane' && !d.slingshot && !d.slingshotLocked && throwMode() === 'hybrid' && holdElapsedMs(d) >= HOLD_GLOVE_MS && (d.maxDisp || 0) < CLICK_DRAG_PX) {
        promoteToGloveCarry(this, d, d.curX, d.curY);
        this.draw(true);
        return motionMs(true);
      }
      if (d.kind === 'frog_press') {
        const ch = frogPressCharge(this);
        this.frogFace = ch.dir;
        drawFrogCharge(this);
        this.draw(true);
      } else if (d.kind === 'spin_charge') {
        const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.08, 1);
        this.shurikenSpin = 420 + pct * 2100;
        drawShurikenCharge(this);
        this.draw(true);
      } else if (d.kind === 'rocket_charge') {
        const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.08, 1);
        this.ang = d.aimAng ?? (-Math.PI / 2);
        if (pct > 0.72) {
          this.onFire = true;
          this.fireUntil = Math.max(this.fireUntil || 0, now + 4.0);
        }
        drawRocketCharge(this);
        this.draw(true);
      } else if (d.kind === 'glove_carry') {
        clearAimLayer(this.slot);
        d.swingDeg = (d.swingDeg || 0) * Math.exp(-dt * 10);
        if (this.form === 'dragon') this.updateDragonSpine(dt);
        const folding = this.morphFoldDur > 0 && now < this.morphFoldStart + this.morphFoldDur;
        this.draw(this.form === 'dragon' || folding || Math.abs(d.swingDeg) > 0.8);
      } else if (d.kind === 'plane' && d.slingshot) {
        drawAim(this);
      }
      return motionMs(true);
    }

    // 三段式折纸重折动画态（纸团展开方纸 → 谷折合拢成坯 → 弹性变身随机新模型）
    if (this.mode === 'refold') {
      const prog = clamp((now - this.refoldStart) / Math.max(0.18, this.refoldDur || 0.56), 0, 1);
      this.x = clamp(this.x + this.vx * dt, half, space.w - half);
      this.y = clamp(this.y + (this.vy + Math.sin(now * 10) * 14) * dt, top + half * 0.6, floor - half);
      this.vx *= Math.exp(-dt * 4.5);
      this.vy *= Math.exp(-dt * 4.5);
      if (prog >= 1) {
        const dst = this.refoldTo || any(FORMS.filter(f => f !== this.form));
        const giveCrown = !!this.refoldCrown;
        this.refoldStart = 0; this.refoldDur = 0; this.refoldTo = ''; this.refoldCrown = false;
        this.morphTo(dst, { manual: true, silent: true });
        if (giveCrown) this.crownUntil = Math.max(this.crownUntil, now + 12.0);
        spawnBurst('stars', this.x, this.y, { stamp: isComic() ? FORM_SHORT[dst]() : '' });
        this.draw(true);
        return motionMs(true);
      }
      this.draw(true);
      return 28;
    }

    // 叠叠乐骑手态：紧密跟随底座并附带弹性摇摆，底座若消失/起飞过猛自动安全解绑
    if (this.mode === 'stack' && this.stackHost) {
      const host = this.stackHost;
      const root = this.stackRoot();
      if (!host || host.mode === 'respawn' || host.mode === 'ball' || host.mode === 'flat' || (host.mode === 'aim' && !host.drag?.carryStack)) {
        this.detachFromStack();
        this.takeoff(rand(-220, 220), -rand(200, 320));
        return motionMs(true);
      }
      this.syncStackPos();
      if (this.form === 'dragon') this.updateDragonSpine(dt);
      this.draw(false);
      const rootStill = root.perch?.kind === 'topbar' ? root.tbState === 'rest'
        : ((root.perch?.kind === 'wall' || root.perch?.kind === 'side_dock') ? root.swState === 'rest' : (root.mode === 'perch' && root.form !== 'frog'));
      return rootStill ? 180 : motionMs(true);
    }

    // 折纸编队大巡游（自由态：中屏星莲圆舞环；固定态：所属栏位内波浪接力巡游，绝不越界打扰）
    if (this.paradeUntil > 0 && this.mode !== 'aim') {
      if (now >= this.paradeUntil) {
        const wasCircle = this.paradeMode === 'circle';
        this.paradeUntil = 0;
        this.paradeMode = '';
        spawnBurst('lotus', this.x, this.y);
        if (wasCircle) {
          const outA = Math.atan2(this.y - (top + (floor - top) * 0.44), this.x - space.w * 0.5);
          this.takeoff(Math.cos(outA) * rand(280, 380), Math.sin(outA) * rand(220, 320) - 60);
        }
        return motionMs(true);
      }
      if (this.paradeMode === 'circle' && effectiveZone(this) === 'free') {
        const cx = space.w * 0.5 + Math.cos(now * 0.9) * Math.min(120, space.w * 0.08);
        const cy = top + (floor - top) * 0.44 + Math.sin(now * 1.1) * 34;
        const R = clamp(Math.min(space.w, floor - top) * 0.22, 120, 215);
        const slotA = now * 2.35 + (this.idx / Math.max(1, planes.length)) * Math.PI * 2;
        const tx = cx + Math.cos(slotA) * R;
        const ty = cy + Math.sin(slotA) * R * 0.72;
        this.mode = 'glide'; this.perch = null;
        this.vx = clamp((tx - this.x) * 7.5 - Math.sin(slotA) * 260, -680, 680);
        this.vy = clamp((ty - this.y) * 7.5 + Math.cos(slotA) * 190, -560, 560);
        this.x = clamp(this.x + this.vx * dt, half, space.w - half);
        this.y = clamp(this.y + this.vy * dt, top + half, floor - half);
        this.ang = Math.atan2(this.vy, this.vx);
        this.frogFace = this.vx >= 0 ? 1 : -1;
        this.crabDir = this.frogFace;
        this.boatDir = this.frogFace;
        if (this.form === 'dragon') this.updateDragonSpine(dt);
        this.pushTrail();
        this.draw(false);
        return motionMs(true);
      }
    }

    const effZone = effectiveZone(this);

    // 顶栏灵动引擎（15 模型差异化巡游/抛物线小跳/倒挂微摆/风火轮滚动/迷你垂钓/扫光，整段净空自由漫步+跨隙换段，活跃期满帧、停稳期 0 FPS 零重绘）
    if (effZone === 'topbar') {
      const anchor = pickTopBarAnchor(this.idx, this.pinnedBarX);
      const effSzTb = clamp(Math.round(this.size * 0.58), 40, 56);
      const barBot = (space.bar && !space.bar.low) ? (space.bar.y + space.bar.h) : 28;
      const safeMinY = Math.round(effSzTb * 0.44);
      const barMinY = this.form === 'bat'
        ? Math.max(Math.round(effSzTb * 0.36), barBot - 6)
        : Math.max(space.bar && !space.bar.low ? (space.bar.y + 3) : 6, safeMinY);
      const barMaxY = this.form === 'bat'
        ? (barBot + Math.round(effSzTb * 0.44))
        : Math.max(space.bar && !space.bar.low ? (space.bar.y + space.bar.h + 12) : (anchor.y + 16), safeMinY + 18);
      const allSegs = anchor.segs?.length ? anchor.segs : [[anchor.l, anchor.r]];
      let safeL = this.perch?.kind === 'topbar' && Number.isFinite(this.perch.l) ? this.perch.l : anchor.l;
      let safeR = this.perch?.kind === 'topbar' && Number.isFinite(this.perch.r) ? this.perch.r : anchor.r;
      const matchSeg = allSegs.find(([a, b]) => this.x >= a - 12 && this.x <= b + 12);
      if (matchSeg) { safeL = matchSeg[0] + 18; safeR = Math.max(safeL, matchSeg[1] - 18); }
      else { safeL = anchor.l; safeR = Math.max(anchor.l, anchor.r); }
      const rawBaseY = this.form === 'bat'
        ? (this.tbState === 'move' ? (barBot + Math.round(effSzTb * 0.12)) : (barBot + Math.round(effSzTb * 0.28)))
        : Math.max(anchor.y, safeMinY + (this.form === 'frog' ? 7 : 3));
      const baseY = clamp(rawBaseY, barMinY, barMaxY);
      const liv = livelyMul();

      if (this.perch?.kind !== 'topbar') {
        this.mode = 'perch';
        this.perch = { kind: 'topbar', l: safeL, r: safeR, y: baseY, onBar: anchor.onBar };
        this.vx = 0; this.vy = 0;
        this.batHang = this.form === 'bat';
        this.tbState = 'move';
        const span = Math.max(0, safeR - safeL);
        const dir = (this.x - safeL > safeR - this.x) ? -1 : 1;
        this.tbTargetX = span >= 28 ? clamp(this.x + dir * Math.min(180, Math.max(54, span * 0.45)), safeL, safeR) : anchor.x;
        this.tbUntil = now + rand(1.6, 2.8) / clamp(liv, 0.75, 1.35);
        this.tbNextAt = 0;
        this.tbHopDur = 0;
        this.tbFace = this.tbTargetX >= this.x ? 1 : -1;
        this.lastKey = '';
      } else {
        this.perch.l = safeL; this.perch.r = safeR; this.perch.y = baseY; this.perch.onBar = anchor.onBar;
        if (Number.isFinite(this.tbTargetX)) {
          const wideL = allSegs[0][0] + 18, wideR = allSegs[allSegs.length - 1][1] - 18;
          this.tbTargetX = clamp(this.tbTargetX, Math.min(safeL, wideL), Math.max(safeR, wideR));
        }
      }

      // 鼠标静止停留礼让（防挡顶栏图标或文字）
      if (isDodgeOn() && this.hoverEnterAt > 0 && now - this.hoverEnterAt >= 0.52 && this.tbState === 'rest') {
        this.tryDodgeCursor(this.hoverLastX, this.hoverLastY);
      }

      // 若顶栏上有许愿星，主动唤醒并冲去抢星！
      const barStar = activeLuckyStars().find(s => s.zone === 'topbar');
      if (barStar) {
        this.tbState = 'move';
        this.tbTargetX = clamp(barStar.wx, allSegs[0][0] + 18, allSegs[allSegs.length - 1][1] - 18);
        this.tbFace = this.tbTargetX >= this.x ? 1 : -1;
        this.tbUntil = Math.max(this.tbUntil, now + 1.2);
        this.tbNextAt = 0;
      }

      // 顶栏巡游波浪编队模式
      if (this.paradeUntil > now && this.paradeMode === 'zone') {
        this.tbState = 'move';
        const wideL = allSegs[0][0] + 22, wideR = Math.max(wideL + 40, allSegs[allSegs.length - 1][1] - 22);
        const waveT = (Math.sin(now * 2.2 + this.idx * 0.65) + 1) * 0.5;
        this.tbTargetX = wideL + (wideR - wideL) * waveT;
        this.tbUntil = this.paradeUntil;
      }

      // 顶栏 9 款连续巡航形态永不 0 速死冻；6 款停走/栖息形态自然过渡
      const isContinuousTb = CONTINUOUS_FORMS.has(this.form) && !(this.form === 'boat' && now < this.boatFishUntil);
      if (isContinuousTb && this.tbState === 'rest') {
        this.tbState = 'move';
        this.tbNextAt = 0;
      }

      if (this.tbState === 'rest') {
        if (now >= this.tbNextAt) {
          this.tbMoveCount++;
          const span = safeR - safeL;
          const canCrossGap = allSegs.length >= 2 && this.tbMoveCount % 3 === 0 && (SKY_FORMS.includes(this.form) || this.form === 'dragon' || this.form === 'phoenix' || this.form === 'ufo' || this.form === 'frog');
          const wantMove = (span >= 28 || canCrossGap) && Math.random() < clamp(0.78 * liv, 0.62, 0.92);
          if (wantMove) {
            this.tbState = 'move';
            let tx;
            if (canCrossGap) {
              const otherSegs = allSegs.filter(([a, b]) => !(this.x >= a - 12 && this.x <= b + 12));
              const dstSeg = otherSegs.length ? any(otherSegs) : any(allSegs);
              tx = rand(dstSeg[0] + 22, Math.max(dstSeg[0] + 22, dstSeg[1] - 22));
            } else {
              const step = clamp(rand(68, Math.max(108, span * 0.72)), 52, Math.max(68, span));
              const dir = (this.x - safeL < 46) ? 1 : ((safeR - this.x < 46) ? -1 : (this.tbFace || (Math.random() < 0.5 ? 1 : -1)));
              tx = clamp(this.x + dir * step, safeL, safeR);
              if (Math.abs(tx - this.x) < 46 && span >= 60) {
                tx = this.x < (safeL + safeR) * 0.5 ? (safeR - 6) : (safeL + 6);
              }
            }
            this.tbTargetX = tx;
            this.tbFace = tx >= this.x ? 1 : -1;
            this.tbUntil = now + rand(1.6, 3.0) / clamp(liv, 0.7, 1.35);
            if (this.form === 'frog') {
              this.tbHopStartX = this.x;
              this.tbHopStartAt = now;
              const hopSpan = clamp(tx - this.x, -110, 110);
              this.tbHopTargetX = clamp(this.x + hopSpan, safeL, safeR);
              this.tbHopDur = clamp(Math.abs(this.tbHopTargetX - this.x) / 145, 0.34, 0.62);
            }
          } else {
            this.tbState = 'emote';
            this.tbUntil = now + rand(1.2, 2.0);
            if (this.form === 'crab') this.crabDanceUntil = now + 1.8;
            else if (this.form === 'fox') this.foxTailFanUntil = now + 1.9;
            else if (this.form === 'bat') this.sonicUntil = now + 1.2;
            else if (this.form === 'crane') this.craneBlessUntil = now + 2.0;
          }
          this.lastKey = '';
          this.draw(false);
          return motionMs(true);
        }
        // 停稳期保持原位呼吸（不跳改坐标）
        this.x = clamp(this.x, safeL, safeR);
        this.y += (baseY - this.y) * Math.min(1, dt * 10);
        this.vx = 0; this.vy = 0;
        this.draw(false);
        return 220;
      }

      // 顶栏 15 模型专属满帧活跃期
      const phaseRate = this.form === 'frog' ? 10.5 : (this.form === 'butterfly' ? 9.2 : (this.form === 'crab' || this.form === 'fox' ? 8.8 : 6.4));
      this.tbHopPhase += dt * phaseRate;
      const isFlyer = SKY_FORMS.includes(this.form) || this.form === 'phoenix' || this.form === 'ufo' || this.form === 'dragon' || this.form === 'rocket';
      let bobY = 0;
      const wideL = allSegs[0][0] + 18, wideR = allSegs[allSegs.length - 1][1] - 18;

      if (this.tbState === 'move') {
        const tx = clamp(Number.isFinite(this.tbTargetX) ? this.tbTargetX : anchor.x, wideL, wideR);
        const dxB = tx - this.x;
        if (this.form === 'frog') {
          // 跳跳蛙：真实抛物线分段小跳（保证单跳距离 >= 52px，绝不原地干跳）
          if (!(this.tbHopDur > 0)) {
            let dirF = dxB >= 0 ? 1 : -1;
            if (Math.abs(dxB) < 48 && (wideR - wideL) >= 72) {
              dirF = (this.x - wideL > wideR - this.x) ? -1 : 1;
              this.tbTargetX = clamp(this.x + dirF * rand(72, Math.min(165, wideR - wideL)), wideL, wideR);
            }
            const hopSpan = clamp((this.tbTargetX - this.x), -115, 115);
            this.tbHopStartX = this.x;
            this.tbHopStartAt = now;
            this.tbHopTargetX = clamp(this.x + hopSpan, wideL, wideR);
            this.tbHopDur = clamp(Math.abs(this.tbHopTargetX - this.x) / 145, 0.30, 0.56);
          }
          const ht = clamp((now - this.tbHopStartAt) / Math.max(0.18, this.tbHopDur), 0, 1);
          const hopDst = Number.isFinite(this.tbHopTargetX) ? this.tbHopTargetX : tx;
          const prevFrogX = this.x;
          this.x = clamp(this.tbHopStartX + (hopDst - this.tbHopStartX) * ht, wideL, wideR);
          this.vx = (this.x - prevFrogX) / Math.max(0.008, dt);
          this.vy = (ht < 0.5 ? -1 : 1) * 90;
          bobY = -Math.sin(ht * Math.PI) * 9.5;
          this.tbFace = (hopDst - this.tbHopStartX) >= 0 ? 1 : -1;
          if (ht >= 1) {
            this.tbHopDur = 0;
            this.tbHopTargetX = NaN;
            if (Math.abs(tx - this.x) > 42) {
              const nextSpan = clamp(tx - this.x, -115, 115);
              this.tbHopStartX = this.x;
              this.tbHopStartAt = now;
              this.tbHopTargetX = clamp(this.x + nextSpan, wideL, wideR);
              this.tbHopDur = clamp(Math.abs(this.tbHopTargetX - this.x) / 145, 0.28, 0.54);
            }
          }
        } else {
          const maxSpd = (this.form === 'shuriken' || this.form === 'swallow' || this.form === 'rocket') ? 190
            : (isFlyer ? 148 : (this.form === 'fox' || this.form === 'crab' ? 112 : 94));
          const vxB = Math.abs(dxB) > 2.5 ? clamp(dxB * 3.4, -maxSpd, maxSpd) : 0;
          this.x = clamp(this.x + vxB * dt, wideL, wideR);
          this.vx = vxB;
          this.vy = 0;
          if (Math.abs(vxB) > 4) this.tbFace = vxB >= 0 ? 1 : -1;
          if (this.form === 'bat') bobY = Math.sin(this.tbHopPhase * 0.85) * 3.4 + 2;
          else if (this.form === 'butterfly') bobY = Math.sin(this.tbHopPhase * 1.15) * 5.2;
          else if (this.form === 'koi') bobY = -Math.max(0, Math.sin(this.tbHopPhase * 0.7)) * 6.5;
          else if (this.form === 'fox') bobY = -Math.abs(Math.sin(this.tbHopPhase)) * 4.8;
          else if (this.form === 'crab' || this.form === 'shuriken') bobY = -Math.abs(Math.sin(this.tbHopPhase * 1.2)) * 2.0;
          else if (this.form === 'boat') bobY = Math.sin(this.tbHopPhase * 0.65) * 2.0;
          else bobY = Math.sin(this.tbHopPhase) * 3.8;
        }
        const desAngTb = this.tbFace >= 0 ? 0 : Math.PI;
        this.ang = this.form === 'dragon' ? wrapPi(this.ang + clamp(wrapPi(desAngTb - this.ang), -11 * dt, 11 * dt)) : desAngTb;
        this.frogFace = this.tbFace;
        this.crabDir = this.tbFace;
        this.boatDir = this.tbFace;
      } else {
        this.vx = 0; this.vy = 0;
        const desAngTb = this.tbFace >= 0 ? 0 : Math.PI;
        this.ang = this.form === 'dragon' ? wrapPi(this.ang + clamp(wrapPi(desAngTb - this.ang), -11 * dt, 11 * dt)) : desAngTb;
        this.frogFace = this.tbFace;
        this.crabDir = this.tbFace;
        this.boatDir = this.tbFace;
        if (this.form === 'bat') bobY = Math.sin(this.tbHopPhase * 0.8) * 3.0 + 2;
        else if (this.form === 'frog' || this.form === 'fox') bobY = -Math.abs(Math.sin(this.tbHopPhase * 0.9)) * 4.5;
        else if (this.form === 'boat') bobY = Math.sin(this.tbHopPhase * 0.55) * 1.8;
        else bobY = Math.sin(this.tbHopPhase * 1.05) * 3.2;
      }
      this.y = clamp(baseY + bobY, barMinY, barMaxY);

      if (planes.length >= 2 && now >= this.tbGreetCd) {
        for (const o of planes) {
          if (o === this || o.perch?.kind !== 'topbar' || now < o.tbGreetCd) continue;
          if (Math.abs(o.x - this.x) < 56) {
            this.tbGreetCd = o.tbGreetCd = now + 7.5;
            if (!CONTINUOUS_FORMS.has(this.form)) { this.tbState = 'emote'; this.tbUntil = now + 1.2; }
            if (!CONTINUOUS_FORMS.has(o.form)) { o.tbState = 'emote'; o.tbUntil = now + 1.2; }
            this.tbFace = o.x >= this.x ? 1 : -1;
            o.tbFace = -this.tbFace;
            this.ang = this.tbFace >= 0 ? 0 : Math.PI;
            o.ang = o.tbFace >= 0 ? 0 : Math.PI;
            spawnBurst('hearts', (this.x + o.x) * 0.5, this.y);
            break;
          }
        }
      }

      const clampedTx = clamp(Number.isFinite(this.tbTargetX) ? this.tbTargetX : anchor.x, wideL, wideR);
      const reached = this.tbState !== 'move' || Math.abs(clampedTx - this.x) <= 5.0;
      if (this.paradeUntil <= now && ((now >= this.tbUntil && reached) || (isContinuousTb && reached) || now >= this.tbUntil + 1.6)) {
        if (this.form === 'shuriken' && this.tbState === 'move') spawnBurst('stars', this.x, this.y);
        if (isContinuousTb) {
          // 连续巡航系：丝滑换向接着游弋，绝不停顿死冻！
          this.tbState = 'move';
          this.tbMoveCount++;
          const nextDir = (this.x - wideL < 48) ? 1 : ((wideR - this.x < 48) ? -1 : -this.tbFace);
          const spanAll = Math.max(40, wideR - wideL);
          let nextX = clamp(this.x + nextDir * rand(Math.min(110, spanAll * 0.45), Math.min(340, spanAll * 0.85)), wideL, wideR);
          if (Math.abs(nextX - this.x) < 42 && spanAll >= 70) nextX = this.x < (wideL + wideR) * 0.5 ? wideR : wideL;
          this.tbTargetX = nextX;
          this.tbFace = nextX >= this.x ? 1 : -1;
          this.tbUntil = now + rand(1.8, 3.2) / clamp(liv, 0.75, 1.35);
          if (this.form === 'plane' && Math.random() < 0.22) this.tbRollUntil = now + 0.75;
          else if (this.form === 'ufo' && Math.random() < 0.25) this.tbUfoScanUntil = now + 1.6;
          else if (this.form === 'dragon' && Math.random() < 0.25) this.dragonPearlShowUntil = now + 1.8;
          else if (this.form === 'phoenix' && Math.random() < 0.25) this.phoenixHaloUntil = now + 1.8;
          else if (this.form === 'boat' && Math.random() < 0.14) this.boatFishUntil = now + 2.6;
          if (this.form === 'dragon') this.updateDragonSpine(dt);
          this.draw(false);
          return motionMs(true);
        }
        this.tbState = 'rest';
        this.tbHopDur = 0;
        this.tbHopTargetX = NaN;
        this.vx = 0; this.vy = 0;
        const restSeg = allSegs.find(([a, b]) => this.x >= a - 12 && this.x <= b + 12);
        if (restSeg) {
          this.perch.l = restSeg[0] + 18;
          this.perch.r = Math.max(this.perch.l, restSeg[1] - 18);
        }
        this.x = clamp(this.x, this.perch.l, this.perch.r);
        this.tbNextAt = now + rand(0.95, 2.0) / liv;
        this.lastKey = '';
        this.draw(false);
        return 220;
      }
      if (this.form === 'dragon') this.updateDragonSpine(dt);
      this.draw(false);
      return motionMs(true);
    }

    // 侧栏 Dock 与左右屏边垂直灵动引擎（15 模型精确贴边 + 9 款连续巡航永不断颈死冻 + 6 款自然走停栖息）
    const isSideDockMode = effZone === 'dock' && space.dock && space.dock.pos !== 0;
    const isWallMode = effZone === 'wall' || isSideDockMode || this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock';
    if (isWallMode) {
      if (effZone === 'free' && this.freeWallUntil > 0 && now >= this.freeWallUntil) {
        const wd = this.wallDir || -1;
        this.freeWallUntil = 0;
        this.perch = null;
        this.batHang = false;
        this.x = clamp(this.x - wd * 18, half, space.w - half);
        this.takeoff(-wd * rand(240, 360), -rand(160, 280));
        return motionMs(true);
      }
      const useSideDock = isSideDockMode || this.perch?.kind === 'side_dock';
      const dir = useSideDock && space.dock && space.dock.pos !== 0 ? (space.dock.pos === 1 ? -1 : 1) : (this.wallDir < 0 ? -1 : 1);
      const m = computeSideWallMetrics(dir, this.size, useSideDock);
      const liv = livelyMul();
      this.wallDir = m.dir;

      if (this.perch?.kind !== m.kind) {
        this.mode = 'perch';
        this.perch = { kind: m.kind, dir: m.dir, x: m.baseX, minY: m.minY, maxY: m.maxY };
        this.x = m.baseX;
        this.y = clamp(this.y, m.minY, m.maxY);
        this.vx = 0; this.vy = 0;
        this.swState = 'move';
        const spanY = Math.max(32, m.maxY - m.minY);
        const dirY = (this.y - m.minY > m.maxY - this.y) ? -1 : 1;
        this.swTargetY = clamp(this.y + dirY * Math.min(200, Math.max(85, spanY * 0.45)), m.minY, m.maxY);
        this.swFaceY = this.swTargetY >= this.y ? 1 : -1;
        this.swUntil = now + rand(1.8, 3.2) / clamp(liv, 0.75, 1.35);
        this.swNextAt = 0;
        this.swHopDur = 0;
        this.ang = this.swFaceY >= 0 ? (Math.PI * 0.5) : (-Math.PI * 0.5);
        if (this.form === 'dragon') { this.dragonSpine = []; this.updateDragonSpine(0.016); }
        this.lastKey = '';
      } else {
        this.perch.dir = m.dir; this.perch.x = m.baseX; this.perch.minY = m.minY; this.perch.maxY = m.maxY;
        if (Number.isFinite(this.swTargetY)) this.swTargetY = clamp(this.swTargetY, m.minY, m.maxY);
      }

      if (isDodgeOn() && this.hoverEnterAt > 0 && now - this.hoverEnterAt >= 0.52 && this.swState === 'rest') {
        this.tryDodgeCursor(this.hoverLastX, this.hoverLastY);
      }

      const wallStar = activeLuckyStars().find(s => s.zone === 'wall' || (s.zone === 'dock' && space.dock && space.dock.pos !== 0));
      if (wallStar) {
        this.swState = 'move';
        this.swTargetY = clamp(wallStar.wy, m.minY, m.maxY);
        this.swFaceY = this.swTargetY >= this.y ? 1 : -1;
        this.swUntil = Math.max(this.swUntil, now + 1.2);
        this.swNextAt = 0;
      }

      if (this.paradeUntil > now && this.paradeMode === 'zone') {
        this.swState = 'move';
        const waveT = (Math.sin(now * 2.1 + this.idx * 0.7) + 1) * 0.5;
        this.swTargetY = m.minY + (m.maxY - m.minY) * waveT;
        this.swUntil = this.paradeUntil;
      }

      const isContinuousSw = CONTINUOUS_FORMS.has(this.form);
      if (isContinuousSw && this.swState === 'rest') {
        this.swState = 'move';
        this.swNextAt = 0;
      }

      if (this.swState === 'rest') {
        if (now >= this.swNextAt) {
          const spanY = m.maxY - m.minY;
          const wantMove = spanY >= 40 && Math.random() < clamp(0.78 * liv, 0.62, 0.92);
          if (wantMove) {
            this.swState = 'move';
            const minStep = Math.min(82, spanY * 0.45);
            const stepY = clamp(rand(Math.max(minStep, 96), Math.max(150, spanY * 0.60)), minStep, Math.max(minStep + 20, spanY));
            const dirY = (this.y - m.minY < 75) ? 1 : ((m.maxY - this.y < 75) ? -1 : (this.swFaceY || (Math.random() < 0.5 ? 1 : -1)));
            let ty = clamp(this.y + dirY * stepY, m.minY, m.maxY);
            if (Math.abs(ty - this.y) < 62 && spanY >= 90) ty = this.y < (m.minY + m.maxY) * 0.5 ? (m.maxY - 12) : (m.minY + 12);
            this.swTargetY = ty;
            this.swFaceY = ty >= this.y ? 1 : -1;
            this.swUntil = now + rand(1.6, 3.0) / clamp(liv, 0.7, 1.35);
            if (this.form === 'frog') {
              this.swHopStartY = this.y;
              this.swHopStartAt = now;
              this.swHopDur = clamp(Math.abs(ty - this.y) / 185, 0.36, 0.68);
            }
          } else {
            this.swState = 'emote';
            this.swUntil = now + rand(1.2, 2.0);
            if (this.form === 'crab') this.crabDanceUntil = now + 1.8;
            else if (this.form === 'fox') this.foxTailFanUntil = now + 1.9;
            else if (this.form === 'bat') this.sonicUntil = now + 1.2;
            else if (this.form === 'crane') this.craneBlessUntil = now + 2.0;
          }
          this.lastKey = '';
          this.draw(false);
          return motionMs(true);
        }
        // 平滑贴壁回正（严禁瞬移 x 导致抽搐）
        this.x += (m.baseX - this.x) * Math.min(1, dt * 10);
        this.y = clamp(this.y, m.minY, m.maxY);
        this.vx = 0; this.vy = 0;
        this.draw(false);
        return 220;
      }

      // 侧栏/屏边 15 模型专属垂直活动期（紧贴屏边 0..12px，绝不侵入相邻窗口）
      this.swHopPhase += dt * (this.form === 'frog' || this.form === 'butterfly' ? 8.2 : 5.6);
      const inward = -m.dir; // +1 左壁向右, -1 右壁向左
      let desiredX = m.baseX;

      if (this.swState === 'move') {
        const ty = clamp(Number.isFinite(this.swTargetY) ? this.swTargetY : (m.minY + m.maxY) * 0.5, m.minY, m.maxY);
        const dyW = ty - this.y;
        if (this.form === 'frog') {
          // 跳跳蛙：蹬墙三角抛物线跃起并精准吸回侧壁（保底 >= 72px，绝不原地干跳！）
          if (!(this.swHopDur > 0)) {
            let hopTy = ty;
            if (Math.abs(hopTy - this.y) < 64 && (m.maxY - m.minY) >= 90) {
              const dirY = (this.y - m.minY > m.maxY - this.y) ? -1 : 1;
              hopTy = clamp(this.y + dirY * rand(96, Math.min(195, m.maxY - m.minY)), m.minY, m.maxY);
              this.swTargetY = hopTy;
            }
            this.swHopStartY = this.y;
            this.swHopStartAt = now;
            this.swHopDur = clamp(Math.abs(hopTy - this.y) / 185, 0.34, 0.66);
          }
          const hopDstY = clamp(Number.isFinite(this.swTargetY) ? this.swTargetY : ty, m.minY, m.maxY);
          const ht = clamp((now - this.swHopStartAt) / Math.max(0.20, this.swHopDur), 0, 1);
          const prevY = this.y;
          this.y = clamp(this.swHopStartY + (hopDstY - this.swHopStartY) * ht, m.minY, m.maxY);
          this.vy = (this.y - prevY) / Math.max(0.008, dt);
          desiredX = m.baseX + inward * Math.sin(ht * Math.PI) * 36;
          this.vx = inward * Math.cos(ht * Math.PI) * 110;
          this.swFaceY = (hopDstY - this.swHopStartY) >= 0 ? 1 : -1;
          if (ht >= 1) this.swHopDur = 0;
        } else {
          const isFastVert = this.form === 'shuriken' || this.form === 'swallow' || this.form === 'rocket' || this.form === 'dragon';
          const isFlyVert = SKY_FORMS.includes(this.form) || this.form === 'phoenix' || this.form === 'ufo' || this.form === 'dragon' || this.form === 'rocket';
          const maxV = isFastVert ? 190 : (isFlyVert ? 148 : 108);
          const vyW = Math.abs(dyW) > 2.5 ? clamp(dyW * 3.2, -maxV, maxV) : 0;
          this.y = clamp(this.y + vyW * dt, m.minY, m.maxY);
          this.vy = vyW;
          this.vx = 0;
          if (Math.abs(vyW) > 4) this.swFaceY = vyW >= 0 ? 1 : -1;
          if (this.form === 'crab' || this.form === 'fox' || this.form === 'boat') desiredX = m.baseX + inward * Math.abs(Math.sin(this.swHopPhase)) * 2.2;
          else if (this.form === 'shuriken') desiredX = m.baseX + inward * 3;
          else if (this.form === 'dragon') desiredX = m.baseX + inward * (5 + Math.sin(this.swHopPhase * 0.85) * 4.5);
          else if (this.form === 'ufo') desiredX = m.baseX + inward * (6 + Math.sin(this.swHopPhase * 0.65) * 3.5);
          else if (this.form === 'butterfly' || this.form === 'crane') desiredX = m.baseX + inward * (6 + Math.sin(this.swHopPhase * 0.9) * 6.0);
          else if (this.form === 'plane' || this.form === 'swallow' || this.form === 'phoenix' || this.form === 'rocket') desiredX = m.baseX + inward * (6 + Math.sin(this.swHopPhase * 0.75) * 5.5);
          else desiredX = m.baseX + inward * (4 + Math.sin(this.swHopPhase * 0.8) * 4.0);
        }
        const desAngSw = this.swFaceY >= 0 ? (Math.PI * 0.5) : (-Math.PI * 0.5);
        if (this.form === 'dragon') {
          let dSw = wrapPi(desAngSw - this.ang);
          // 侧栏/屏边 180° 掉头统一朝屏幕内侧弧转，绝不反向折进侧栏 Dock 图标区！
          if (Math.abs(dSw) > 2.2) {
            const inwardSign = inward > 0 ? (this.swFaceY > 0 ? 1 : -1) : (this.swFaceY > 0 ? -1 : 1);
            dSw = inwardSign * Math.abs(dSw);
          }
          this.ang = wrapPi(this.ang + clamp(dSw, -11 * dt, 11 * dt));
        } else {
          this.ang = desAngSw;
        }
        this.tbFace = inward;
        this.frogFace = inward;
        this.crabDir = this.swFaceY;
        this.boatDir = inward;
      } else {
        this.vx = 0; this.vy = 0;
        this.tbFace = inward;
        this.frogFace = inward;
        const desAngSw = this.swFaceY >= 0 ? (Math.PI * 0.5) : (-Math.PI * 0.5);
        this.ang = this.form === 'dragon' ? wrapPi(this.ang + clamp(wrapPi(desAngSw - this.ang), -11 * dt, 11 * dt)) : desAngSw;
        desiredX = m.baseX + inward * (this.form === 'ufo' ? 6 : (this.form === 'bat' ? -3 : (this.form === 'crab' || this.form === 'fox' || this.form === 'frog' || this.form === 'boat' ? 0 : (4 + Math.sin(this.swHopPhase) * 3.0))));
      }
      // 平滑过渡 X，彻底消除任何瞬间横向跳变！
      const nextX = clamp(desiredX, 16, space.w - 16);
      this.x = (this.form === 'frog') ? nextX : (this.x + (nextX - this.x) * Math.min(1, dt * 12));

      if (planes.length >= 2 && now >= this.tbGreetCd) {
        for (const o of planes) {
          if (o === this || (o.perch?.kind !== 'wall' && o.perch?.kind !== 'side_dock') || o.wallDir !== this.wallDir || now < o.tbGreetCd) continue;
          if (Math.abs(o.y - this.y) < 58) {
            this.tbGreetCd = o.tbGreetCd = now + 7.5;
            if (!CONTINUOUS_FORMS.has(this.form)) { this.swState = 'emote'; this.swUntil = now + 1.2; }
            if (!CONTINUOUS_FORMS.has(o.form)) { o.swState = 'emote'; o.swUntil = now + 1.2; }
            spawnBurst('hearts', this.x, (this.y + o.y) * 0.5);
            break;
          }
        }
      }

      const reached = this.swState !== 'move' || Math.abs((this.swTargetY || this.y) - this.y) <= 5.0;
      if (this.paradeUntil <= now && ((now >= this.swUntil && reached) || (isContinuousSw && reached) || now >= this.swUntil + 1.6)) {
        if (this.form === 'shuriken' && this.swState === 'move') spawnBurst('stars', this.x, this.y);
        if (isContinuousSw) {
          // 9 款连续游弋系：到端平滑掉头继续巡游，绝不 0 速死冻、绝不跳改 this.x 扯断龙颈！
          this.swState = 'move';
          const spanY = Math.max(48, m.maxY - m.minY);
          const nextDirY = (this.y - m.minY < 64) ? 1 : ((m.maxY - this.y < 64) ? -1 : -this.swFaceY);
          let nextTy = clamp(this.y + nextDirY * rand(Math.min(130, spanY * 0.45), Math.min(340, spanY * 0.85)), m.minY, m.maxY);
          if (Math.abs(nextTy - this.y) < 56 && spanY >= 80) nextTy = this.y < (m.minY + m.maxY) * 0.5 ? m.maxY : m.minY;
          this.swTargetY = nextTy;
          this.swFaceY = nextTy >= this.y ? 1 : -1;
          this.swUntil = now + rand(1.8, 3.2) / clamp(liv, 0.75, 1.35);
          if (this.form === 'ufo' && Math.random() < 0.25) this.tbUfoScanUntil = now + 1.6;
          else if (this.form === 'dragon' && Math.random() < 0.25) this.dragonPearlShowUntil = now + 1.8;
          else if (this.form === 'phoenix' && Math.random() < 0.25) this.phoenixHaloUntil = now + 1.8;
          if (this.form === 'dragon') this.updateDragonSpine(dt);
          this.draw(false);
          return motionMs(true);
        }
        this.swState = 'rest';
        this.swHopDur = 0;
        this.vx = 0; this.vy = 0;
        this.y = clamp(this.y, m.minY, m.maxY);
        this.swNextAt = now + rand(0.95, 2.0) / liv;
        this.lastKey = '';
        this.draw(false);
        return 220;
      }
      // 关键：在最终 (this.x, this.y, this.ang) 确定后再更新游龙脊柱，彻底杜绝龙头与第一节脱节！
      if (this.form === 'dragon') this.updateDragonSpine(dt);
      this.draw(false);
      return motionMs(true);
    }

    // 被踩扁成薄纸态：前 2.15s 低功耗 4Hz 平铺休眠，最后 1.05s 自动播放「对折→折角→弹起成型」折纸动作！
    if (this.mode === 'flat') {
      if (now >= this.flatUntil) {
        this.unfoldFromFlatPaper();
        return motionMs(true);
      }
      this.draw(false);
      return (this.flatUntil - now < 1.12) ? 32 : 260;
    }

    // 穿花环失败「卡环扑腾」喜剧态：在花环边缘高频扑腾 0.74s 后灰溜溜脱落！
    if (this.ringSnagUntil > 0) {
      const snagPr = props.find(k => k.slot === this.ringSnagSlot && k.kind === 'ring');
      if (!snagPr || now >= this.ringSnagUntil) {
        const side = this.ringSnagSide || 1;
        this.ringSnagUntil = 0;
        this.ringSnagSlot = '';
        this.vx = -side * rand(140, 220);
        this.vy = rand(120, 210);
        this.ang = Math.atan2(this.vy, this.vx);
        this.lastKey = '';
        this.draw(true);
        return motionMs(true);
      }
      this.x = clamp(snagPr.x + this.ringSnagSide * 26 + Math.sin(now * 46) * 3.5, half, space.w - half);
      this.y = clamp(snagPr.y + 10 + Math.cos(now * 52) * 3.0, top + half, floor - half);
      this.ang = Math.sin(now * 38) * 0.45 + (this.ringSnagSide > 0 ? Math.PI : 0);
      this.draw(true);
      return 32;
    }

    // 第 1 次短点后的待双击驻留到期：若用户未在 0.38~0.44s 内点第 2 下，平滑衔接单击轻反馈
    if (this.pendingTapAct && now >= this.pendingTapAt) {
      const act = this.pendingTapAct;
      this.pendingTapAct = '';
      this.pendingTapAt = 0;
      this.tapHoldUntil = 0;
      if (act === 'frog_hop' && this.form === 'frog') {
        this.frogLeapNow(this.pendingTapVx || (this.frogFace * 210), this.pendingTapVy || -480);
        spawnBurst('stars', this.x, this.y + this.size * 0.22);
        return motionMs(true);
      }
      if (act === 'shuriken_dash' && this.form === 'shuriken') {
        const a = this.ang;
        this.ricochetsLeft = Math.max(this.ricochetsLeft, 4);
        this.takeoff(Math.cos(a) * 980, Math.sin(a) * 980);
        return motionMs(true);
      }
      if (act === 'rocket_boost' && this.form === 'rocket') {
        this.rocketEnd = now + 2.0;
        this.takeoff(rand(-90, 90), -660);
        spawnBurst('stars', this.x, this.y + 16);
        return motionMs(true);
      }
      if (act === 'air_resume') {
        const dir = this.vx >= 0 ? 1 : -1;
        this.vx = this.pendingTapVx || dir * 240;
        this.vy = this.pendingTapVy || -90;
        this.ang = Math.atan2(this.vy, this.vx);
      }
    }

    // 混编模式下无情境触发时的温和同生境兜底轮换（支持全系/天空/水陆/奇幻混编，38..56s，多宠错峰 >= 8s）
    if (isMixPref() && now >= this.nextAutoMorphAt && this.canAutoMorph(28)) {
      this.nextAutoMorphAt = now + rand(38, 56);
      const pref = formPref();
      const grounded = this.mode === 'perch' || this.mode === 'sail' || this.mode === 'walk';
      if (pref === 'sky_mix') {
        const keepVx = Math.abs(this.vx) > 90 ? this.vx : (this.vx >= 0 ? 1 : -1) * 260;
        this.autoMorphTo(SKY_FORMS, { vx: keepVx, vy: clamp(this.vy, -240, 120) });
      } else if (pref === 'land_mix') {
        const keepSpot = grounded && this.perch ? { ...this.perch } : null;
        this.autoMorphTo(LAND_FORMS, keepSpot ? { onSpot: keepSpot } : { vx: (this.vx >= 0 ? 1 : -1) * 180, vy: -180 });
      } else if (pref === 'stunt_mix') {
        const keepVx = Math.abs(this.vx) > 90 ? this.vx : (this.vx >= 0 ? 1 : -1) * 280;
        this.autoMorphTo(STUNT_FORMS, { vx: keepVx, vy: clamp(this.vy, -240, 120) });
      } else if (grounded) {
        const takeWing = Math.random() < 0.45;
        const pool = takeWing ? ['crane', 'butterfly', 'swallow', 'plane', 'dragon', 'phoenix'] : LAND_FORMS;
        const keepSpot = !takeWing && this.perch ? { ...this.perch } : null;
        this.autoMorphTo(pool, takeWing ? { vx: (this.vx >= 0 ? 1 : -1) * rand(210, 310), vy: -240 } : { onSpot: keepSpot });
        if (!takeWing && this.form === 'frog' && keepSpot) {
          this.mode = 'perch';
          this.perch = { ...keepSpot };
          this.vx = 0; this.vy = 0;
          this.frogJumpAt = now + rand(1.1, 2.0);
          this.draw(true);
        }
      } else {
        const airPool = ['plane', 'dragon', 'butterfly', 'crane', 'swallow', 'bat', 'phoenix', 'ufo', 'shuriken', ...(Math.random() < 0.30 ? ['rocket'] : [])];
        const keepVx = Math.abs(this.vx) > 90 ? this.vx : (this.vx >= 0 ? 1 : -1) * 260;
        this.autoMorphTo(airPool, { vx: keepVx, vy: clamp(this.vy, -240, 120) });
      }
      return motionMs();
    }

    // 情境临时变形计时到期
    if (this.tempMorphUntil > 0 && now >= this.tempMorphUntil && this.mode !== 'ball' && this.perch?.kind !== 'capy' && this.perch?.kind !== 'capy_nose') {
      const back = this.revertForm || 'plane';
      this.tempMorphUntil = 0; this.revertForm = '';
      this.morphTo(back, { vx: rand(-320, 320), vy: -260, silent: true });
      showTip(this.x, this.y - 24, L('玩够啦，重新折回纸飞机起飞！', 'Unfolding back into Paper Plane!'), 1.8);
      return motionMs();
    }

    if (this.mode === 'hover') {
      if (now >= this.hoverUntil) {
        this.pokes = 0;
        this.takeoff((Math.abs(this.ang) > Math.PI / 2 ? -1 : 1) * 300, -120);
        return motionMs();
      }
      this.y += Math.sin(now * 8) * 16 * dt;
      this.draw(false);
      return Math.max(motionMs(), 24);
    }

    if (this.mode === 'stuck') {
      if (now >= this.stuckUntil) { this.takeoff(-Math.cos(this.stuckBaseAng) * 260, -180); return motionMs(); }
      this.draw(true);
      return Math.max(motionMs(), 24);
    }

    // 折纸风帆船 & 折纸锦鲤巡航态（支持拍水浪涌推进 + 锦鲤主动寻跳板/花环跃龙门！）
    if (this.mode === 'sail' && (this.form === 'boat' || this.form === 'koi')) {
      const isKoi = this.form === 'koi';
      const p = this.perch;
      const footOff = surfaceFootOffset(this.form, this.size);
      let curL = half, curR = space.w - half, curY = floor - floorFootOffset(this.form, this.size);
      if (p?.kind === 'dock') {
        if (!space.dock || space.dock.pos !== 0) {
          this.takeoff(this.boatDir * 190, -110);
          return motionMs();
        }
        curL = space.dock.x + half; curR = space.dock.x + space.dock.w - half; curY = space.dock.y - footOff;
      } else if (p?.kind === 'win') {
        const entry = winField.byId.get(p.id);
        const wn = entry?.w ?? null;
        const wb = wn ? winPerchSpotAt(wn, entry.idx, half, this.x) : null;
        if (!wn || !wb) {
          this.passThroughUntil = now + 0.9;
          this.takeoff(this.boatDir * 220, 140);
          return motionMs(false);
        }
        curL = wb.l; curR = wb.r; curY = wn.y - footOff;
      }
      const boosted = now < this.boatBoostUntil;
      if (!isKoi && this.boatFishUntil <= 0 && !boosted && Math.abs(this.boatWaveVel) < 12 && !this.boatHasOrange && now >= this.nextBoatFishAt && (p?.kind === 'win' || p?.kind === 'dock')) {
        this.boatFishUntil = now + rand(5.5, 7.5);
        this.boatRockAmp = 2.5;
        this.lastKey = '';
      }
      // 锦鲤发现上方花环靶或同高度跳板时主动游近并跃起冲击「鲤鱼跃龙门」！
      if (isKoi && props.length && now >= this.propSeekCd) {
        const ringPr = props.find(pr => pr.kind === 'ring' && Math.abs(pr.x - this.x) < 170 && this.y - pr.y < 420 && this.y > pr.y + 40);
        const trampPr = props.find(pr => pr.kind === 'trampoline' && Math.abs(pr.y - curY) < 72 && Math.abs(pr.x - this.x) < 380);
        if (ringPr && Math.abs(ringPr.x - this.x) < 96) {
          this.propSeekCd = now + 4.0;
          this.koiLeapBoost = now + 2.4;
          const jumpVx = clamp((ringPr.x - this.x) * 1.4, -280, 280);
          this.takeoff(jumpVx, -clamp(Math.sqrt(2 * 1120 * Math.max(120, this.y - ringPr.y + 50)), 580, 880));
          spawnBurst('water_wave', this.x, curY, { dir: this.boatDir });
          return motionMs(true);
        } else if (trampPr && Math.abs(trampPr.x - this.x) > 30) {
          this.boatDir = trampPr.x >= this.x ? 1 : -1;
          this.propSeekCd = now + 1.6;
        }
      }
      if (this.boatFishUntil > 0) {
        if (now >= this.boatFishUntil) {
          this.reelInBoatFish();
          return motionMs(true);
        }
        this.x = clamp(this.x, curL, curR);
        this.y = curY;
        this.vx = 0; this.vy = 0;
        this.tryProps(dt);
        this.tryCapybaraLink(dt);
        this.tryFleetLink(dt);
        this.draw(false);
        return (this.boatFishUntil - now < 0.9) ? 95 : 240;
      }
      const targetSpd = (boosted ? 185 : 74) * circadianSpeedMul();
      this.boatSpd += (targetSpd - this.boatSpd) * Math.min(1, dt * 3.2);
      // 拍水浪涌速度平滑衰减，确保点一下能大幅滑行 240–420px
      if (Math.abs(this.boatWaveVel) > 4) {
        this.boatWaveVel *= Math.exp(-dt * 2.05);
      } else {
        this.boatWaveVel = 0;
      }
      if (this.boatRockAmp > 0.4) {
        this.boatRockPhase += dt * 11.5;
        this.boatRockAmp *= Math.exp(-dt * 2.3);
      } else {
        this.boatRockAmp = 0;
      }
      const tapPauseBoat = now < this.tapHoldUntil;
      const totalVx = tapPauseBoat ? 0 : (this.boatDir * this.boatSpd + this.boatWaveVel);
      if (Math.abs(totalVx) > 20) this.boatDir = totalVx >= 0 ? 1 : -1;
      this.x = clamp(this.x + totalVx * dt, curL, curR);
      this.y = curY;
      this.vx = totalVx; this.vy = 0;
      stats.distM += (Math.abs(totalVx) * dt) / 140;

      // 在屏幕底边航行时撞上已升起的底部 Dock 侧边 -> 仅自由/Dock模式跃上 Dock 甲板顶面，绝不劫持「固定底部」的船只！
      const ezSail = effectiveZone(this);
      if ((ezSail === 'free' || ezSail === 'dock') && (!p || p.kind === 'floor') && space.dock && space.dock.pos === 0 && this.x >= space.dock.x - 14 && this.x <= space.dock.x + space.dock.w + 14) {
        this.perch = { kind: 'dock', l: space.dock.x + half, r: space.dock.x + space.dock.w - half, y: space.dock.y - surfaceFootOffset(this.form, this.size) };
        this.x = clamp(this.x, this.perch.l, this.perch.r);
        this.y = this.perch.y;
        this.boatRockAmp = Math.max(this.boatRockAmp, 12);
        spawnBurst('water_wave', this.x, space.dock.y, { dir: this.boatDir });
      }

      // 鼠标静止停留礼让（Dock/窗顶巡航时避开静止光标）
      if (isDodgeOn() && (p?.kind === 'dock' || p?.kind === 'win') && this.hoverEnterAt > 0 && now - this.hoverEnterAt >= 0.55) {
        this.tryDodgeCursor(this.hoverLastX, this.hoverLastY);
      }
      // 帆船/锦鲤发现同层许愿星时立刻掉头加速去接星！
      const nearStarBoat = activeLuckyStars().find(s => Math.abs(s.wy - curY) < 150 && Math.abs(s.wx - this.x) < 420);
      if (nearStarBoat && Math.abs(nearStarBoat.wx - this.x) > 20) {
        this.boatDir = nearStarBoat.wx >= this.x ? 1 : -1;
        this.boatFishUntil = 0;
        this.boatBoostUntil = Math.max(this.boatBoostUntil, now + 0.8);
      }
      if (this.x <= curL || this.x >= curR) {
        if (effectiveZone(this) === 'free' && formPref() === 'party' && this.canAutoMorph(24) && Math.random() < 0.34) {
          this.autoMorphTo(['crane', 'plane', 'butterfly', 'dragon'], { vx: this.boatDir * rand(250, 340), vy: -290 });
          return motionMs(true);
        }
        if ((boosted || Math.abs(this.boatWaveVel) > 180) && p?.kind === 'win') {
          this.mode = 'glide'; this.perch = null;
          this.vx = this.boatDir * Math.max(340, Math.abs(totalVx)); this.vy = -310;
          return motionMs(true);
        }
        this.x = clamp(this.x, curL, curR);
        this.boatDir *= -1;
        this.boatWaveVel = -this.boatWaveVel * 0.45;
      }
      this.tryProps(dt);
      this.tryCapybaraLink(dt);
      this.tryFleetLink(dt);
      this.draw(false);
      if (this.morphFoldDur > 0 && now < this.morphFoldStart + this.morphFoldDur) return 32;
      return motionMs(Math.abs(this.boatWaveVel) > 60 || this.boatRockAmp > 2);
    }

    // 折纸螃蟹 & 折纸小狐陆地巡逻态（螃蟹横行剪窗 / 小狐轻快踱步、偶发蹲坐摇尾与飞扑）
    if (this.mode === 'walk' && (this.form === 'crab' || this.form === 'fox')) {
      const isFox = this.form === 'fox';
      const p = this.perch;
      const footOff = surfaceFootOffset(this.form, this.size);
      let curL = half, curR = space.w - half, curY = floor - floorFootOffset(this.form, this.size);
      if (p?.kind === 'dock') {
        if (!space.dock || space.dock.pos !== 0) {
          this.takeoff(this.crabDir * 160, -140);
          return motionMs();
        }
        curL = space.dock.x + half; curR = space.dock.x + space.dock.w - half; curY = space.dock.y - footOff;
      } else if (p?.kind === 'win') {
        const entry = winField.byId.get(p.id);
        const wn = entry?.w ?? null;
        const wb = wn ? winPerchSpotAt(wn, entry.idx, half, this.x) : null;
        if (!wn || !wb) {
          this.passThroughUntil = now + 0.9;
          this.takeoff(this.crabDir * 200, 160);
          return motionMs(false);
        }
        curL = wb.l; curR = wb.r; curY = wn.y - footOff;
        if (!isFox && isChaos() && now >= this.crabSnipAt && now >= this.chaosHitCd) {
          this.crabSnipAt = now + rand(3.2, 5.5);
          this.chaosHitCd = now + 0.9;
          this.crabSnapUntil = now + 0.65;
          addScar(wn.id, this.x, wn.y + 4, 0.55, false, 'bite');
          spawnBurst('confetti', this.x, wn.y);
        }
      }
      if (isFox && now < this.foxSitUntil) {
        this.x = clamp(this.x, curL, curR);
        this.y = curY;
        this.vx = 0; this.vy = 0;
        this.tryProps(dt);
        this.tryFleetLink(dt);
        this.draw(false);
        return 180;
      }
      if (isFox && !this.crabBurstVel && Math.random() < dt * 0.14) {
        this.foxSitUntil = now + rand(2.2, 4.2);
      }
      const snapping = now < this.crabSnapUntil;
      const dodging = now < this.crabDodgeUntil;
      if (now < this.crabDanceUntil) {
        const danceVx = Math.sin(now * 14) * 145;
        this.x = clamp(this.x + danceVx * dt, curL, curR);
        this.y = curY;
        this.vx = danceVx; this.vy = 0;
        this.tryProps(dt);
        this.tryCapybaraLink(dt);
        this.tryFleetLink(dt);
        this.draw(false);
        return motionMs(true);
      }
      if (Math.abs(this.crabBurstVel) > 6) this.crabBurstVel *= Math.exp(-dt * 2.8);
      else this.crabBurstVel = 0;
      // 鼠标慢移欲点或第 1 次短点待双击时驻足原地，不溜走；场上有同层跳板时主动朝跳板横行
      const crabPaused = now < this.tapHoldUntil || now < this.crabHoverPauseUntil;
      if (!crabPaused && !dodging && props.length && now >= this.propSeekCd) {
        const trampPr = props.find(pr => pr.kind === 'trampoline' && Math.abs(pr.y - curY) < 70 && Math.abs(pr.x - this.x) < 360 && Math.abs(pr.x - this.x) > 36);
        if (trampPr) {
          this.crabDir = trampPr.x >= this.x ? 1 : -1;
          this.propSeekCd = now + 1.8;
        }
      }
      const baseSpd = crabPaused ? 0 : ((dodging ? 215 : (snapping ? 48 : 96)) * circadianSpeedMul());
      const totalVx = crabPaused ? 0 : (this.crabDir * baseSpd + this.crabBurstVel);
      this.x += totalVx * dt;
      this.y = curY;
      this.vx = totalVx; this.vy = 0;
      stats.distM += (Math.abs(totalVx) * dt) / 140;

      const ezWalk = effectiveZone(this);
      if ((ezWalk === 'free' || ezWalk === 'dock') && (!p || p.kind === 'floor') && space.dock && space.dock.pos === 0 && this.x >= space.dock.x - 10 && this.x <= space.dock.x + space.dock.w + 10) {
        this.perch = { kind: 'dock', l: space.dock.x + half, r: space.dock.x + space.dock.w - half, y: space.dock.y - surfaceFootOffset(this.form, this.size) };
        this.x = clamp(this.x, this.perch.l, this.perch.r);
        this.y = this.perch.y;
        this.crabSnapUntil = now + 0.65;
      }

      if (isHeavyChaos() && (!p || p.kind !== 'win') && now >= this.crabSnipAt && now >= this.chaosHitCd) {
        for (const entry of winField.entries) {
          const wn = entry.w;
          if (wn.w < 220 || wn.h < 150 || wn.y + wn.h < this.y - 75 || wn.y > this.y + 30) continue;
          const probeY = clamp(this.y - 16, wn.y + 14, wn.y + wn.h - 14);
          const nearL = Math.abs(this.x - wn.x) < 42 && this.crabDir > 0 && !!segContains(entry.visLeftSegs, probeY, 18);
          const nearR = Math.abs(this.x - (wn.x + wn.w)) < 42 && this.crabDir < 0 && !!segContains(entry.visRightSegs, probeY, 18);
          if (nearL || nearR) {
            this.crabSnipAt = now + rand(2.4, 3.8);
            this.chaosHitCd = now + 0.9;
            this.crabSnapUntil = now + 0.7;
            addScar(wn.id, nearL ? wn.x + 8 : wn.x + wn.w - 8, Math.min(wn.y + wn.h - 14, this.y), 0.5, false, 'bite');
            spawnBurst('stars', this.x, this.y - 10);
            break;
          }
        }
      }

      // 鼠标静止停留礼让 & 螃蟹/小狐冲向同层许愿星！
      if (isDodgeOn() && (p?.kind === 'dock' || p?.kind === 'win') && this.hoverEnterAt > 0 && now - this.hoverEnterAt >= 0.55) {
        this.tryDodgeCursor(this.hoverLastX, this.hoverLastY);
      }
      const nearStarWalk = activeLuckyStars().find(s => Math.abs(s.wy - curY) < 150 && Math.abs(s.wx - this.x) < 420);
      if (nearStarWalk && Math.abs(nearStarWalk.wx - this.x) > 18) {
        this.crabDir = nearStarWalk.wx >= this.x ? 1 : -1;
        this.foxSitUntil = 0;
      }
      if (this.x <= curL || this.x >= curR) {
        this.x = clamp(this.x, curL, curR);
        this.crabDir *= -1;
        this.crabBurstVel = -this.crabBurstVel * 0.4;
        if (effectiveZone(this) === 'free' && formPref() === 'party' && this.canAutoMorph(24) && Math.random() < 0.35) {
          this.autoMorphTo(['plane', 'crane', 'butterfly', 'shuriken'], { vx: this.crabDir * rand(240, 340), vy: -320 });
          return motionMs(true);
        }
        if (effectiveZone(this) === 'free' && Math.random() < 0.22 && p?.kind !== 'win') {
          this.takeoff(this.crabDir * rand(180, 280), -rand(440, 580));
          return motionMs();
        }
      }
      this.tryProps(dt);
      this.tryCapybaraLink(dt);
      this.tryFleetLink(dt);
      this.draw(false);
      if (this.morphFoldDur > 0 && now < this.morphFoldStart + this.morphFoldDur) return 32;
      return motionMs(Math.abs(this.crabBurstVel) > 40);
    }

    // 停栖态（普通飞机 / 千纸鹤 / 跳跳蛙 / 折纸蝴蝶 / 将军帽 / 灵动岛边缘）
    if (this.mode === 'perch') {
      if (this.perch?.kind === 'island') {
        if (!space.island || space.island.open) {
          this.takeoff((this.perch.side || 1) * rand(150, 240), rand(80, 160));
          return motionMs();
        }
        const isl = space.island;
        const side = this.perch.side || 1;
        this.x = clamp(isl.x + (side > 0 ? isl.w - 10 : 10), half, space.w - half);
        this.y = isl.y + isl.h + this.size * 0.12;
      }
      if (this.perch?.kind === 'dock' && (!space.dock || space.dock.pos !== 0)) {
        this.takeoff(rand(-180, 180), -180);
        return motionMs();
      }
      if (this.perch?.kind === 'win') {
        const entry = winField.byId.get(this.perch.id);
        const wn = entry?.w ?? null;
        if (!wn || !winPerchSpotAt(wn, entry.idx, half, this.x)) {
          this.passThroughUntil = now + 0.9;
          this.takeoff(rand(-180, 180), 180);
          return motionMs();
        }
      }
      if (this.form === 'frog' && this.perch?.kind !== 'capy') {
        // 跳蛙族群警觉主动躲避小狐：警觉态下小狐靠近 195px 立刻蓄力高跳逃离！
        if (ecoMode() === 'vivid' && now < ecoState.frogAlertUntil) {
          const nearFox = planes.find(o => o !== this && o.form === 'fox' && o.mode !== 'respawn' && Math.hypot(o.x - this.x, o.y - this.y) < 195);
          if (nearFox) {
            const away = this.x >= nearFox.x ? 1 : -1;
            this.frogFace = away;
            this.alertFlashUntil = now + 1.4;
            this.frogLeapNow(away * rand(280, 420), -rand(620, 790));
            spawnBurst('stars', this.x, this.y);
            return motionMs(true);
          }
        }
        if (this.frogChainJumps > 0 && now >= this.frogJumpAt) {
          this.frogChainJumps--;
          this.frogLeapNow(this.frogFace * rand(210, 340), -rand(620, 820));
          spawnBurst('stars', this.x, this.y);
          return motionMs(true);
        }
        if (now >= this.frogJumpAt) { this.frogLeapNow(); return motionMs(); }
        this.draw(false);
        if (this.pendingTapAct && this.pendingTapAt > now) {
          return clamp(Math.ceil((this.pendingTapAt - now) * 1000), 16, 60);
        }
        if (this.morphFoldDur > 0 && now < this.morphFoldStart + this.morphFoldDur) return 32;
        return (this.frogJumpAt - now < 0.45) ? 60 : 320;
      }
      if (isRampage() && this.perch?.kind !== 'capy' && this.perch?.kind !== 'capy_nose' && now > this.perchUntil - 4) {
        this.takeoff(rand(-320, 320), -rand(260, 380));
        return motionMs();
      }
      // 鼠标静止停留礼让（Dock/窗顶停驻时防挡图标或标题栏按钮）
      if (isDodgeOn() && (this.perch?.kind === 'dock' || this.perch?.kind === 'win') && this.hoverEnterAt > 0 && now - this.hoverEnterAt >= 0.55) {
        this.tryDodgeCursor(this.hoverLastX, this.hoverLastY);
      }
      if (now >= this.perchUntil) {
        const ez = effectiveZone(this);
        if (ez === 'dock' || ez === 'win' || ez === 'bottom') {
          const dir = (this.perch && this.x > (this.perch.l + this.perch.r) * 0.5) ? -1 : 1;
          this.takeoff(dir * rand(175, 275), -rand(75, 145));
        } else {
          this.takeoff((Math.random() < 0.5 ? 1 : -1) * rand(210, 360), -rand(180, 310));
        }
        return motionMs();
      }
      this.draw(false);
      if (this.morphFoldDur > 0 && now < this.morphFoldStart + this.morphFoldDur) return 32;
      return this.perch?.kind === 'capy_nose' ? 220 : 680;
    }

    if (this.mode === 'ball') {
      if (now >= this.ballUntil) { this.unfoldFromBall(); return motionMs(); }
      this.vy += (now < this.antiGravUntil ? 260 : 1420) * dt;
      if (now < this.antiGravUntil) this.vy = clamp(this.vy, -160, 85);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.x < half) { this.x = half; this.vx = Math.abs(this.vx) * 0.8; }
      if (this.x > space.w - half) { this.x = space.w - half; this.vx = -Math.abs(this.vx) * 0.8; }
      if (this.y < top + half) { this.y = top + half; this.vy = Math.abs(this.vy) * 0.74; }
      let bouncedGround = false;
      if (this.y > floor - half) {
        this.y = floor - half;
        this.vy = -Math.max(250, Math.abs(this.vy) * 0.76);
        this.vx *= 0.92;
        bouncedGround = true;
      }
      for (const entry of winField.entries) {
        const w = entry.w;
        if (w.y < top + 220) continue;
        if (!segContains(entry.outerTopSegs, this.x, 6)) continue;
        if (this.vy > 0 && this.y + half >= w.y && this.y - this.vy * dt <= w.y + 14) {
          this.y = w.y - half;
          this.vy = -Math.max(270, Math.abs(this.vy) * 0.78);
          bouncedGround = true;
          if (isChaos() && Math.abs(this.vy) > 380 && now >= this.chaosHitCd) {
            this.chaosHitCd = now + 0.85;
            addScar(w.id, this.x, w.y, 0.38, false);
          }
          break;
        }
      }
      if (space.dock && space.dock.pos === 0 && this.x > space.dock.x && this.x < space.dock.x + space.dock.w && this.vy > 0 && this.y + half >= space.dock.y) {
        this.y = space.dock.y - half;
        this.vy = -Math.max(280, Math.abs(this.vy) * 0.8);
        bouncedGround = true;
      }
      if (bouncedGround && on('capy', '1') && (capyPeers.length || genericPeerIds.size) && now >= (this.ballBouncePeerAt || 0)) {
        this.ballBouncePeerAt = now + 1.2;
        const msg = { t: 'ball_bounce', x: Math.round(this.x), y: Math.round(this.y), vx: Math.round(this.vx) };
        if (capyPeers.length) sendPeer('capybara', msg);
        broadcastGenericPeers(msg);
      }
      this.tryProps(dt);
      this.tryCapybaraLink(dt);
      this.tryFleetLink(dt);
      this.draw(false);
      return motionMs();
    }

    if (this.mode === 'loop') {
      const spd = Math.max(480, Math.hypot(this.vx, this.vy));
      this.ang += this.loopDir * (Math.PI * 2 / 0.72) * dt;
      this.vx = Math.cos(this.ang) * spd;
      this.vy = Math.sin(this.ang) * spd;
      this.x = clamp(this.x + this.vx * dt, half, space.w - half);
      this.y = clamp(this.y + this.vy * dt, top + half, floor - half);
      if (this.form === 'dragon') this.updateDragonSpine(dt);
      if (now >= this.loopEnd) this.mode = 'glide';
      this.pushTrail();
      this.draw(false);
      return motionMs(true);
    }

    // ---------- 飞行/游弋/跳跃物理分支（9 大折纸形态！） ----------
    const prevX = this.x, prevY = this.y;
    const spec = MODEL_SPEC[this.model];

    // 过载燃尽化灰 -> 进入自然留白重生期（2.8~4.0s 后新折出登场！）
    if (this.onFire && now >= this.fireUntil) {
      showTip(this.x, this.y - 24, L('过载燃尽化灰啦，稍后重新折出一只…', 'Burned to ash! Re-folding a new one…'), 2.0);
      this.destroyAndRespawn('ash', L('化灰!', 'ASH!'), 2.8, 4.0);
      return 120;
    }

    // 飞行形态第 1 次短点后的待双击原地微悬停（0.44s 内稳稳留在指针下等第 2 次点击！）
    if (now < this.tapHoldUntil) {
      this.vx *= Math.exp(-dt * 10);
      this.vy *= Math.exp(-dt * 10);
      this.x = clamp(this.x + this.vx * dt, half, space.w - half);
      this.y = clamp(this.y + (this.vy + Math.sin(now * 10) * 14) * dt, top + half, floor - half);
      if (this.form === 'dragon') this.updateDragonSpine(dt);
      this.draw(this.form === 'shuriken' || this.form === 'rocket');
      return 24;
    }

    const daySpdK = circadianSpeedMul();
    const curEffZone = effectiveZone(this);
    const pinnedCor = (curEffZone === 'bottom' || curEffZone === 'dock' || curEffZone === 'win')
      ? getZoneCorridor(this, curEffZone)
      : null;

    if (this.form === 'dragon') {
      // 折纸游龙「盘龙特技」或「舞龙戏珠」物理：慢移准备点击时温顺悬停不逃跑，移动逗引时盘龙绕珠！
      const inStunt = now < this.dragonStuntUntil && this.dragonStuntCenter;
      const hasPearl = !inStunt && mousePlayMode() !== 'off' && this.curT > 0 && (now - this.curT < 0.55);
      if (inStunt) {
        const cx = this.dragonStuntCenter.x, cy = this.dragonStuntCenter.y;
        const dx = cx - this.x, dy = cy - this.y, d = Math.hypot(dx, dy) || 1;
        const R = 148;
        const rx = dx / d, ry = dy / d;
        const tx = -ry * this.dragonStuntDir, ty = rx * this.dragonStuntDir;
        const radK = clamp((d - R) / 90, -0.8, 0.9);
        let vAng = Math.atan2(this.vy, this.vx);
        const desAng = Math.atan2(ry * radK + ty, rx * radK + tx);
        vAng += clamp(wrapPi(desAng - vAng), -5.8 * dt, 5.8 * dt);
        const targetSpd = 540;
        this.vx = Math.cos(vAng) * targetSpd;
        this.vy = Math.sin(vAng) * targetSpd;
        if (now >= this.dragonPearlAt) {
          this.dragonPearlAt = now + 0.55;
          spawnBurst('stars', this.x + Math.cos(this.ang) * 26, this.y + Math.sin(this.ang) * 26);
        }
      } else if (hasPearl) {
        const lead = Math.min(0.13, Math.max(0, now - this.curT));
        const mx = clamp(this.curX + this.curVx * lead, 28, space.w - 28);
        const my = clamp(this.curY + this.curVy * lead, top + 28, floor - 28);
        const dx = mx - this.x, dy = my - this.y, d = Math.hypot(dx, dy) || 1;
        const cSpd = Math.hypot(this.curVx, this.curVy);
        // 指针慢移靠近龙头准备点击或刚进入图层 -> 温顺减速悬停，绝不往外推开！
        if ((cSpd < 250 && d < 92) || now < this.hoverCalmUntil || (now - this.lastTapAt < 0.55)) {
          this.vx *= Math.exp(-dt * 5.2);
          this.vy *= Math.exp(-dt * 5.2);
          if (Math.hypot(this.vx, this.vy) < 32) {
            this.vx = Math.cos(this.ang) * 32;
            this.vy = Math.sin(this.ang) * 32;
          }
        } else {
          const cross = this.vx * dy - this.vy * dx;
          if (Math.abs(cross) > 900) this.orbitSign = cross >= 0 ? 1 : -1;

          const R_orb = 58;
          const radK = d > R_orb ? clamp((d - R_orb) / 135, 0, 1) : clamp((d - R_orb) / 44, -0.85, 0);
          const tanK = clamp(1.15 - Math.abs(d - R_orb) / 195, 0.20, 1.0);
          const rx = dx / d, ry = dy / d;
          const tx = -ry * this.orbitSign, ty = rx * this.orbitSign;
          const wx = rx * radK + tx * tanK + clamp(this.curVx / 950, -0.45, 0.45);
          const wy = ry * radK + ty * tanK + clamp(this.curVy / 950, -0.45, 0.45);

          let vAng = Math.atan2(this.vy, this.vx);
          const desAng = Math.atan2(wy, wx);
          const dAng = wrapPi(desAng - vAng);
          const maxTurn = (d < 125 ? 6.8 : 5.2) * dt;
          vAng += clamp(dAng, -maxTurn, maxTurn) + Math.sin(now * 6.4 + this.idx) * 1.35 * dt;

          const targetSpd = clamp(285 + d * 0.66 + cSpd * 0.34, 275, 760) * daySpdK;
          let curSpd = Math.hypot(this.vx, this.vy) || 260;
          curSpd += (targetSpd - curSpd) * Math.min(1, dt * 4.4);
          this.vx = Math.cos(vAng) * curSpd;
          this.vy = Math.sin(vAng) * curSpd;

          if (cSpd > 1150 && d < 175 && now >= this.dragonPearlAt) {
            this.dragonPearlAt = now + 2.6;
            spawnBurst('stars', this.x + Math.cos(this.ang) * 24, this.y + Math.sin(this.ang) * 24);
          }
        }
      } else {
        const targetSpd = 305 * daySpdK;
        let spd = Math.hypot(this.vx, this.vy) || 1;
        const ux = this.vx / spd, uy = this.vy / spd;
        this.vx += ux * (targetSpd - spd) * 1.8 * dt;
        this.vy += uy * (targetSpd - spd) * 1.8 * dt;
        const wave = Math.sin(now * 5.0 + this.idx * 2.1) * 240;
        this.vx += (-uy * wave) * dt;
        this.vy += (ux * wave) * dt;
        const midY = pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.50);
        this.vy += (midY - this.y) * (pinnedCor ? 2.4 : 0.45) * dt;
        if (now >= this.dragonPearlAt) {
          this.dragonPearlAt = now + rand(9, 15);
          spawnBurst('stars', this.x + Math.cos(this.ang) * 28, this.y + Math.sin(this.ang) * 28);
        }
      }
      if (isHeavyChaos() && now >= this.dragonRamAt && now >= this.chaosHitCd && winField.entries.length) {
        const fEntry = frontWinEntryAt(this.x, this.y, 18);
        if (fEntry) {
          const hitW = fEntry.w;
          const nearOuterL = Math.abs(this.x - hitW.x) < 42 && !!segContains(fEntry.outerLeftSegs, this.y, 14);
          const nearOuterR = Math.abs(this.x - (hitW.x + hitW.w)) < 42 && !!segContains(fEntry.outerRightSegs, this.y, 14);
          const nearOuterT = Math.abs(this.y - hitW.y) < 38 && !!segContains(fEntry.outerTopSegs, this.x, 14);
          if (nearOuterL || nearOuterR || nearOuterT) {
            this.dragonRamAt = now + rand(4.2, 6.4);
            this.chaosHitCd = now + 0.9;
            addScar(hitW.id, clamp(this.x, hitW.x + 20, hitW.x + hitW.w - 20), clamp(this.y, hitW.y + 16, hitW.y + hitW.h - 16), 0.72, false, 'tape');
            spawnBurst('impact', this.x, this.y, { ammo: 'slash' });
          }
        }
      }
    } else if (this.form === 'butterfly') {
      // 折纸蝴蝶：默认天真不主动躲避游龙；一旦同族经历过被吃或首次惊险逃脱（ecoState.butterflyAlertUntil > now），发现捕食者靠近 285px 立刻主动急转躲避！
      let evading = false;
      if (ecoMode() === 'vivid' && now < ecoState.butterflyAlertUntil && now >= this.tapHoldUntil) {
        let threat = null, bestD = 285;
        for (const o of planes) {
          if (o === this || o.mode === 'respawn' || o.mode === 'aim' || o.perch?.kind === 'topbar') continue;
          const isPred = o.form === 'dragon' || (o.form === 'bat' && dayPhase() === 'night') || (o.form === 'fox' && Math.abs(o.y - this.y) < 150);
          if (!isPred) continue;
          const dd = Math.hypot(this.x - o.x, this.y - o.y);
          if (dd < bestD) { bestD = dd; threat = o; }
        }
        if (threat) {
          evading = true;
          this.bfTarget = null;
          this.evadeUntil = Math.max(this.evadeUntil, now + 0.65);
          const dx = this.x - threat.x, dy = this.y - threat.y;
          const d = Math.hypot(dx, dy) || 1;
          const side = ((this.idx + Math.floor(now * 2)) % 2) ? 1 : -1;
          const rx = dx / d, ry = dy / d;
          const tx = -ry * side, ty = rx * side;
          let ex = rx * 1.15 + tx * 0.65;
          let ey = ry * 1.15 + ty * 0.65 - 0.35;
          // 聪明地借场上的漩涡、上升风车或守护者（雨燕/火凤/千纸鹤）甩开捕食者！
          const shelter = props.find(pr => (pr.kind === 'portal' || (pr.kind === 'fan' && pr.dir === 'up')) && Math.hypot(pr.x - this.x, pr.y - this.y) < 340)
            || planes.find(o => o !== this && (o.form === 'swallow' || o.form === 'phoenix' || o.form === 'crane') && o.mode === 'glide' && Math.hypot(o.x - this.x, o.y - this.y) < 320);
          if (shelter) {
            const sdx = shelter.x - this.x, sdy = shelter.y - this.y, sd = Math.hypot(sdx, sdy) || 1;
            ex += (sdx / sd) * 0.55;
            ey += (sdy / sd) * 0.55;
          }
          const elen = Math.hypot(ex, ey) || 1;
          const evadeSpd = clamp(340 + (285 - bestD) * 0.45, 300, 430);
          this.vx += ((ex / elen) * evadeSpd - this.vx) * Math.min(1, dt * 7.5);
          this.vy += ((ey / elen) * evadeSpd - this.vy) * Math.min(1, dt * 7.5);
        }
      }
      if (!evading) {
        if (now < this.hoverCalmUntil || (now - this.lastTapAt < 0.55)) {
          this.bfTarget = null;
          this.vx *= Math.exp(-dt * 5.5);
          this.vy *= Math.exp(-dt * 5.5);
        } else if (this.bfTarget && now - this.bfTarget.t < 1.1) {
          const tx = clamp(this.bfTarget.x + this.bfTarget.side * 46, 40, space.w - 40);
          const ty = clamp(this.bfTarget.y - 38, top + 40, floor - 40);
          const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
          this.vx += (dx * 4.2 - this.vx * 3.0) * dt;
          this.vy += (dy * 4.2 - this.vy * 3.0 + Math.sin(now * 8.5 + this.idx) * 48) * dt;
          if (d < 16) { this.vx *= 0.88; this.vy *= 0.88; }
        } else {
          this.bfTarget = null;
          const targetSpd = 155 * daySpdK;
          let spd = Math.hypot(this.vx, this.vy) || 1;
          this.vx += ((this.vx / spd) * (targetSpd - spd) * 1.6 + Math.cos(now * 2.3 + this.idx) * 120) * dt;
          this.vy += ((this.vy / spd) * (targetSpd - spd) * 1.6 + Math.sin(now * 5.6 + this.idx) * (pinnedCor ? 95 : 210) - (this.y - (pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.50))) * (pinnedCor ? 2.4 : 0.48)) * dt;
        }
      }
    } else if (this.form === 'swallow') {
      // 折纸雨燕：敏捷掠飞 + 周期性俯冲弧线，低掠水面激起灵动水波
      const diving = now < this.swallowDiveUntil;
      const targetSpd = (diving ? 540 : 355) * daySpdK;
      let spd = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / spd, uy = this.vy / spd;
      this.vx += (ux * (targetSpd - spd) * 2.2) * dt;
      this.vy += (uy * (targetSpd - spd) * 2.2 + Math.sin(now * 4.6 + this.idx) * (pinnedCor ? 90 : 220) - (this.y - (pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.46))) * (pinnedCor ? 2.6 : 0.52)) * dt;
      if (Math.abs(this.vx) < 160) this.vx += (this.vx >= 0 ? 1 : -1) * 260 * dt;
    } else if (this.form === 'bat') {
      // 折纸夜蝠：夜间活力翻倍 + 偶发声波脉冲 + 寻找顶栏下沿/悬空窗底倒挂休憩！
      const nightBoost = dayPhase() === 'night' ? 1.25 : 0.92;
      const targetSpd = 235 * nightBoost;
      let spd = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / spd, uy = this.vy / spd;
      this.vx += (ux * (targetSpd - spd) * 1.8) * dt;
      this.vy += (uy * (targetSpd - spd) * 1.8 + Math.sin(now * 6.2 + this.idx) * (pinnedCor ? 95 : 210) - (this.y - (pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.34))) * (pinnedCor ? 2.6 : 0.55)) * dt;
      if (now >= this.nextSonicAt) {
        this.nextSonicAt = now + rand(7.5, 13.5);
        this.sonicUntil = now + 0.95;
        // 声波脉冲扫过附近纸团将其震飞
        for (const o of planes) {
          if (o !== this && o.mode === 'ball' && Math.hypot(o.x - this.x, o.y - this.y) < 180) {
            o.vx = (o.x >= this.x ? 1 : -1) * 440;
            o.vy = -340;
          }
        }
      }
      // 白天或低速掠过顶栏下沿时有概率倒挂小憩！（仅自由模式触发，绝不劫持底部/Dock/窗顶固定区）
      if (curEffZone === 'free' && on('onbar', '1') && now >= this.perchCd && this.y < top + half + 28 && spd < 320 && Math.random() < (dayPhase() === 'night' ? 0.008 : 0.025)) {
        this.mode = 'perch';
        this.batHang = true;
        this.perch = { kind: 'ceiling', l: half, r: space.w - half, y: top + this.size * 0.34 };
        this.y = this.perch.y;
        this.vx = 0; this.vy = 0;
        this.perchUntil = now + rand(4.5, 8.5);
        this.lastKey = '';
        this.draw(true);
        return 360;
      }
    } else if (this.form === 'koi') {
      // 折纸锦鲤腾空跃龙门：抛物线重落，若空中附近有花环靶则略微顺势靠拢冲关！
      this.vy += 1120 * dt;
      this.vx *= Math.max(0.65, 1 - 0.22 * dt);
      if (now < this.koiLeapBoost && props.length) {
        const ringPr = props.find(pr => pr.kind === 'ring' && Math.hypot(pr.x - this.x, pr.y - this.y) < 260);
        if (ringPr) {
          const dx = ringPr.x - this.x, dy = ringPr.y - this.y, d = Math.hypot(dx, dy) || 1;
          this.vx += (dx / d) * 420 * dt;
          this.vy += (dy / d) * 340 * dt;
        }
      }
    } else if (this.form === 'fox') {
      this.vy += 1180 * dt;
      this.vx *= Math.max(0.6, 1 - 0.2 * dt);
    } else if (this.form === 'phoenix') {
      // 折纸火凤：优雅展翼巡航 + 治愈附近裂纹
      const targetSpd = 275 * daySpdK;
      let spd = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / spd, uy = this.vy / spd;
      this.vx += (ux * (targetSpd - spd) * 1.6) * dt;
      this.vy += (uy * (targetSpd - spd) * 1.6 + Math.sin(now * 3.4 + this.idx) * (pinnedCor ? 85 : 165) - (this.y - (pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.38))) * (pinnedCor ? 2.6 : 0.55)) * dt;
      if (scarClusters.length && now > this.healCd) {
        const healed = healScarNear(this.x, this.y, 92);
        if (healed) { this.healCd = now + 1.6; spawnBurst('lotus', healed.x, healed.y); }
      }
    } else if (this.form === 'ufo') {
      // 折纸飞碟：反重力平稳悬滑，匀速横移+轻盈正弦浮沉（固定区严格贴合所属走廊巡航线，绝不飞升脱离！）
      const targetSpd = (this.ufoBeamTarget ? 115 : (pinnedCor ? 168 : 210)) * daySpdK;
      const dirX = this.vx >= 0 ? 1 : -1;
      this.vx += (dirX * targetSpd - this.vx) * Math.min(1, dt * 3.5);
      if (Math.abs(this.vx) < 85) this.vx = dirX * 145;
      const cruiseY = pinnedCor
        ? (pinnedCor.cruiseY + Math.sin(now * 2.4 + this.idx) * 12)
        : (top + (floor - top) * (this.ufoBeamTarget ? 0.62 : 0.34) + Math.sin(now * 2.1 + this.idx) * 42);
      this.vy += ((cruiseY - this.y) * (pinnedCor ? 5.2 : 2.4) - this.vy * 3.0) * dt;
    } else if (this.form === 'crab') {
      // 折纸螃蟹腾空态：干脆落向最近桌面/Dock/窗口顶开始横行巡逻
      this.vy += 1180 * dt;
      this.vx *= Math.max(0.5, 1 - 0.3 * dt);
    } else if (this.form === 'crane') {
      const targetSpd = 215 * daySpdK;
      let spd = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / spd, uy = this.vy / spd;
      this.vx += (ux * (targetSpd - spd) * 1.4) * dt;
      this.vy += (uy * (targetSpd - spd) * 1.4 + Math.sin(now * 3.8 + this.idx) * (pinnedCor ? 85 : 165) - (this.y - (pinnedCor ? pinnedCor.cruiseY : (top + (floor - top) * 0.50))) * (pinnedCor ? 2.6 : 0.55)) * dt;
      if (Math.abs(this.vx) < 95) this.vx += (this.vx >= 0 ? 1 : -1) * 180 * dt;
      if (scarClusters.length && now > this.healCd) {
        const cl = scarClusters.find(c => !c.repairing && c.marks.length);
        if (cl) {
          const tx = cl.x + cl.w * 0.5, ty = cl.y + cl.h * 0.5;
          const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
          if (d > 12 && d < 520) { this.vx += (dx / d) * 260 * dt; this.vy += (dy / d) * 260 * dt; }
        }
        const healed = healScarNear(this.x, this.y, 76);
        if (healed) {
          this.healCd = now + 1.4;
          spawnBurst('stars', healed.x, healed.y);
          showTip(healed.x, healed.y - 26, L('千纸鹤衔风治愈了一处裂纹 ✨', 'Crane gently healed a crack ✨'), 2.0);
        }
      }
      if (now > this.danceCd) {
        const mate = planes.find(o => o !== this && o.form === 'crane' && o.mode === 'glide' && Math.hypot(o.x - this.x, o.y - this.y) < 88);
        if (mate) {
          this.danceCd = mate.danceCd = now + 5.5;
          spawnBurst('hearts', (this.x + mate.x) / 2, (this.y + mate.y) / 2);
          showTip((this.x + mate.x) / 2, (this.y + mate.y) / 2 - 28, L('两只千纸鹤在空中翩翩共舞 ♥', 'Two origami cranes dancing ♥'), 2.1);
        }
      }
    } else if (this.form === 'frog') {
      this.vy += 1280 * dt;
      this.vx *= (1 - 0.15 * dt);
      if (Math.abs(this.vx) > 20) this.frogFace = this.vx >= 0 ? 1 : -1;
      // 场景 2：跳跳蛙玩够后在高跳抛物线最高点（失重瞬间）顺势展翅变成天空系折纸！
      if (formPref() === 'party' && this.y < floor - 175 && Math.abs(this.vy) < 68 && this.canAutoMorph(22) && Math.random() < 0.40) {
        this.autoMorphTo(['crane', 'butterfly', 'plane', 'dragon'], { vx: this.frogFace * rand(220, 310), vy: -80 });
        return motionMs();
      }
    } else if (this.form === 'shuriken') {
      if (pinnedCor) {
        this.ricochetsLeft = Math.max(this.ricochetsLeft || 0, 2);
        const sDir = (this.vx || 1) >= 0 ? 1 : -1;
        const targetSpd = 285 * daySpdK;
        this.vx += (sDir * targetSpd - this.vx) * Math.min(1, dt * 3.4);
        const waveY = pinnedCor.cruiseY + Math.sin(now * 4.8 + this.idx) * 10;
        this.vy += ((waveY - this.y) * 4.6 - this.vy * 2.8) * dt;
      } else {
        this.vy += (this.ricochetsLeft > 0 ? 45 : 220) * dt;
        const dragK = this.ricochetsLeft > 0 ? 0.08 : 0.45;
        this.vx *= Math.max(0.5, 1 - dragK * dt);
        this.vy *= Math.max(0.5, 1 - dragK * dt);
        if (this.ricochetsLeft <= 0 && Math.hypot(this.vx, this.vy) < 420) {
          if (formPref() === 'party' && this.canAutoMorph(18)) {
            this.autoMorphTo(['crane', 'plane', 'dragon', 'butterfly'], { vx: (this.vx >= 0 ? 1 : -1) * 280, vy: -120 });
            return motionMs();
          }
          if (Math.hypot(this.vx, this.vy) < 340) {
            this.ricochetsLeft = 2;
            this.vx = (this.vx >= 0 ? 1 : -1) * 560;
            this.vy = -180;
          }
        }
      }
    } else if (this.form === 'boat') {
      this.vy += 760 * dt;
      this.vx *= Math.max(0.6, 1 - 0.35 * dt);
    } else if (this.form === 'rocket') {
      if (pinnedCor) {
        this.rocketEnd = now + 3.0;
        const rDir = (this.vx || 1) >= 0 ? 1 : -1;
        const targetSpd = 245 * daySpdK;
        this.vx += (rDir * targetSpd - this.vx) * Math.min(1, dt * 3.6);
        const waveY = pinnedCor.cruiseY + Math.sin(now * 4.2 + this.idx) * 12;
        this.vy += ((waveY - this.y) * 4.8 - this.vy * 2.8) * dt;
        this.pushTrail();
      } else {
        let spd = Math.hypot(this.vx, this.vy) || 1;
        const ux = this.vx / spd, uy = this.vy / spd;
        this.vx += (ux * 640 + Math.sin(now * 11 + this.idx) * 120) * dt;
        this.vy += (uy * 640 - 110) * dt;
        if (spd > 1650) { this.vx = ux * 1650; this.vy = uy * 1650; }
        this.pushTrail();
        if (now >= this.rocketEnd || (this.y < top + 82 && this.vy < -180)) {
          this.rocketFirework();
          return 120;
        }
      }
    } else if (pinnedCor) {
      // 固定底部/Dock/窗顶走廊里的纸飞机：平稳低空滑翔波浪巡航（不再与高升力拉扯死顶走廊天花板）
      const pDir = (this.vx || 1) >= 0 ? 1 : -1;
      const targetCruise = spec.cruise * 0.72 * daySpdK;
      this.vx += (pDir * targetCruise - this.vx) * Math.min(1, dt * 3.2);
      const waveY = pinnedCor.cruiseY + Math.sin(now * 3.2 + this.idx) * 11;
      this.vy += ((waveY - this.y) * 4.4 - this.vy * 2.6) * dt;
    } else {
      // 经典纸飞机：严格正交气动升力（L · v === 0）+ 高空自然平飞/压头配平（杜绝死顶屏幕上半区！）
      let spd = Math.hypot(this.vx, this.vy);
      if (spd < 110) {
        this.vx += (this.vx >= 0 ? 1 : -1) * 240 * dt;
        spd = Math.hypot(this.vx, this.vy);
      }
      const ux = this.vx / spd, uy = this.vy / spd;
      const drag = spec.drag * spd * spd + (spd > spec.cruise * 1.45 ? (spd - spec.cruise * 1.45) * 0.42 : 0);
      const spanH = Math.max(320, floor - top);
      const ceilZone = top + Math.max(210, spanH * 0.26);
      const altT = this.y < ceilZone ? clamp((ceilZone - this.y) / Math.max(1, ceilZone - (top + half)), 0, 1) : 0;
      const liftMag = Math.min(spec.g * 1.18, spec.lift * spd * 1.46) * (1 - altT * 0.58);
      const sgn = ux >= 0 ? 1 : -1;
      this.vx += (-ux * drag + sgn * uy * liftMag) * dt;
      this.vy += (-uy * drag - sgn * ux * liftMag + spec.g) * dt;
      if (altT > 0 && !this.carpetMode) {
        this.vy += altT * spec.g * 0.48 * dt;
      }
      const targetCruise = spec.cruise * daySpdK;
      if (spd < targetCruise && !this.onFire) {
        this.vx += ux * 140 * dt;
        this.vy += (uy * 60 - 12 * (1 - altT)) * dt;
      } else if (daySpdK < 0.9 && spd > targetCruise * 1.15 && !this.onFire && !this.propGoal) {
        this.vx *= (1 - 0.45 * dt);
        this.vy *= (1 - 0.45 * dt);
      }

      if (this.model === 'boomerang' && this.returnActive) {
        const dx = this.homeX - this.x, dy = this.homeY - this.y, d = Math.hypot(dx, dy);
        if (d < 58) {
          this.returnActive = false;
          this.startLoop(1, false);
          showTip(this.x, this.y - 24, L('回旋飞回手边啦！', 'Boomerang right back!'), 1.8);
        } else {
          this.vx += (dx / d) * 680 * dt;
          this.vy += (dy / d) * 680 * dt;
        }
      }

      if (this.carpetMode) {
        if (now >= this.carpetEnd) {
          this.carpetMode = false;
        } else {
          this.vy += (barTop(space) + 115 - this.y) * 5.0 * dt;
          if (now >= this.nextBombAt) {
            this.nextBombAt = now + 0.36;
            const by = clamp(rand(barTop(space) + 180, floor - 140), barTop(space) + 160, floor - 80);
            spawnBurst('bomb', this.x, this.y + 18, {
              vx: this.vx * 0.18, vy: 160, floorY: by,
              onHit: (hx, hy) => {
                const wid = findWinAt(hx, hy);
                addScar(wid, hx, hy, isHeavyChaos() ? 0.85 : 0.55, false);
                spawnBurst('impact', hx, hy, { ammo: ammoMode() });
              },
            });
          }
        }
      } else if (this.idx > 0 && planes[0] && planes[0].form === 'plane' && planes[0].mode === 'glide' && !isRampage() && !this.returnActive && !this.airdropTarget && !this.bombTarget) {
        const lead = planes[0];
        const side = this.idx % 2 === 1 ? 1 : -1;
        const rank = Math.ceil(this.idx / 2);
        const tx = lead.x - Math.cos(lead.ang) * (76 * rank) - Math.sin(lead.ang) * (54 * rank * side);
        const ty = lead.y - Math.sin(lead.ang) * (76 * rank) + Math.cos(lead.ang) * (54 * rank * side);
        const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
        if (d > 42 && d < 520) { this.vx += (dx / d) * 260 * dt; this.vy += (dy / d) * 260 * dt; }
      } else if (isRampage() && !this.bombTarget && now >= this.nextDiveAt) {
        this.nextDiveAt = now + rand(2.2, 4.0);
        const visWins = winField.list;
        const pickW = visWins.length ? any(visWins) : null;
        let tx = rand(space.w * 0.14, space.w * 0.86);
        let ty = rand(barTop(space) + 120, floor - 130);
        if (pickW) {
          for (let tries = 0; tries < 6; tries++) {
            const cx = clamp(rand(pickW.x + 36, pickW.x + pickW.w - 36), 60, space.w - 60);
            const cy = clamp(rand(pickW.y + 24, pickW.y + Math.min(200, pickW.h - 24)), barTop(space) + 80, floor - 90);
            if (frontWinAt(cx, cy)?.id === pickW.id) { tx = cx; ty = cy; break; }
          }
        }
        const dx = tx - this.x, dy = ty - this.y, d = Math.max(1, Math.hypot(dx, dy));
        const diveV = Math.min(spec.maxV * 0.65, 1320);
        this.vx = (dx / d) * diveV; this.vy = (dy / d) * diveV;
        this.bombTarget = { x: tx, y: ty, winId: findWinAt(tx, ty), tMax: now + 1.3 };
      }

      if (this.model === 'bomber' && isChaos() && !this.carpetMode && now >= this.nextBombAt) {
        this.nextBombAt = now + rand(3.5, 6.0);
        const by = clamp(this.y + rand(120, 260), barTop(space) + 120, floor - 80);
        spawnBurst('bomb', this.x, this.y + 18, {
          vx: this.vx * 0.25, vy: 120, floorY: by,
          onHit: (hx, hy) => {
            const wid = findWinAt(hx, hy);
            addScar(wid, hx, hy, isHeavyChaos() ? 0.75 : 0.55, false);
            spawnBurst('impact', hx, hy);
          },
        });
      }
    }

    // 飞碟释放后的 2.5s 反重力失重漂浮浮力
    if (now < this.antiGravUntil && this.mode === 'glide') {
      this.vy = clamp(this.vy - 920 * dt, -120, 42);
      this.vx *= Math.exp(-dt * 0.6);
    }

    let spd = Math.hypot(this.vx, this.vy);
    const maxV = this.form === 'shuriken' ? 2850 : spec.maxV;
    if (spd > maxV) { this.vx = (this.vx / spd) * maxV; this.vy = (this.vy / spd) * maxV; spd = maxV; }
    if (spd > stats.maxSpd) { stats.maxSpd = spd; markStats(); }

    // 许愿星主动追逐引导（无论自由区或底部/Dock/窗顶，全场折纸伙伴都会冲去接星！）
    const starsNow = activeLuckyStars();
    if (starsNow.length && this.mode === 'glide') {
      const targetStar = starsNow.slice().sort((a, b) => Math.hypot(a.wx - this.x, a.wy - this.y) - Math.hypot(b.wx - this.x, b.wy - this.y))[0];
      if (targetStar) {
        const sdx = targetStar.wx - this.x, sdy = targetStar.wy - this.y, sd = Math.hypot(sdx, sdy) || 1;
        if (sd < 640) {
          this.vx += (sdx / sd) * 520 * dt;
          this.vy += (sdy / sd) * 460 * dt;
        }
      }
    }

    // 固定区低空灵动走廊硬约束（Dock / 窗顶 / 底部）：全部 15 模型严格限域巡航、触边平滑掉头，彻底根治飞碟及飞行形态漂出固定区！
    if (pinnedCor) {
      if (curEffZone === 'dock' && pinnedCor.kind === 'dock') this.wantDock = false;
      if (curEffZone === 'win' && pinnedCor.kind === 'win') this.wantWin = false;
      const isGroundStepper = ['frog', 'boat', 'crab', 'koi', 'fox'].includes(this.form);
      const isPerchFlyer = this.form === 'crane' || this.form === 'butterfly' || this.form === 'bat';
      const wantCorPerch = isPerchFlyer && now >= (this.corFlyUntil || 0);
      if (wantCorPerch) {
        this.vy += ((pinnedCor.surfaceY + 6 - this.y) * 4.5 - this.vy * 2.2) * dt;
      }
      if (!isGroundStepper && !wantCorPerch) {
        if (this.y < pinnedCor.minY + 12) this.vy += (pinnedCor.cruiseY - this.y) * 5.2 * dt;
        if (this.y > pinnedCor.maxY - 6 && this.vy > 0) this.vy = -Math.max(45, Math.abs(this.vy) * 0.45);
        this.vy = clamp(this.vy, -125, 125);
      } else if (this.y < pinnedCor.minY) {
        this.vy = Math.max(this.vy, 60);
      }
      if (this.x < pinnedCor.minX + 14 && this.vx < 0) this.vx += (pinnedCor.minX + 36 - this.x) * 6.5 * dt;
      if (this.x > pinnedCor.maxX - 14 && this.vx > 0) this.vx += (pinnedCor.maxX - 36 - this.x) * 6.5 * dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // 固定区硬边界夹紧与触边平滑掉头（0 越界逃逸！水平飞行系触边镜像翻转，杜绝经过 90° 头朝下直扎 Dock）
    let snappedCorTurn = false;
    if (pinnedCor) {
      const marginX = 6;
      if (this.x < pinnedCor.minX - marginX) {
        this.x = pinnedCor.minX - marginX;
        this.vx = Math.max(95, Math.abs(this.vx) * 0.85);
        snappedCorTurn = true;
      } else if (this.x > pinnedCor.maxX + marginX) {
        this.x = pinnedCor.maxX + marginX;
        this.vx = -Math.max(95, Math.abs(this.vx) * 0.85);
        snappedCorTurn = true;
      }
      if (snappedCorTurn && ['rocket', 'plane', 'swallow', 'phoenix', 'crane'].includes(this.form)) {
        this.vy = clamp(this.vy * 0.35, -35, 35);
        this.ang = Math.atan2(this.vy, this.vx);
      }
      if (this.y < pinnedCor.minY) {
        this.y = pinnedCor.minY;
        this.vy = Math.max(20, Math.abs(this.vy) * 0.35);
      } else if (this.y >= pinnedCor.maxY) {
        const isGroundOrReadyPerch = ['frog', 'boat', 'crab', 'koi', 'fox'].includes(this.form)
          || ((this.form === 'crane' || this.form === 'butterfly' || this.form === 'bat') && now >= (this.corFlyUntil || 0));
        if (isGroundOrReadyPerch && this.vy >= 0) {
          this.y = pinnedCor.surfaceY;
          this.landOn(
            { kind: pinnedCor.kind, id: pinnedCor.id, x: this.x, y: pinnedCor.surfaceY, l: pinnedCor.minX, r: pinnedCor.maxX },
            this.x,
            { noAutoMorph: true }
          );
          if (this.mode === 'perch' && this.form !== 'frog') this.perchUntil = now + rand(1.6, 2.8) / livelyMul();
          return (this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox') ? motionMs() : 300;
        }
        this.y = pinnedCor.maxY;
        this.vy = -Math.max(20, Math.abs(this.vy) * 0.35);
      }
    }
    stats.distM += Math.hypot(this.x - prevX, this.y - prevY) / 140;
    if (Math.random() < 0.04) markStats();

    const targetAng = Math.atan2(this.vy, this.vx);
    if (pinnedCor && ['rocket', 'plane', 'swallow', 'phoenix', 'crane'].includes(this.form) && Math.abs(wrapPi(targetAng - this.ang)) > Math.PI * 0.65) {
      this.ang = targetAng;
    } else {
      let diff = wrapPi(targetAng - this.ang);
      this.ang = wrapPi(this.ang + diff * Math.min(1, dt * 15));
    }

    // 游龙 4 节物理脊柱 IK 约束 + 行波摆尾（光滑弯弧，绝不折角堆叠！）
    if (this.form === 'dragon') this.updateDragonSpine(dt);

    if (this.bombTarget) {
      if (now > this.bombTarget.tMax) {
        this.bombTarget = null;
      } else if (Math.hypot(this.x - this.bombTarget.x, this.y - this.bombTarget.y) < 46) {
        const bt = this.bombTarget;
        this.bombTarget = null;
        if (isChaos()) {
          this.slamWindowSurface(bt.winId, bt.x, bt.y);
          if (this.mode !== 'respawn') this.draw(true);
          return motionMs();
        }
      }
    }

    this.seekProps(dt);
    this.tryProps(dt);
    if (this.tryCapybaraLink(dt)) return motionMs();
    this.tryFleetLink(dt);
    // 飞行宠擦过窗口折纸书签卷角时偶发顺路揭开
    if (cornerNote && this.mode === 'glide' && now - cornerNote.born > 1.8) {
      const cnx = cornerNote.x + cornerNote.w * 0.5, cny = cornerNote.y + cornerNote.h * 0.5;
      if (Math.hypot(this.x - cnx, this.y - cny) < 32 && Math.random() < 0.18) {
        peelCornerNote(this);
      }
    }

    // 灵动岛边缘轻停（仅自由态蝴蝶/千纸鹤缓飞掠过闭合灵动岛肩部时自然落脚）
    if (curEffZone === 'free' && (this.form === 'butterfly' || this.form === 'crane') && this.mode === 'glide' && space.island && !space.island.open && now >= this.perchCd && spd < 280) {
      const isl = space.island;
      const islMidX = isl.x + isl.w * 0.5;
      const side = this.x >= islMidX ? 1 : -1;
      const sx = isl.x + (side > 0 ? isl.w - 10 : 10);
      const sy = isl.y + isl.h + this.size * 0.12;
      if (Math.abs(this.x - sx) < 34 && Math.abs(this.y - sy) < 34 && Math.random() < 0.28) {
        this.mode = 'perch';
        this.perch = { kind: 'island', side, l: sx - 8, r: sx + 8, y: sy };
        this.x = sx; this.y = sy; this.vx = 0; this.vy = 0;
        this.perchUntil = now + rand(3.5, 6.5);
        this.trail.length = 0;
        this.lastKey = '';
        this.draw(true);
        return 420;
      }
    }

    // 四壁、顶栏、Dock、窗口边界碰撞与平台落脚
    if (this.x < half) {
      if (curEffZone === 'free' && on('onwall', '1') && spd < 380 && now >= this.perchCd && this.y > top + 80 && this.y < floor - 90 && Math.random() < 0.16) {
        this.sendToZone('wall', { dir: -1, y: this.y, freeWallDur: rand(5.0, 8.5) });
        return motionMs(true);
      }
      this.x = half; this.handleEdgeImpact('wall', 'screen', 6, this.y, 1, 0);
    } else if (this.x > space.w - half) {
      if (curEffZone === 'free' && on('onwall', '1') && spd < 380 && now >= this.perchCd && this.y > top + 80 && this.y < floor - 90 && Math.random() < 0.16) {
        this.sendToZone('wall', { dir: 1, y: this.y, freeWallDur: rand(5.0, 8.5) });
        return motionMs(true);
      }
      this.x = space.w - half; this.handleEdgeImpact('wall', 'screen', space.w - 6, this.y, -1, 0);
    }
    if (this.y < top + half) {
      const res = this.handleEdgeImpact('bar', 'screen', this.x, Math.max(6, top), 0, 1);
      if (res === 'pierce') this.y = top + half + 6;
      else if (res !== 'stuck') this.y = top + half;
      if (this.mode === 'glide' && res !== 'morph') {
        this.vy = Math.max(this.vy, 175);
        if (Math.abs(this.vx) < 170) this.vx = (this.vx >= 0 ? 1 : -1) * 230;
        this.ang = Math.atan2(this.vy, this.vx);
      }
    } else if (this.y > floor - half && this.vy >= 0) {
      const wantLand = this.form === 'frog' || this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox' || (spd < 420 && !this.onFire && !isRampage() && !CONTINUOUS_FORMS.has(this.form) && Math.random() < 0.34);
      if (wantLand) {
        if (this.form === 'frog' && isChaos() && this.vy > 680) addScar('screen', this.x, floor - 8, 0.45, false);
        this.landOn({ kind: 'floor', x: this.x, y: floor - floorFootOffset(this.form, this.size), l: half, r: space.w - half }, this.x, { noAutoMorph: curEffZone !== 'free' });
        return (this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox') ? motionMs() : 320;
      }
      this.y = floor - half;
      this.handleEdgeImpact('floor', 'screen', this.x, floor - 6, 0, -1);
    }

    if (this.mode === 'glide' && now >= this.passThroughUntil) {
      if ((curEffZone === 'free' || curEffZone === 'dock') && space.dock && space.dock.pos === 0 && this.x > space.dock.x + 12 && this.x < space.dock.x + space.dock.w - 12 && this.vy > 0 && prevY <= space.dock.y + 8 && this.y + half * 0.6 >= space.dock.y) {
        const wantLand = this.form === 'frog' || this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox' || (spd < 440 && !this.onFire && !isRampage() && !CONTINUOUS_FORMS.has(this.form) && Math.random() < 0.45);
        if (wantLand) {
          if (this.form === 'boat' || this.form === 'koi') spawnBurst('water_wave', this.x, space.dock.y, { dir: this.boatDir });
          this.landOn({ kind: 'dock', x: this.x, y: space.dock.y - surfaceFootOffset(this.form, this.size), l: space.dock.x + half, r: space.dock.x + space.dock.w - half }, this.x, { noAutoMorph: curEffZone !== 'free' });
          if (this.form === 'frog' && this.frogChainJumps > 0) this.frogJumpAt = now + 0.16;
          return (this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox') ? motionMs() : 320;
        }
        this.y = space.dock.y - half * 0.6;
        this.handleEdgeImpact('dock', 'screen', this.x, space.dock.y, 0, -1);
      }
      if (space.dock && space.dock.pos !== 0 && this.y >= space.dock.y && this.y <= space.dock.y + space.dock.h) {
        if (space.dock.pos === 1 && this.vx < 0 && this.x - half <= space.dock.x + space.dock.w) {
          this.x = space.dock.x + space.dock.w + half;
          this.handleEdgeImpact('dock', 'screen', space.dock.x + space.dock.w, this.y, 1, 0);
        } else if (space.dock.pos === 2 && this.vx > 0 && this.x + half >= space.dock.x) {
          this.x = space.dock.x - half;
          this.handleEdgeImpact('dock', 'screen', space.dock.x, this.y, -1, 0);
        }
      }

      const minSideGap = Math.max(190, this.size * 2.2);
      const flyPerchMinY = top + (floor - top) * 0.42;
      const bounceTopMinY = top + Math.max(265, (floor - top) * 0.26);
      const allowWinPerch = curEffZone === 'win' || (curEffZone === 'free' && on('onwin', '1'));
      for (const entry of winField.entries) {
        const w = entry.w;
        if (this.ignoreWinId === w.id && now < this.ignoreWinUntil) continue;
        if (this.vy > 0 && prevY <= w.y + 8 && this.y + half * 0.6 >= w.y) {
          const wb = allowWinPerch ? winPerchSpotAt(w, entry.idx, half, this.x) : null;
          if (wb) {
            const groundKind = this.form === 'frog' || this.form === 'crab' || this.form === 'fox' || ((this.form === 'boat' || this.form === 'koi') && w.w >= 300);
            const flyCanLand = !groundKind && !CONTINUOUS_FORMS.has(this.form) && spd < 420 && !this.onFire && !isRampage() && (curEffZone === 'win' || w.y >= flyPerchMinY) && now >= this.perchCd && Math.random() < (curEffZone === 'win' ? 0.42 : 0.15);
            if (groundKind || flyCanLand) {
              if (this.form === 'frog' && isChaos() && this.vy > 640 && now >= this.chaosHitCd) {
                this.chaosHitCd = now + 0.85;
                addScar(w.id, this.x, w.y, isHeavyChaos() ? 0.65 : 0.5, false);
                if (now >= this.impactFxCd) { this.impactFxCd = now + 0.45; spawnBurst('impact', this.x, w.y, { ammo: ammoMode() }); }
              }
              this.landOn({ kind: 'win', id: w.id, x: this.x, y: w.y - surfaceFootOffset(this.form, this.size), l: wb.l, r: wb.r }, this.x, { noAutoMorph: curEffZone === 'win' });
              if (this.mode === 'perch' && curEffZone === 'win') this.perchUntil = now + rand(1.1, 2.3) / livelyMul();
              return (this.form === 'boat' || this.form === 'crab' || this.form === 'koi' || this.form === 'fox') ? motionMs(false) : 360;
            }
          }
          // 仅对多窗 2D 并集的真正外轮廓顶边、且上方有 >= 265px 开阔天际时才硬反弹（彻底消除内部接缝与顶部窄道卡死）
          if (w.y >= bounceTopMinY && segContains(entry.outerTopSegs, this.x, 6)) {
            const res = this.handleEdgeImpact('win_top', w.id, this.x, w.y, 0, -1);
            if (res !== 'pierce' && res !== 'stuck' && res !== 'escape') this.y = w.y - half * 0.6;
            break;
          }
        }
        if (this.y > w.y + 16 && this.y < w.y + w.h - 16 && (spd > 580 || this.form === 'shuriken')) {
          if (this.vx > 0 && segContains(entry.outerLeftSegs, this.y, 6) && outerSideHasClearance(entry, 'left', this.y, minSideGap) && prevX <= w.x + 6 && this.x + half * 0.5 >= w.x) {
            const res = this.handleEdgeImpact('win_side', w.id, w.x, this.y, -1, 0);
            if (res !== 'stuck' && res !== 'escape') this.x = w.x - half * 0.55;
            break;
          }
          if (this.vx < 0 && segContains(entry.outerRightSegs, this.y, 6) && outerSideHasClearance(entry, 'right', this.y, minSideGap) && prevX >= w.x + w.w - 6 && this.x - half * 0.5 <= w.x + w.w) {
            const res = this.handleEdgeImpact('win_side', w.id, w.x + w.w, this.y, 1, 0);
            if (res !== 'stuck' && res !== 'escape') this.x = w.x + w.w + half * 0.55;
            break;
          }
        }
      }
    }

    // 多宠空中碰撞趣味整活
    if (planes.length >= 2 && this.mode === 'glide' && this.form === 'plane' && now > this.dizzyUntil) {
      for (const o of planes) {
        if (o.idx <= this.idx || o.mode !== 'glide' || o.form !== 'plane' || now <= o.dizzyUntil) continue;
        if (Math.hypot(o.x - this.x, o.y - this.y) < this.size * 0.44 && Math.hypot(o.vx - this.vx, o.vy - this.vy) > 460) {
          this.dizzyUntil = o.dizzyUntil = now + 2.5;
          spawnBurst('confetti', (this.x + o.x) / 2, (this.y + o.y) / 2, { stamp: isComic() ? L('撞机!', 'CRASH!') : '' });
          if (Math.random() < 0.5) {
            this.crumpleToBall(-this.vx * 0.55, -240, L('空中撞机揉成纸团了 @_@', 'Mid-air crash @_@'));
          } else {
            const tvx = this.vx; this.vx = o.vx * 0.8; o.vx = tvx * 0.8; this.vy = -220; o.vy = 180;
            showTip((this.x + o.x) / 2, (this.y + o.y) / 2 - 24, L('空中擦肩撞机！@_@', 'Dogfight bonk! @_@'), 1.8);
          }
          break;
        }
      }
    }

    // 通用滞留防卡死哨兵：巡航态若 1.1s 内净位移不足 38px，自动开启穿障并向开阔中屏平稳脱困
    if (this.mode === 'glide' && !(this.form === 'butterfly' && this.bfTarget)) {
      if (!this.stallAt) { this.stallAt = now; this.stallX = this.x; this.stallY = this.y; }
      else if (now - this.stallAt >= 1.1) {
        if (Math.hypot(this.x - this.stallX, this.y - this.stallY) < 38) {
          this.passThroughUntil = now + 1.4;
          this.vx = (this.x < space.w * 0.5 ? 1 : -1) * rand(260, 360);
          this.vy = this.y < top + (floor - top) * 0.5 ? rand(190, 280) : -rand(190, 260);
          this.ang = Math.atan2(this.vy, this.vx);
        }
        this.stallAt = now; this.stallX = this.x; this.stallY = this.y;
      }
    }

    if (isFxOn() && (this.onFire || this.mode === 'loop' || this.form === 'rocket' || spd > 920)) this.pushTrail();
    else if (this.trail.length) this.trail.length = 0;

    this.draw(false);
    const dragonActive = this.form === 'dragon' && this.curT > 0 && now - this.curT < 0.55;
    const squashing = this.impactSquashDur > 0 && now < this.impactSquashAt + this.impactSquashDur;
    return motionMs(squashing || dragonActive || spd > 460 || this.onFire || this.form === 'rocket' || this.form === 'shuriken');
  }

  updateDragonSpine(dt) {
    const sz = this.currentRenderSize();
    const onBarOrWall = this.perch?.kind === 'topbar' || this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock';
    const segLens = [sz * 0.22, sz * 0.21, sz * 0.21, sz * 0.20];
    // 防断头/瞬移护栏：按当前缩放尺寸 effSize 严密锁定节距，距离超界立即沿龙头朝向无痕重排！
    const detached = this.dragonSpine.length !== 4
      || Math.hypot(this.dragonSpine[0].x - this.x, this.dragonSpine[0].y - this.y) > sz * 0.95;
    if (detached) {
      this.dragonSpine = [];
      let distAcc = 0;
      for (let k = 0; k < 4; k++) {
        distAcc += segLens[k];
        this.dragonSpine.push({
          x: this.x - Math.cos(this.ang) * distAcc,
          y: this.y - Math.sin(this.ang) * distAcc,
          ang: this.ang,
        });
      }
      return;
    }
    let px = this.x, py = this.y, pAng = this.ang;
    const spdK = clamp(Math.hypot(this.vx, this.vy) / 310, 0.55, 1.35);
    const waveAmp = onBarOrWall ? (sz * 0.042) : (sz * 0.082 * spdK);
    const maxBend = onBarOrWall ? 0.34 : 0.64;
    const onWallKind = this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock';
    const wallIn = -(this.wallDir || -1);
    const wallBaseX = this.perch?.x ?? this.x;
    for (let k = 0; k < 4; k++) {
      const L = segLens[k];
      const j = this.dragonSpine[k];
      const perp = pAng + Math.PI * 0.5;
      const wave = Math.sin(now * 6.8 - (k + 1) * 0.95) * waveAmp * dt * 6.0;
      j.x += Math.cos(perp) * wave;
      j.y += Math.sin(perp) * wave;

      let lAng = Math.atan2(j.y - py, j.x - px);
      const backAng = wrapPi(pAng + Math.PI);
      const rel = clamp(wrapPi(lAng - backAng), -maxBend, maxBend);
      lAng = wrapPi(backAng + rel);
      j.x = px + Math.cos(lAng) * L;
      j.y = py + Math.sin(lAng) * L;
      if (onWallKind) {
        j.x = wallIn > 0 ? Math.max(wallBaseX - 2, j.x) : Math.min(wallBaseX + 2, j.x);
      }
      j.ang = wrapPi(Math.atan2(py - j.y, px - j.x));
      px = j.x; py = j.y; pAng = j.ang;
    }
  }

  pushTrail() {
    if (!isFxOn()) { this.trail.length = 0; return; }
    const maxPts = planes.length > 6 ? 4 : 7;
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(this.x - last.x, this.y - last.y) >= 8) {
      this.trail.push({ x: this.x, y: this.y });
      while (this.trail.length > maxPts) this.trail.shift();
    }
  }

  draw(force = false) {
    if (!space || space.full || this.mode === 'respawn') return;
    const mf = morphFile();

    // 特态 1：戴在卡皮巴拉头顶的全皮肤同步「迷你折纸将军帽」
    if (this.mode === 'perch' && this.perch?.kind === 'capy') {
      const sz = Math.round(this.hatSize || 42);
      const cw = sz + 12, ch = sz + 12;
      const lx = +clamp(this.x - cw / 2, 0, space.w - cw).toFixed(1);
      const ly = +clamp(this.y - ch / 2, 0, space.h - ch).toFixed(1);
      const posStr = `${lx},${ly}`;
      const nearR = formNearRadius(this.form, this.mode, this.perch);
      const key = `hat|${mf}|${sz}|${nearR}`;
      if (!force && key === this.lastKey) {
        if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
        return;
      }
      this.lastKey = key; this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw: [`sprite 6 6 ${sz} ${sz} 8 ${MORPH_ROWS} ${MORPH.KABUTO} ${mf} 0`] });
      return;
    }

    // 特态 1.2：摇晃纸团后的「三段式折纸重折变身动画」（纸团舒展方纸 -> 谷折合拢成坯 -> 弹性弹出随机新折纸模型！）
    if (this.mode === 'refold') {
      const sz = this.size;
      const cw = Math.round(sz * 1.65), ch = Math.round(sz * 1.45);
      const lx = +clamp(this.x - cw / 2, 0, space.w - cw).toFixed(1);
      const ly = +clamp(this.y - ch / 2, 0, space.h - ch).toFixed(1);
      const t = clamp((now - this.refoldStart) / Math.max(0.18, this.refoldDur || 0.56), 0, 1);
      const step = Math.round(t * 20);
      const key = `refold|${skinKey()}|${isComic() ? 1 : 0}|${this.refoldTo}|${sz}|${step}`;
      const posStr = `${lx},${ly}`;
      if (!force && key === this.lastKey) {
        if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
        return;
      }
      const draw = [];
      const cxR = cw / 2, cyR = ch / 2;
      if (t < 0.24) {
        // 阶段 0：纸团松解颤动展开
        const u = t / 0.24;
        const bSz = sz * (0.90 + u * 0.16);
        const deg = Math.round(u * 140);
        draw.push(`sprite ${n1(cxR - bSz / 2)} ${n1(cyR - bSz / 2)} ${n1(bSz)} ${n1(bSz)} 8 4 ${step % 2 ? BALL_A : BALL_B} ${sheetFile()} ${n1(degNorm(deg))}`);
        if (isFxOn()) drawStarDiamond(draw, cxR + sz * 0.34, cyR - sz * 0.24, 5.5, '#FACC15');
      } else if (t < 0.70) {
        // 阶段 1：平铺折痕方纸 -> 谷折两翼 -> 二次折角立体折纸坯
        const foldU = clamp((t - 0.24) / 0.46, 0, 1) * 0.77;
        drawFlatPaperSheet(draw, cxR, cyR - sz * 0.10, sz, this.refoldTo || this.form, foldU);
        if (isFxOn()) {
          const r = sz * (0.28 + foldU * 0.32);
          drawStarDiamond(draw, cxR - r * 0.7, cyR - r * 0.45, 5.2, isComic() ? '#F472B6' : '#38BDF8');
          drawStarDiamond(draw, cxR + r * 0.7, cyR - r * 0.25, 4.4, '#FACC15');
        }
      } else {
        // 阶段 2：从折纸坯弹性舒展放大为目标新模型！
        const p3 = clamp((t - 0.70) / 0.30, 0, 1);
        const popK = p3 < 0.65 ? (0.48 + (p3 / 0.65) * 0.64) : (1.12 - ((p3 - 0.65) / 0.35) * 0.12);
        const pw = sz * popK, ph = sz * popK;
        const dst = this.refoldTo || this.form;
        const preview = dst === 'plane'
          ? { f: sheetFile(), r: 4, c: modelFrame(this.model, 'glide') }
          : {
              f: mf, r: MORPH_ROWS,
              c: ({
                crane: MORPH.CRANE_UP, butterfly: MORPH.BUTTERFLY_OPEN, swallow: MORPH.SWALLOW_GLIDE, bat: MORPH.BAT_OPEN,
                frog: MORPH.FROG_IDLE, boat: MORPH.BOAT_CALM, crab: MORPH.CRAB_A, koi: MORPH.KOI_A, fox: MORPH.FOX_SIT,
                dragon: MORPH.DRAGON_HEAD, shuriken: MORPH.SHURIKEN[0], rocket: MORPH.ROCKET_CRUISE,
                phoenix: MORPH.PHOENIX_OPEN, ufo: MORPH.UFO_A,
              })[dst] ?? MORPH.CRANE_UP,
            };
        if (isFxOn()) draw.push(`ring ${n1(cxR)} ${n1(cyR)} ${n1(sz * (0.35 + p3 * 0.28))} 2.2 1 ${isComic() ? '#F472B6' : '#60C5FF'}`);
        draw.push(`sprite ${n1(cxR - pw / 2)} ${n1(cyR - ph / 2)} ${n1(pw)} ${n1(ph)} 8 ${preview.r} ${preview.c} ${preview.f} 0`);
      }
      this.lastKey = key; this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: 0, draw });
      return;
    }

    // 特态 1.5：被卡皮巴拉踩扁成的「贴地薄纸片 + 三段式自动折纸复原动画」
    if (this.mode === 'flat') {
      const sz = this.size;
      const cw = Math.round(sz * 1.5), ch = Math.round(sz * 1.15);
      const lx = +clamp(this.x - cw / 2, 0, space.w - cw).toFixed(1);
      const ly = +clamp(this.y - ch / 2, 0, space.h - ch).toFixed(1);
      const rem = Math.max(0, this.flatUntil - now);
      const foldT = rem < 1.05 ? clamp(1 - rem / 1.05, 0, 1) : 0;
      const foldStep = Math.round(foldT * 18); // 量化 18 帧控制重绘开销
      const key = `flat|${skinKey()}|${isComic() ? 1 : 0}|${this.form}|${sz}|${foldStep}`;
      const posStr = `${lx},${ly}`;
      if (!force && key === this.lastKey) {
        if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
        return;
      }
      const draw = [];
      if (foldT < 0.78) {
        drawFlatPaperSheet(draw, cw / 2, ch / 2, sz, this.form, foldStep / 18);
      } else {
        // 第 3 段（0.78..1.0）：从紧凑折纸坯弹性舒展放大变回立体模型！
        const p3 = clamp((foldT - 0.78) / 0.22, 0, 1);
        const popK = p3 < 0.7 ? (0.52 + (p3 / 0.7) * 0.58) : (1.10 - ((p3 - 0.7) / 0.3) * 0.10);
        const pw = sz * popK, ph = sz * popK;
        const isFrog = this.form === 'frog';
        const fFile = (this.form === 'plane') ? sheetFile() : mf;
        const fRows = fFile === mf ? MORPH_ROWS : 4;
        const fCell = isFrog ? MORPH.FROG_CROUCH : (this.form === 'boat' ? MORPH.BOAT_CALM : (this.form === 'koi' ? MORPH.KOI_A : (this.form === 'fox' ? MORPH.FOX_SIT : (this.form === 'shuriken' ? MORPH.SHURIKEN[0] : modelFrame(this.model, 'glide')))));
        draw.push(`sprite ${n1(cw / 2 - pw / 2)} ${n1(ch / 2 + sz * 0.30 - ph * 0.85)} ${n1(pw)} ${n1(ph)} 8 ${fRows} ${fCell} ${fFile} 0`);
      }
      this.lastKey = key; this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: 0, draw });
      return;
    }

    const onTopBar = this.perch?.kind === 'topbar';
    const onWall = this.perch?.kind === 'wall' || this.perch?.kind === 'side_dock';
    const topBarRest = onTopBar && this.tbState === 'rest';
    const topBarLive = onTopBar && !topBarRest;
    const wallRest = onWall && this.swState === 'rest';
    const wallLive = onWall && !wallRest;
    const wallInward = -(this.wallDir || -1);
    const effSize = onTopBar ? clamp(Math.round(this.size * 0.58), 40, 56) : (onWall ? clamp(Math.round(this.size * 0.84), 56, 112) : this.size);
    const angQuant = (planes.length > 6 && this.mode !== 'aim' && this.idx > 0) ? 6 : 4;
    const planeAngQuant = (planes.length > 6 && this.mode !== 'aim' && this.idx > 0) ? 6 : 5;

    // 特态 2：折纸游龙（单图层 5 节物理脊柱 IK 舞龙！宽画布不裁尾，满帧丝滑不断颈，尾羽基座顺接龙身）
    if (this.form === 'dragon' && this.mode !== 'ball' && !(this.mode === 'aim' && this.drag?.crumpledInHand)) {
      const sz = effSize;
      const cw = onTopBar ? Math.min(188, Math.round(sz * 2.8)) : (onWall ? Math.round(sz * 1.95) : Math.min(320, Math.round(sz * 3.05)));
      const ch = onTopBar ? Math.round(sz * 1.45) : (onWall ? Math.min(300, Math.round(sz * 3.05)) : cw);
      const lx = +clamp(this.x - cw / 2, onWall ? -sz * 0.45 : -sz * 0.9, space.w - cw + (onWall ? sz * 0.45 : sz * 0.9)).toFixed(1);
      const ly = +clamp(this.y - ch / 2, onTopBar ? 0 : -sz * 0.9, space.h - ch + sz * 0.9).toFixed(1);
      const posStr = `${lx},${ly}`;
      const nearR = formNearRadius('dragon', this.mode, this.perch);
      if (this.dragonSpine.length !== 4 || Math.hypot(this.dragonSpine[0].x - this.x, this.dragonSpine[0].y - this.y) > sz * 0.95) {
        this.updateDragonSpine(0.016);
      }
      this.dragonDrawAt = now;
      const inStunt = now < this.dragonStuntUntil && !!this.dragonStuntCenter;
      const hunting = !!this.huntTargetSlot && now < this.huntUntil;
      const hasPearl = (inStunt || hunting || (mousePlayMode() !== 'off' && this.curT > 0 && now - this.curT < 0.55) || now < this.dragonPearlShowUntil) && isFxOn();
      const hasCrown = now < this.crownUntil;
      const dizzySig = (isFxOn() && now < this.dizzyUntil) ? (Math.floor(now * 10) % 8) + 1 : 0;
      const sqTag = planes.length >= 2 ? (this.idx + 1) : 0;
      const darkFx = desk.dark && isFxOn() ? 1 : 0;
      const foldElapsed = this.morphFoldDur > 0 ? (now - this.morphFoldStart) : 99;
      const folding = foldElapsed >= 0 && foldElapsed < this.morphFoldDur;
      if (!folding && this.morphFoldDur > 0) { this.morphFoldDur = 0; this.morphAutoFold = false; }
      const foldMt = folding ? clamp(foldElapsed / this.morphFoldDur, 0, 1) : 1;
      const foldStep = folding ? Math.max(1, Math.round(foldMt * 10)) : 0;
      let headDeg = Math.round(degNorm((this.ang * 180) / Math.PI) / angQuant) * angQuant;
      let flipH = headDeg > 90 && headDeg < 270;
      let drawHeadDeg = flipH ? degNorm(headDeg - 180) : headDeg;
      if (onWall) {
        const headFace = Math.sin(this.ang) >= 0 ? 1 : -1;
        const baseHeadAng = headFace > 0 ? 90 : -90;
        let headDelta = (this.ang * 180) / Math.PI - baseHeadAng;
        while (headDelta > 180) headDelta -= 360;
        while (headDelta < -180) headDelta += 360;
        const headPitch = -wallInward * headFace * clamp(headDelta, -28, 28) + Math.sin(now * 5.2 + this.idx) * 4;
        const wo = wallSurfaceOrient(wallInward, headFace, headPitch);
        flipH = wo.flip;
        drawHeadDeg = Math.round(wo.drawDeg);
        headDeg = headFace >= 0 ? 90 : 270;
      }
      const draw = [];
      const cx = this.x - lx, cy = this.y - ly;

      if (folding && this.morphAutoFold && foldMt < 0.42) {
        drawFlatPaperSheet(draw, cx, cy - sz * 0.12, sz * 0.92, 'dragon', 0.36 + (foldMt / 0.42) * 0.40);
      } else {
        const scales = [0.84, 0.76, 0.68, 0.62];
        for (let k = 3; k >= 0; k--) {
          const j = this.dragonSpine[k];
          const px = clamp(j.x - lx, 10, cw - 10);
          const py = clamp(j.y - ly, 10, ch - 10);
          // 尾羽贴图（DRAGON_TAIL=34）与龙头/龙身同向朝右（+X 锥尖前接第 3 节菱形龙身，-X 红白三叉尾羽自然向后飘扬）
          const rawAng = j.ang;
          let sd = degNorm((rawAng * 180) / Math.PI);
          let sFlip = sd > 90 && sd < 270;
          let sRot = sFlip ? degNorm(sd - 180) : sd;
          if (onWall) {
            const segFace = Math.sin(j.ang) >= 0 ? 1 : -1;
            const baseSegAng = segFace > 0 ? 90 : -90;
            let deltaDeg = (j.ang * 180) / Math.PI - baseSegAng;
            while (deltaDeg > 180) deltaDeg -= 360;
            while (deltaDeg < -180) deltaDeg += 360;
            const pitchIn = -wallInward * segFace * clamp(deltaDeg, -38, 38);
            const segO = wallSurfaceOrient(wallInward, segFace, pitchIn);
            sFlip = segO.flip;
            sRot = segO.drawDeg;
          }
          const sSz = Math.round(sz * scales[k]);
          const cell = k === 3 ? MORPH.DRAGON_TAIL : MORPH.DRAGON_BODY;
          draw.push(`sprite ${n1(px - sSz / 2)} ${n1(py - sSz / 2)} ${n1(sFlip ? -sSz : sSz)} ${n1(sSz)} 8 ${MORPH_ROWS} ${cell} ${mf} ${n1(sRot)}`);
        }
        const hSz = Math.round(sz * 0.94);
        draw.push(`sprite ${n1(cx - hSz / 2)} ${n1(cy - hSz / 2)} ${n1(flipH ? -hSz : hSz)} ${n1(hSz)} 8 ${MORPH_ROWS} ${MORPH.DRAGON_HEAD} ${mf} ${n1(drawHeadDeg)}`);
        if (folding && isFxOn()) {
          drawStarDiamond(draw, cx, cy, sz * (0.28 + foldMt * 0.34), isComic() ? '#F472B6' : '#93C5FD');
        }
        if (hasPearl) {
          const px = clamp(cx + Math.cos(this.ang) * (sz * 0.58), 18, cw - 18);
          const py = clamp(cy + Math.sin(this.ang) * (sz * 0.58), 18, ch - 18);
          if (hunting) {
            draw.push(chevronPoly(px, py, this.ang, 14, '#EF4444', 2.4));
          } else {
            drawDragonPearl(draw, px, py);
          }
        }
        if (hasCrown) {
          drawOrigamiCrown(draw, cx, clamp(cy - hSz * 0.44, 16, ch - 16));
        }
        if (sqTag) {
          drawSquadAccent(draw, this, cx, cy, sz, cw, ch, flipH, this.ang);
        }
        if (dizzySig) {
          drawDizzyHalo(draw, cx, cy, hSz, cw, ch, dizzySig);
        }
        if (darkFx) {
          const j0 = this.dragonSpine[1];
          if (j0) {
            draw.push(`circle ${n1(clamp(j0.x - lx + 12, 8, cw - 8))} ${n1(clamp(j0.y - ly - 10, 8, ch - 8))} 2.4 #FDE047`);
            draw.push(`circle ${n1(clamp(cx - 14, 8, cw - 8))} ${n1(clamp(cy + 12, 8, ch - 8))} 2.0 #7DD3FC`);
          }
        }
      }
      const inGlove = this.mode === 'aim' && this.drag?.kind === 'glove_carry';
      if (inGlove) {
        const gCell = (now - (this.drag.gloveAt ?? this.drag.startT) < 0.075) ? FX.GLOVE_OPEN : FX.GLOVE_PINCH;
        const gRot = Math.round(clamp((this.drag.swingDeg || 0) * 0.5, -14, 14));
        draw.push(`sprite ${n1(cx - 29)} ${n1(cy - Math.round(sz * 0.94) * 0.14 - 52)} 64 64 8 4 ${gCell} ${FX_FILE} ${n1(degNorm(gRot))}`);
      }
      this.lastKey = `dragon|${mf}|${sz}|${nearR}|${headDeg}|${inGlove ? 1 : 0}|${hasPearl ? 1 : 0}|h${hunting ? 1 : 0}|${hasCrown ? 1 : 0}|${darkFx}|sq${sqTag}|dz${dizzySig}|mf${foldStep}`;
      this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw });
      return;
    }

    const sz = effSize;
    const inGlove = this.mode === 'aim' && this.drag?.kind === 'glove_carry';
    const isBoatSail = (this.form === 'boat' || this.form === 'koi') && this.mode === 'sail' && !onTopBar && !onWall;
    const isCrabWalk = (this.form === 'crab' || this.form === 'fox') && this.mode === 'walk' && !onTopBar && !onWall;
    const isFishing = this.form === 'boat' && now < this.boatFishUntil && (isBoatSail || onTopBar);
    const hasClone = this.form === 'shuriken' && now < this.shurikenCloneUntil && this.mode === 'glide';
    const hasBeam = this.form === 'ufo' && ((now < this.ufoBeamUntil && !onTopBar) || ((onTopBar || onWall) && now < this.tbUfoScanUntil));
    const pad = Math.round(sz * (onTopBar ? 0.24 : (onWall ? 0.30 : 0.42))) + (inGlove ? 26 : 0) + (hasClone ? 18 : 0);
    const cw = isBoatSail ? Math.round(sz * 3.2) : (isCrabWalk ? Math.round(sz * 2.4) : Math.round(sz + pad * 2));
    const chBase = Math.round(sz + pad * 2);
    const ch = chBase + (isFishing ? (onTopBar ? 18 : 34) : 0) + (hasBeam ? (onTopBar ? 26 : 68) : 0);
    const lx = +clamp(this.x - cw / 2, -pad, space.w - cw + pad).toFixed(1);
    const ly = +clamp(this.y - chBase / 2, onTopBar ? 0 : -pad, space.h - ch + pad).toFixed(1);
    const posStr = `${lx},${ly}`;

    let file = sheetFile(), rows = 4, idx = 2, deg = 0, flip = false, drawDeg = 0;
    let offY = 0;
    const isInHandBall = this.mode === 'aim' && this.drag?.crumpledInHand;

    if (this.mode === 'ball' || isInHandBall) {
      file = sheetFile(); rows = 4;
      idx = Math.floor(now * 9 + this.idx) % 2 ? BALL_A : BALL_B;
      deg = isInHandBall ? 0 : Math.round(degNorm(now * 360 * (this.vx >= 0 ? 1 : -1)) / 12) * 12;
      drawDeg = deg;
    } else if (this.form === 'butterfly') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.BUTTERFLY_PERCH;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        idx = Math.floor(now * 10 + this.idx) % 2 ? MORPH.BUTTERFLY_OPEN : MORPH.BUTTERFLY_MID;
        flip = false;
        drawDeg = onWall
          ? Math.round(degNorm((this.swFaceY < 0 ? (wallInward * 16) : (180 - wallInward * 16)) + Math.sin(now * 6) * 6))
          : Math.round(degNorm(clamp(this.vx * 0.08, -16, 16)));
      } else if (this.mode === 'perch') {
        idx = MORPH.BUTTERFLY_PERCH;
        flip = (this.tbFace || this.frogFace || 1) < 0;
        drawDeg = Math.round(Math.sin(now * 4.5 + this.idx) * 4);
      } else {
        const wingHz = now < this.evadeUntil ? 16 : 8;
        idx = Math.floor(now * wingHz + this.idx) % 2 ? MORPH.BUTTERFLY_OPEN : MORPH.BUTTERFLY_MID;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vx * 0.08, -22, 22));
      }
    } else if (this.form === 'swallow') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.SWALLOW_GLIDE;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        idx = Math.floor(now * 8 + this.idx) % 2 ? MORPH.SWALLOW_DIVE : MORPH.SWALLOW_GLIDE;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 7 + this.idx) * 8);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 7 + this.idx) * 6);
        }
      } else {
        const diving = now < this.swallowDiveUntil || Math.hypot(this.vx, this.vy) > 460;
        idx = diving ? MORPH.SWALLOW_DIVE : MORPH.SWALLOW_GLIDE;
        deg = this.mode === 'perch' ? 0 : Math.round(degNorm((this.ang * 180) / Math.PI) / angQuant) * angQuant;
        flip = !inGlove && deg > 90 && deg < 270;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
      }
    } else if (this.form === 'bat') {
      file = mf; rows = MORPH_ROWS;
      const canHangHere = onTopBar || onWall || this.perch?.kind === 'ceiling' || this.batHang;
      if (topBarRest || wallRest) {
        idx = MORPH.BAT_HANG;
        drawDeg = onWall ? (wallInward > 0 ? 306 : 54) : 0;
      } else if (topBarLive || wallLive) {
        const movingB = onWall ? this.swState === 'move' : this.tbState === 'move';
        idx = movingB ? (Math.floor(now * 9 + this.idx) % 2 ? MORPH.BAT_OPEN : MORPH.BAT_FLAP) : MORPH.BAT_HANG;
        drawDeg = onWall
          ? Math.round(degNorm((movingB ? wallInward * (this.swFaceY < 0 ? 12 : 22) : (wallInward > 0 ? 306 : 54)) + Math.sin(now * 5.2 + this.idx) * 6))
          : Math.round(degNorm(Math.sin(now * 5.2 + this.idx) * 8));
      } else if (this.mode === 'perch' && canHangHere) {
        idx = MORPH.BAT_HANG;
        drawDeg = Math.round(Math.sin(now * 2.2 + this.idx) * 4);
      } else if (this.mode === 'perch') {
        // 落在底部/Dock/窗顶上绝不凭空倒挂，保持正立微扇翅
        idx = Math.floor(now * 4 + this.idx) % 2 ? MORPH.BAT_FLAP : MORPH.BAT_OPEN;
        drawDeg = Math.round(Math.sin(now * 3.0 + this.idx) * 5);
      } else {
        idx = Math.floor(now * 8 + this.idx) % 2 ? MORPH.BAT_OPEN : MORPH.BAT_FLAP;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vx * 0.06, -18, 18));
      }
    } else if (this.form === 'koi') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.KOI_A;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const leapingKoi = onTopBar && this.tbState === 'move' && Math.sin(this.tbHopPhase * 0.7) > 0.65;
        idx = leapingKoi ? MORPH.KOI_LEAP : (Math.floor(now * 7 + this.idx) % 2 ? MORPH.KOI_A : MORPH.KOI_B);
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 6 + this.idx) * 8);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 6 + this.idx) * 6);
        }
      } else if (this.mode === 'glide' && this.vy < 180) {
        idx = MORPH.KOI_LEAP;
        flip = this.vx < 0;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vy * 0.04 * (flip ? -1 : 1), -24, 24));
      } else {
        idx = Math.floor(now * 6 + this.idx) % 2 ? MORPH.KOI_A : MORPH.KOI_B;
        flip = (this.mode === 'sail' ? this.boatDir : this.vx) < 0;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(Math.sin(now * 4 + this.idx) * 4);
      }
    } else if (this.form === 'fox') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.FOX_SIT;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const movingF = onWall ? this.swState === 'move' : this.tbState === 'move';
        idx = movingF ? (Math.floor(now * 8 + this.idx) % 2 ? MORPH.FOX_RUN : MORPH.FOX_POUNCE) : (Math.floor(now * 5 + this.idx) % 2 ? MORPH.FOX_SIT : MORPH.FOX_RUN);
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 6 + this.idx) * 4);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 6 + this.idx) * 4);
        }
      } else if (this.mode === 'perch' || now < this.foxSitUntil) {
        idx = MORPH.FOX_SIT;
        flip = this.crabDir < 0;
        drawDeg = 0;
      } else if (this.mode === 'glide' || now < this.foxPounceUntil) {
        idx = MORPH.FOX_POUNCE;
        flip = (this.mode === 'walk' ? this.crabDir : this.vx) < 0;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vy * 0.03 * (flip ? -1 : 1), -18, 18));
      } else {
        idx = Math.floor(now * 6 + this.idx) % 2 ? MORPH.FOX_RUN : MORPH.FOX_POUNCE;
        flip = this.crabDir < 0;
        drawDeg = 0;
      }
    } else if (this.form === 'phoenix') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.PHOENIX_SOAR;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        idx = Math.floor(now * 7 + this.idx) % 2 ? MORPH.PHOENIX_OPEN : MORPH.PHOENIX_SOAR;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 5 + this.idx) * 7);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 5 + this.idx) * 5);
        }
      } else {
        idx = Math.floor(now * 5.5 + this.idx) % 2 ? MORPH.PHOENIX_OPEN : MORPH.PHOENIX_SOAR;
        deg = this.mode === 'perch' ? 0 : Math.round(degNorm((this.ang * 180) / Math.PI) / angQuant) * angQuant;
        flip = !inGlove && deg > 90 && deg < 270;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
      }
    } else if (this.form === 'ufo') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.UFO_A;
        drawDeg = 0;
      } else if (topBarLive || wallLive) {
        idx = Math.floor(now * 7 + this.idx) % 2 ? MORPH.UFO_A : MORPH.UFO_B;
        drawDeg = onWall ? Math.round(degNorm(Math.sin(now * 4.5 + this.idx) * 7)) : Math.round(clamp(this.vx * 0.06, -10, 10));
      } else {
        idx = Math.floor(now * 6 + this.idx) % 2 ? MORPH.UFO_A : MORPH.UFO_B;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vx * 0.05, -12, 12));
      }
    } else if (this.form === 'crab') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.CRAB_A;
        drawDeg = onWall ? (wallInward > 0 ? 90 : 270) : 0;
      } else if (topBarLive || wallLive) {
        const movingC = onWall ? this.swState === 'move' : this.tbState === 'move';
        idx = movingC ? (Math.floor(now * 8 + this.idx) % 2 ? MORPH.CRAB_A : MORPH.CRAB_B) : MORPH.CRAB_SNAP;
        drawDeg = onWall ? (wallInward > 0 ? 90 : 270) : Math.round(Math.sin(now * 14) * 3);
      } else if (now < this.crabSnapUntil) {
        idx = MORPH.CRAB_SNAP;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(Math.sin(now * 26) * 5);
      } else if (this.mode === 'walk') {
        idx = Math.floor(now * 7 + this.idx) % 2 ? MORPH.CRAB_A : MORPH.CRAB_B;
        drawDeg = 0;
      } else {
        idx = MORPH.CRAB_SNAP;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vx * 0.04, -18, 18));
      }
    } else if (this.form === 'crane') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.CRANE_PERCH;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const seq = [MORPH.CRANE_UP, MORPH.CRANE_MID, MORPH.CRANE_DOWN, MORPH.CRANE_MID];
        idx = seq[Math.floor(now * 8 + this.idx) % 4];
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 5 + this.idx) * 7);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 5 + this.idx) * 4);
        }
      } else if (this.mode === 'perch') {
        idx = MORPH.CRANE_PERCH;
        flip = Math.abs(this.ang) > Math.PI / 2;
      } else {
        const seq = [MORPH.CRANE_UP, MORPH.CRANE_MID, MORPH.CRANE_DOWN, MORPH.CRANE_MID];
        idx = seq[Math.floor(now * 7 + this.idx) % 4];
        deg = this.mode === 'aim' ? Math.round(degNorm((this.ang * 180) / Math.PI)) : Math.round(degNorm((this.ang * 180) / Math.PI) / angQuant) * angQuant;
        flip = !inGlove && deg > 90 && deg < 270;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
      }
    } else if (this.form === 'frog') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.FROG_IDLE;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const hopping = onWall ? (this.swState === 'move' && this.swHopDur > 0) : (this.tbState === 'move' && this.tbHopDur > 0);
        let ht = 0;
        if (hopping) {
          ht = onWall ? clamp((now - this.swHopStartAt) / Math.max(0.18, this.swHopDur), 0, 1) : clamp((now - this.tbHopStartAt) / Math.max(0.18, this.tbHopDur), 0, 1);
          idx = ht < 0.14 ? MORPH.FROG_CROUCH : (ht < 0.62 ? MORPH.FROG_LEAP : MORPH.FROG_FALL);
        } else {
          idx = Math.floor(now * 5) % 2 ? MORPH.FROG_CROUCH : MORPH.FROG_IDLE;
        }
        if (onWall) {
          // 精确按 Direct2D 矩阵对齐：FROG_LEAP(6) 贴图自带约 32° 跃起仰角，微调 6°/-8° 避免过仰横向
          const pitchInward = hopping ? (ht < 0.52 ? 6 : -8) : 0;
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, pitchInward);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0;
          const pitchH = hopping ? (ht < 0.50 ? -12 : 8) : 0;
          drawDeg = Math.round(degNorm(flip ? -pitchH : pitchH));
        }
      } else if (this.mode === 'aim' && this.drag?.kind === 'frog_press') {
        const pct = frogPressCharge(this).pct;
        idx = MORPH.FROG_CROUCH;
        flip = this.frogFace < 0;
        offY = Math.round(pct * 7) + (pct > 0.8 ? Math.round(Math.sin(now * 48) * 1.5) : 0);
        drawDeg = 0;
      } else if (this.mode === 'perch' || this.mode === 'hover') {
        const crouching = this.mode === 'perch' && (this.frogJumpAt - now < 0.36 || now < this.frogCrouchUntil);
        idx = crouching ? MORPH.FROG_CROUCH : MORPH.FROG_IDLE;
        flip = this.frogFace < 0;
        drawDeg = 0;
      } else {
        idx = this.vy < 85 ? MORPH.FROG_LEAP : MORPH.FROG_FALL;
        flip = this.frogFace < 0;
        if (now < this.frogFlipUntil && !inGlove) {
          const flipProg = clamp(1 - (this.frogFlipUntil - now) / 0.64, 0, 1);
          drawDeg = Math.round(degNorm(flipProg * 360 * (flip ? 1 : -1)) / 12) * 12;
        } else {
          drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vy * 0.03 * (flip ? -1 : 1), -20, 20));
        }
      }
    } else if (this.form === 'shuriken') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.SHURIKEN[0];
        drawDeg = 0;
      } else if (topBarLive || wallLive) {
        idx = MORPH.SHURIKEN[Math.floor(now * 8 + this.idx) % 2];
        const spinDir = onWall ? (this.swFaceY >= 0 ? 1 : -1) : (this.tbFace >= 0 ? 1 : -1);
        drawDeg = Math.round(degNorm(now * 440 * spinDir) / 12) * 12;
      } else {
        idx = MORPH.SHURIKEN[Math.floor(now * 10 + this.idx) % 2];
        const spinRate = (this.mode === 'aim' && this.drag?.kind === 'spin_charge') ? this.shurikenSpin : 720;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(degNorm(now * spinRate * (this.vx >= 0 ? 1 : -1)) / 12) * 12;
      }
    } else if (this.form === 'boat') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.BOAT_CALM;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const movingBoat = onWall ? this.swState === 'move' : this.tbState === 'move';
        idx = movingBoat ? MORPH.BOAT_SAIL : MORPH.BOAT_CALM;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 4.5 + this.idx) * 5);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 5 + this.idx) * 5);
        }
      } else {
        if (this.boatHasOrange) idx = MORPH.BOAT_ORANGE;
        else if (now < this.boatBoostUntil || Math.abs(this.boatWaveVel) > 60 || this.mode === 'glide') idx = MORPH.BOAT_SAIL;
        else idx = MORPH.BOAT_CALM;
        flip = (this.mode === 'sail' ? this.boatDir : this.vx) < 0;
        const waveTilt = isFishing ? Math.sin(now * 2.4) * 2 : (this.boatRockAmp > 0.4 ? Math.sin(this.boatRockPhase) * this.boatRockAmp : Math.sin(now * 3.0 + this.idx) * 4);
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (this.mode === 'sail' ? Math.round(waveTilt) : 0);
      }
    } else if (this.form === 'rocket') {
      file = mf; rows = MORPH_ROWS;
      if (topBarRest || wallRest) {
        idx = MORPH.ROCKET_CRUISE;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        idx = MORPH.ROCKET_BOOST;
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 6 + this.idx) * 5);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = Math.round(Math.sin(now * 6 + this.idx) * 5);
        }
      } else {
        idx = (this.mode === 'glide' || this.onFire || (this.mode === 'aim' && this.drag?.kind === 'rocket_charge')) ? MORPH.ROCKET_BOOST : MORPH.ROCKET_CRUISE;
        deg = this.mode === 'perch' ? 315 : (this.mode === 'aim' ? Math.round(degNorm((this.ang * 180) / Math.PI)) : Math.round(degNorm((this.ang * 180) / Math.PI) / angQuant) * angQuant);
        flip = !inGlove && deg > 90 && deg < 270;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
      }
    } else {
      file = sheetFile(); rows = 4;
      if (topBarRest || wallRest) {
        idx = modelFrame(this.model, 'perch');
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, 0);
          flip = wo.flip; drawDeg = Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0; drawDeg = 0;
        }
      } else if (topBarLive || wallLive) {
        const rolling = now < this.tbRollUntil;
        const movingP = onWall ? this.swState === 'move' : this.tbState === 'move';
        idx = modelFrame(this.model, rolling ? 'roll' : (movingP ? 'glide' : (Math.floor(now * 6) % 2 ? 'flutter' : 'perch')));
        if (onWall) {
          const wo = wallSurfaceOrient(wallInward, this.swFaceY, Math.sin(now * 5.5 + this.idx) * 6);
          flip = wo.flip;
          drawDeg = rolling ? Math.round(degNorm(wo.drawDeg + (1 - (this.tbRollUntil - now) / 0.75) * 360 * (flip ? -1 : 1)) / 12) * 12 : Math.round(wo.drawDeg);
        } else {
          flip = this.tbFace < 0;
          drawDeg = rolling ? Math.round(degNorm((1 - (this.tbRollUntil - now) / 0.75) * 360 * (flip ? -1 : 1)) / 12) * 12 : Math.round(Math.sin(now * 5.5 + this.idx) * 6);
        }
      } else if (this.mode === 'stuck') {
        idx = modelFrame(this.model, 'stuck');
        const vib = Math.sin(now * 60) * 8 * Math.max(0, (this.stuckUntil - now) / 1.35);
        deg = Math.round(degNorm((this.stuckBaseAng * 180) / Math.PI + vib));
        flip = deg > 90 && deg < 270;
        drawDeg = flip ? degNorm(deg - 180) : deg;
      } else if (this.mode === 'perch') {
        const flutter = Math.sin(now * 2.2 + this.idx * 1.7) > 0.74;
        idx = modelFrame(this.model, flutter ? 'flutter' : 'perch');
        deg = Math.abs(this.ang) > Math.PI / 2 ? 180 : 0;
        flip = deg > 90 && deg < 270;
        drawDeg = flip ? degNorm(deg - 180) : deg;
      } else if (this.mode === 'aim') {
        const sling = this.drag?.kind === 'plane' && this.drag.slingshot;
        const rawP = this.drag?.rawPull || (sling ? Math.hypot(this.drag.anchorX - this.x, (this.drag.anchorY - 20) - this.y) : 0);
        const pct = sling ? Math.round(clamp(rawP / SLING_MAX_RAW_PULL, 0, 1) * 20) / 20 : 0;
        idx = modelFrame(this.model, pct > 0.30 ? 'roll' : 'glide');
        deg = Math.round(degNorm((this.ang * 180) / Math.PI));
        flip = deg > 90 && deg < 270;
        drawDeg = flip ? degNorm(deg - 180) : deg;
      } else if (this.mode === 'hover') {
        idx = modelFrame(this.model, Math.sin(now * 10) > 0 ? 'flutter' : 'glide');
        deg = Math.round(degNorm((this.ang * 180) / Math.PI) / planeAngQuant) * planeAngQuant;
        flip = deg > 90 && deg < 270;
        drawDeg = flip ? degNorm(deg - 180) : deg;
      } else {
        let pose = 'glide';
        if (now < this.crumpleUntil) pose = 'crumple';
        else if (this.mode === 'loop') pose = 'roll';
        else if (this.vy < -210) pose = 'bankL';
        else if (this.vy > 240) pose = 'bankR';
        idx = modelFrame(this.model, pose);
        deg = Math.round(degNorm((this.ang * 180) / Math.PI) / planeAngQuant) * planeAngQuant;
        flip = deg > 90 && deg < 270;
        drawDeg = flip ? degNorm(deg - 180) : deg;
      }
    }

    const fxOn = isFxOn();
    const hasCrown = now < this.crownUntil;
    const foldElapsed = this.morphFoldDur > 0 ? (now - this.morphFoldStart) : 99;
    const folding = foldElapsed >= 0 && foldElapsed < this.morphFoldDur;
    if (!folding && this.morphFoldDur > 0) { this.morphFoldDur = 0; this.morphAutoFold = false; }
    const foldMt = folding ? clamp(foldElapsed / this.morphFoldDur, 0, 1) : 1;
    const foldStep = folding ? Math.max(1, Math.round(foldMt * 10)) : 0;
    const fireTick = (fxOn && this.onFire) ? Math.floor(now * 12) % 3 : 0;
    const hasTrail = fxOn && this.trail.length >= 2 && (this.onFire || this.mode === 'loop' || this.form === 'rocket' || Math.hypot(this.vx, this.vy) > 920);
    const trailSig = hasTrail ? Math.floor(now * 20) : 0;
    const waveSig = (fxOn && isBoatSail) ? Math.floor(now * 5) % 3 : 0;
    const fishSig = isFishing ? (this.boatFishUntil - now < 0.9 ? `fb${Math.floor(now * 10) % 4}` : `fw${Math.floor(now * 4) % 4}`) : '';
    const blessSig = fxOn && this.form === 'crane' && now < this.craneBlessUntil ? (Math.floor(now * 12) % 12) + 1 : 0;
    const danceSig = fxOn && this.form === 'crab' && now < this.crabDanceUntil ? (Math.floor(now * 10) % 10) + 1 : 0;
    const cloneSig = hasClone ? (Math.floor(now * 24) % 12) + 1 : 0;
    const dizzySig = (fxOn && (now < this.dizzyUntil || now < this.ringSnagUntil)) ? (Math.floor(now * 10) % 8) + 1 : 0;
    const alertSig = (fxOn && !onTopBar && (now < this.alertFlashUntil || now < this.evadeUntil)) ? (now < this.alertFlashUntil ? 2 : 1) : 0;
    const sonicSig = (fxOn && this.form === 'bat' && now < this.sonicUntil) ? (Math.floor(now * 12) % 6) + 1 : 0;
    const beamSig = (fxOn && hasBeam) ? (Math.floor(now * 10) % 4) + 1 : 0;
    const phxSig = (fxOn && this.form === 'phoenix' && now < this.phoenixHaloUntil) ? (Math.floor(now * 10) % 8) + 1 : 0;
    const foxTailSig = (fxOn && this.form === 'fox' && now < this.foxTailFanUntil) ? 1 : 0;
    const sqTag = (planes.length >= 2 && this.mode !== 'ball' && !isInHandBall && !onTopBar) ? (this.idx + 1) : 0;
    const nightPerch = (fxOn && this.mode === 'perch' && dayPhase() === 'night') ? 1 : 0;
    const darkFx = (desk.dark && fxOn && (this.form === 'butterfly' || this.form === 'crane' || this.form === 'phoenix' || this.form === 'ufo' || hasCrown)) ? 1 : 0;
    const bh = fxOn && isBoatSail && !isFishing && this.boatHover && (now - this.boatHover.t < 0.85) ? this.boatHover : null;
    const chv = fxOn && isCrabWalk && this.crabHover && (now - this.crabHover.t < 0.85) ? this.crabHover : null;
    const sqAge = this.impactSquashDur > 0 ? (now - this.impactSquashAt) : 99;
    const squashing = sqAge >= 0 && sqAge < this.impactSquashDur;
    if (!squashing && this.impactSquashDur > 0) { this.impactSquashDur = 0; this.impactSquashAmp = 0; }
    const sqTau = squashing ? clamp(sqAge / this.impactSquashDur, 0, 1) : 1;
    const sqVal = squashing ? (this.impactSquashAmp * Math.exp(-7.5 * sqTau) * Math.cos(26 * sqTau)) : 0;
    const sqStep = squashing ? Math.round(sqVal * 100) : 0;
    const agSig = (fxOn && now < this.antiGravUntil) ? (Math.floor(now * 10) % 8) + 1 : 0;
    const hoverSig = bh ? `b${Math.round((bh.x - lx) / 8)},${Math.round((bh.y - ly) / 8)}` : (chv ? `c${Math.round((chv.x - lx) / 8)},${Math.round((chv.y - ly) / 8)}` : '');
    const nearR = formNearRadius(this.form, this.mode, this.perch);
    const gloveSig = inGlove ? `g${now - (this.drag.gloveAt ?? this.drag.startT) < 0.075 ? 0 : 1}_${Math.round(this.drag.swingDeg || 0)}` : '';
    const key = `${file}|${idx}|${flip ? 1 : 0}|${drawDeg}|${sz}|${cw}|${ch}|${offY}|${gloveSig}|${fxOn ? 1 : 0}|${fireTick}|${hasTrail ? (now - this.trailDrawAt > 0.042 ? trailSig : 1) : 0}|${waveSig}|${hoverSig}|${nearR}|cr${hasCrown ? 1 : 0}|${fishSig}|b${blessSig}|d${danceSig}|c${cloneSig}|df${darkFx}|sq${sqTag}|dz${dizzySig}|nt${nightPerch}|mf${foldStep}|al${alertSig}|sn${sonicSig}|bm${beamSig}|px${phxSig}|ft${foxTailSig}|isq${sqStep}|ag${agSig}`;

    if (!force && key === this.lastKey) {
      if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
      return;
    }

    const draw = [];
    const cx = this.x - lx, cy = this.y - ly;
    // 自动变身前 0.16s 同层立体折纸坯收拢阶段（0 位图、0 新增图层）
    if (folding && this.morphAutoFold && foldMt < 0.42) {
      drawFlatPaperSheet(draw, cx, cy - sz * 0.12, sz * 0.92, this.form, 0.36 + (foldMt / 0.42) * 0.40);
      this.lastKey = key;
      this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw });
      return;
    }
    if (hasTrail) {
      this.trailDrawAt = now;
      const tPts = [];
      for (const pt of this.trail) tPts.push(n1(clamp(pt.x - lx, 4, cw - 4)), n1(clamp(pt.y - ly, 4, ch - 4)));
      if (this.onFire || this.form === 'rocket') {
        draw.push(`poly 6.0 #FF5E2B ${tPts.join(' ')}`);
        draw.push(`poly 2.8 #FFE066 ${tPts.join(' ')}`);
      } else {
        draw.push(`poly ${isComic() ? '3.0' : '2.2'} ${isComic() ? '#FFE600' : '#EBF6FF'} ${tPts.join(' ')}`);
      }
    }

    if (fxOn && isBoatSail) {
      const wy = cy + sz * 0.28;
      const wOff = (waveSig - 1) * 4;
      const wc = desk.dark ? '#7DD3FC' : '#38BDF8';
      draw.push(`line ${n1(cx - sz * 0.42 + wOff)} ${n1(wy)} ${n1(cx + sz * 0.38 + wOff)} ${n1(wy)} 2.2 ${wc}`);
      draw.push(`line ${n1(cx - sz * 0.26 - wOff)} ${n1(wy + 5)} ${n1(cx + sz * 0.24 - wOff)} ${n1(wy + 5)} 1.6 ${wc}`);
      if (bh) {
        const hx = clamp(bh.x - lx, 22, cw - 22);
        const hy = clamp(bh.y - ly, 22, ch - 20);
        draw.push(`circle ${n1(hx)} ${n1(hy)} 18 track`);
        draw.push(`ring ${n1(hx)} ${n1(hy)} 16 1.8 1 ${wc}`);
        draw.push(`line ${n1(hx - 14)} ${n1(wy)} ${n1(hx + 14)} ${n1(wy)} 1.8 ${wc}`);
      }
    } else if (fxOn && isCrabWalk && chv) {
      const hx = clamp(chv.x - lx, 20, cw - 20);
      const hy = clamp(chv.y - ly, 20, ch - 18);
      draw.push(`circle ${n1(hx)} ${n1(hy)} 16 track`);
      draw.push(`ring ${n1(hx)} ${n1(hy)} 13 1.6 1 #FFB020`);
    }

    const sprW = sz * (1 - sqVal);
    const sprH = sz * (1 + sqVal * 0.78);
    const drawW = flip ? -sprW : sprW;
    const drawH = sprH;
    // 旋风手里剑影分身副剑：严格使用与主剑完全相同的 sz，100% 命中同一位图尺寸桶！
    if (hasClone) {
      const sp = Math.hypot(this.vx, this.vy) || 1;
      const cOx = clamp(cx - (this.vx / sp) * 20, sz * 0.5 + 2, cw - sz * 0.5 - 2);
      const cOy = clamp(cy - (this.vy / sp) * 20, sz * 0.5 + 2, ch - sz * 0.5 - 2);
      if (fxOn) draw.push(`ring ${n1(cx)} ${n1(cy)} ${n1(sz * 0.52)} 2.2 0.65 #60C5FF`);
      draw.push(`sprite ${n1(cOx - sz / 2)} ${n1(cOy - sz / 2)} ${n1(flip ? -sz : sz)} ${n1(sz)} 8 ${rows} ${idx} ${file} ${n1(degNorm(drawDeg + 45))}`);
    }

    draw.push(`sprite ${n1(cx - sprW / 2)} ${n1(cy - sprH / 2 + offY)} ${n1(drawW)} ${n1(drawH)} 8 ${rows} ${idx} ${file} ${n1(degNorm(drawDeg))}`);
    if (agSig) {
      const agA = (agSig / 8) * Math.PI * 2;
      draw.push(`ring ${n1(cx)} ${n1(cy + offY)} ${n1(sz * 0.54)} 1.8 0.85 #22D3EE`);
      drawStarDiamond(draw, clamp(cx + Math.cos(agA) * sz * 0.54, 8, cw - 8), clamp(cy + offY + Math.sin(agA) * sz * 0.42, 8, ch - 8), 4.8, '#67E8F9');
      drawStarDiamond(draw, clamp(cx - Math.cos(agA) * sz * 0.54, 8, cw - 8), clamp(cy + offY - Math.sin(agA) * sz * 0.42, 8, ch - 8), 4.0, '#A5F3FC');
    }
    if (folding && fxOn) {
      drawStarDiamond(draw, cx, cy, sz * (0.28 + foldMt * 0.32), isComic() ? '#F472B6' : '#93C5FD');
    }

    // 帆船静水垂钓同层矢量折纸鱼竿、钓线与浮漂（0 位图缓存开销）
    if (isFishing) {
      const fDir = this.boatDir >= 0 ? 1 : -1;
      const rodX0 = cx + fDir * sz * 0.24, rodY0 = cy - sz * 0.04;
      const tipX = clamp(cx + fDir * sz * 0.68, 12, cw - 12);
      const tipY = clamp(cy - sz * 0.28, 10, ch - 28);
      const biting = this.boatFishUntil - now < 0.9;
      const bobDip = biting ? ((Math.floor(now * 10) % 2) ? 7 : -2) : Math.sin(now * 4) * 1.5;
      const bobX = clamp(tipX + fDir * 4, 12, cw - 12);
      const bobY = clamp(cy + sz * 0.48 + bobDip, tipY + 18, ch - 12);
      draw.push(`line ${n1(rodX0)} ${n1(rodY0)} ${n1(tipX)} ${n1(tipY)} 2.2 #8C5E35`);
      draw.push(`line ${n1(tipX)} ${n1(tipY)} ${n1(bobX)} ${n1(bobY)} 1.1 #94A3B8`);
      draw.push(`circle ${n1(bobX)} ${n1(bobY)} 4.0 #EF4444`);
      draw.push(`circle ${n1(bobX)} ${n1(bobY - 1.8)} 2.1 #FFFFFF`);
      if (fxOn) draw.push(`ring ${n1(bobX)} ${n1(bobY + 2)} ${n1(biting ? 10 : 7)} 1.3 1 #38BDF8`);
    }

    // 千纸鹤双击折星祈福环绕光环（3 颗纯矢量四角星）
    if (blessSig) {
      const baseA = (blessSig / 12) * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        const a = baseA + (k * Math.PI * 2) / 3;
        const sx = clamp(cx + Math.cos(a) * (sz * 0.56), 10, cw - 10);
        const sy = clamp(cy + Math.sin(a) * (sz * 0.44), 10, ch - 10);
        drawStarDiamond(draw, sx, sy, k === 0 ? 6.2 : 4.8, k % 2 ? '#FEF08A' : '#FACC15');
      }
    }

    // 螃蟹双击横跳泡泡舞（3 颗上升纯矢量小水泡）
    if (danceSig) {
      for (let k = 0; k < 3; k++) {
        const phase = ((danceSig / 10) + k * 0.33) % 1;
        const bx = clamp(cx + (k - 1) * 18 + Math.sin(phase * 6) * 4, 10, cw - 10);
        const by = clamp(cy - sz * 0.26 - phase * 26, 8, ch - 10);
        const br = 3.2 + (k % 2) * 1.4;
        draw.push(`ring ${n1(bx)} ${n1(by)} ${n1(br)} 1.4 1 #7DD3FC`);
        draw.push(`circle ${n1(bx - br * 0.35)} ${n1(by - br * 0.35)} 1.1 #FFFFFF`);
      }
    }

    // 王牌折纸皇冠（布尔态缓存，巡航零重绘！）
    if (hasCrown) {
      drawOrigamiCrown(draw, cx, clamp(cy - sz * 0.42 + offY, 14, ch - 14));
    }

    // 多只折纸（count >= 2）同层小队主题佩饰（静态绑定 idx，巡航零重绘！）
    if (sqTag) {
      const sqRad = (this.mode === 'perch' || this.mode === 'sail' || this.mode === 'walk') ? (flip ? Math.PI : 0) : this.ang;
      drawSquadAccent(draw, this, cx, cy + offY, sz, cw, ch, flip, sqRad);
    }

    // 穿花环失败/气球弹晕/漩涡反吐旋转晕眩金星圈
    if (dizzySig) {
      drawDizzyHalo(draw, cx, cy + offY, sz, cw, ch, dizzySig);
    }

    // 蝴蝶/跳蛙生态警觉惊叹菱星（被吃或逃脱后亮起，直观可见“学会主动躲避”！）
    if (alertSig) {
      drawAlertGlint(draw, cx, clamp(cy - sz * 0.44 + offY, 14, ch - 14), alertSig === 2);
    }

    // 夜蝠超声波扩散同层折纸声波环
    if (sonicSig) {
      const r1 = sz * (0.34 + (sonicSig / 6) * 0.34);
      const r2 = sz * (0.20 + (((sonicSig + 2) % 6) / 6) * 0.34);
      draw.push(`ring ${n1(cx)} ${n1(cy)} ${n1(r1)} 1.8 0.85 #A855F7`);
      draw.push(`ring ${n1(cx)} ${n1(cy)} ${n1(r2)} 1.4 0.70 #38BDF8`);
    }

    // 飞碟反重力牵引光束（纯矢量几何折线梯形光柱；顶栏/侧栏自动缩为迷你扫描束）
    if (beamSig) {
      const by0 = cy + sz * 0.24;
      const beamH = onTopBar ? 24 : 62;
      const by1 = Math.min(ch - 4, by0 + beamH);
      const spread = (onTopBar ? 14 : 24) + (beamSig % 2) * 4;
      draw.push(`poly 2.0 #22D3EE88 ${n1(cx - 8)} ${n1(by0)} ${n1(cx - spread)} ${n1(by1)} ${n1(cx + spread)} ${n1(by1)} ${n1(cx + 8)} ${n1(by0)}`);
      const scanY = by0 + ((beamSig - 1) / 4) * (by1 - by0);
      draw.push(`line ${n1(cx - spread * 0.65)} ${n1(scanY)} ${n1(cx + spread * 0.65)} ${n1(scanY)} 2.2 #67E8F9`);
    }

    // 火凤涅槃暖金祈福星环
    if (phxSig) {
      const baseA = (phxSig / 8) * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        const a = baseA + (k * Math.PI * 2) / 3;
        drawStarDiamond(draw, clamp(cx + Math.cos(a) * sz * 0.52, 8, cw - 8), clamp(cy + Math.sin(a) * sz * 0.44, 8, ch - 8), 5.4, k % 2 ? '#F59E0B' : '#FEF08A');
      }
    }

    // 小狐九尾幻影折纸尾扇（侧栏/屏边垂直对齐尾部方向）
    if (foxTailSig) {
      if (onWall) {
        const fy = this.swFaceY >= 0 ? 1 : -1;
        const backY = cy - fy * sz * 0.34;
        for (let k = -1; k <= 1; k++) {
          const tx = clamp(cx + wallInward * (10 + k * 8), 6, cw - 6);
          const ty = clamp(backY - fy * 18, 8, ch - 8);
          draw.push(`poly 2.2 #FB923C ${n1(cx)} ${n1(backY)} ${n1(tx)} ${n1(ty)} ${n1(clamp(tx + wallInward * 6, 6, cw - 6))} ${n1(ty)}`);
        }
      } else {
        const backX = cx + (flip ? 1 : -1) * sz * 0.34;
        for (let k = -1; k <= 1; k++) {
          const tx = clamp(backX + (flip ? 1 : -1) * 18, 6, cw - 6);
          const ty = clamp(cy + k * 14 - 6, 8, ch - 8);
          draw.push(`poly 2.2 #FB923C ${n1(backX)} ${n1(cy)} ${n1(tx)} ${n1(ty)} ${n1(clamp(tx, 6, cw - 6))} ${n1(clamp(ty + 8, 8, ch - 8))}`);
        }
      }
    }

    // 深夜静栖柔和月光小星（静态布尔缓存，零额外重绘！）
    if (nightPerch) {
      drawStarDiamond(draw, clamp(cx + sz * 0.34, 8, cw - 8), clamp(cy - sz * 0.34, 8, ch - 8), 4.0, '#FEF08A');
    }

    // 深色主题夜光萤火折纸点缀（位置绑定既有帧号 idx，零额外重绘开销）
    if (darkFx) {
      const fParity = (idx % 2 === 0) ? 1 : -1;
      draw.push(`circle ${n1(clamp(cx - sz * 0.40 * fParity, 6, cw - 6))} ${n1(clamp(cy - sz * 0.26, 6, ch - 6))} 2.3 #FDE047`);
      draw.push(`circle ${n1(clamp(cx + sz * 0.38 * fParity, 6, cw - 6))} ${n1(clamp(cy + sz * 0.18, 6, ch - 6))} 1.9 #7DD3FC`);
    }

    if (fxOn && this.onFire && this.form !== 'rocket') {
      draw.push(`sprite ${n1(cx - Math.cos(this.ang) * (sz * 0.34) - 12)} ${n1(cy - Math.sin(this.ang) * (sz * 0.34) - 12)} 24 24 8 4 ${FX.FLAME} ${FX_FILE} ${n1(degNorm(deg + 90))}`);
    }
    if (inGlove) {
      const gCell = (now - (this.drag.gloveAt ?? this.drag.startT) < 0.075) ? FX.GLOVE_OPEN : FX.GLOVE_PINCH;
      const gRot = Math.round(clamp((this.drag.swingDeg || 0) * 0.45, -12, 12));
      draw.push(`sprite ${n1(cx - 29)} ${n1(cy - sz * 0.14 - 52)} 64 64 8 4 ${gCell} ${FX_FILE} ${n1(degNorm(gRot))}`);
    }

    this.lastKey = key;
    this.lastPos = posStr;
    setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw });
  }

  gone() { setLayer(this.slot, null); }
}

// ---------- 全形态 Dock 栏动态涨潮 / 退潮 / 侧边滑出互动 ----------
function handleDockTransition(oldDock, newDock) {
  if (!space || space.full) return;
  const roseBottom = ((!oldDock && newDock) || (oldDock && newDock && oldDock.y - newDock.y > 12)) && newDock.pos === 0;
  const roseSide = (!oldDock && newDock && newDock.pos !== 0);
  const hid = oldDock && !newDock;

  if (roseBottom) {
    let fxCount = 0;
    const dockMidX = newDock.x + newDock.w * 0.5;
    for (const p of planes) {
      if (p.mode === 'aim' || p.mode === 'respawn' || p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose') continue;
      if (p.mode === 'flat') { p.unfoldFromFlatPaper(); }
      const half = p.size * 0.36;
      const directlyOver = p.x >= newDock.x - 36 && p.x <= newDock.x + newDock.w + 36;
      const inBottomBand = p.y >= newDock.y - Math.max(125, p.size * 1.45);
      if (!inBottomBand) continue;
      const outDir = p.x >= dockMidX ? 1 : -1;

      if (p.form === 'boat') {
        if (directlyOver) {
          // 正上方直托：直接随浪托上 Dock 顶面玻璃甲板平稳冲浪！
          p.mode = 'sail';
          p.perch = { kind: 'dock', l: newDock.x + half, r: newDock.x + newDock.w - half, y: newDock.y - p.size * 0.24 };
          p.x = clamp(p.x, p.perch.l, p.perch.r);
          p.y = p.perch.y;
          p.boatWaveVel = p.boatDir * 290;
          p.boatRockAmp = 15;
          p.boatBoostUntil = now + 2.2;
          p.lastKey = '';
          p.draw(true);
          if (fxCount++ < 2) spawnBurst('water_wave', p.x, newDock.y, { dir: p.boatDir });
        } else {
          // 屏幕下侧左右涌浪区：Dock 突然升起排开双向水波，大幅推涌小船顺浪冲刺！
          p.boatDir = outDir;
          p.boatWaveVel = outDir * 520;
          p.boatRockAmp = 14;
          p.boatBoostUntil = now + 2.2;
          if (fxCount++ < 2) spawnBurst('water_wave', p.x - outDir * 36, p.y + p.size * 0.26, { dir: outDir });
        }
      } else if (p.form === 'frog') {
        if (directlyOver) {
          // 弹板式高跳并精准落回 Dock 顶面！
          p.frogFace = outDir;
          p.frogLeapNow(outDir * rand(80, 160), -rand(460, 560));
          if (fxCount++ < 2) spawnBurst('stars', p.x, newDock.y);
        } else {
          // 底边外侧好奇转向刚冒出来的 Dock 蹦跳靠近
          const toward = dockMidX >= p.x ? 1 : -1;
          p.frogFace = toward;
          p.frogLeapNow(toward * rand(210, 320), -rand(460, 580));
          if (fxCount++ < 2) spawnBurst('stars', p.x, p.y);
        }
      } else if (p.form === 'crab') {
        p.crabSnapUntil = now + 1.0;
        if (directlyOver) {
          p.mode = 'walk';
          p.perch = { kind: 'dock', l: newDock.x + half, r: newDock.x + newDock.w - half, y: newDock.y - p.size * 0.24 };
          p.x = clamp(p.x, p.perch.l, p.perch.r);
          p.y = p.perch.y;
          p.crabBurstVel = p.crabDir * 240;
          p.draw(true);
        } else {
          p.crabDir = outDir;
          p.crabBurstVel = outDir * 340;
        }
        if (fxCount++ < 2) spawnBurst('stars', p.x, newDock.y);
      } else if (p.form === 'dragon') {
        // 潜龙腾渊：借 Dock 涌起气浪昂首向上盘旋拉升洒星火
        p.takeoff(outDir * 320, -460);
        p.dragonStuntUntil = now + 1.25;
        p.dragonStuntCenter = { x: clamp(p.x, 180, space.w - 180), y: Math.max(barTop(space) + 180, newDock.y - 190) };
        p.dragonStuntDir = outDir;
        if (fxCount++ < 2) spawnBurst('stars', p.x, newDock.y);
      } else if (p.form === 'butterfly' || p.form === 'crane') {
        p.takeoff(outDir * rand(140, 240), -rand(260, 380));
        if (fxCount++ < 2) spawnBurst(p.form === 'crane' ? 'hearts' : 'stars', p.x, newDock.y);
      } else if (p.form === 'shuriken') {
        // 刀光火花弹反
        p.ricochetsLeft = Math.max(p.ricochetsLeft, 4);
        p.takeoff(outDir * rand(640, 920), -rand(520, 740));
        if (fxCount++ < 2) spawnBurst('impact', p.x, newDock.y, { ammo: 'slash' });
      } else if (p.form === 'rocket') {
        // 移动发射台紧急点火冲顶！
        p.y = Math.min(p.y, newDock.y - p.size * 0.34);
        p.takeoff(rand(-110, 110), -640);
        p.rocketEnd = now + 2.2;
        if (fxCount++ < 2) spawnBurst('firework', p.x, newDock.y);
      } else if (p.mode === 'ball') {
        p.vy = -Math.max(520, Math.abs(p.vy) + 300);
        p.vx += outDir * 140;
        p.y = Math.min(p.y, newDock.y - p.size * 0.42);
      } else {
        // 纸飞机受地面效应上升气流拉升（高速直接翻筋斗）
        p.takeoff(p.vx || outDir * rand(280, 420), -rand(360, 480));
        if (directlyOver && Math.hypot(p.vx, p.vy) > 460) p.startLoop(outDir, false);
        if (fxCount++ < 2) spawnBurst('stars', p.x, newDock.y);
      }
    }
  } else if (roseSide) {
    const pushDir = newDock.pos === 1 ? 1 : -1;
    const edgeX = newDock.pos === 1 ? (newDock.x + newDock.w) : newDock.x;
    for (const p of planes) {
      if (p.mode === 'aim' || p.mode === 'respawn') continue;
      if (Math.abs(p.x - edgeX) > 135) continue;
      if (p.form === 'boat' && p.mode === 'sail') {
        p.boatDir = pushDir;
        p.boatWaveVel = pushDir * 440;
        p.boatRockAmp = 12;
        spawnBurst('water_wave', edgeX, p.y + p.size * 0.24, { dir: pushDir });
      } else if (p.form === 'crab' && p.mode === 'walk') {
        p.crabDir = pushDir;
        p.crabBurstVel = pushDir * 360;
        p.crabSnapUntil = now + 0.9;
      } else if (p.form === 'shuriken') {
        p.ricochetsLeft = Math.max(p.ricochetsLeft, 4);
        p.takeoff(pushDir * 820, rand(-280, 280));
        spawnBurst('impact', edgeX, p.y, { ammo: 'slash' });
      } else {
        p.takeoff(pushDir * rand(320, 520), -rand(160, 320));
        spawnBurst('stars', edgeX, p.y);
      }
    }
  } else if (hid) {
    let fxShown = false;
    for (const p of planes) {
      if (p.perch?.kind !== 'dock') continue;
      if (p.mode === 'flat') p.unfoldFromFlatPaper();
      else if (p.form === 'boat') {
        p.takeoff(p.boatDir * 210, -115);
        p.boatRockAmp = 10;
        if (!fxShown) { fxShown = true; spawnBurst('water_wave', p.x, p.y, { dir: p.boatDir }); }
      } else if (p.form === 'frog') {
        p.frogLeapNow(p.frogFace * 190, -340);
      } else {
        p.takeoff(rand(-180, 180), -170);
      }
    }
  }
}

// ---------- 真实窗口“借景”物理（顺风电梯、猛甩冲浪与新窗弹出气浪）与灵动岛互动 ----------
function handleWinTransitions(oldWinMap) {
  if (!space || space.full || !oldWinMap || !oldWinMap.size) return;
  let fxCount = 0;

  for (const entry of winField.entries) {
    const wn = entry.w;
    const prev = oldWinMap.get(wn.id);

    // 1) 全新最前排窗口突然弹出/最大化：位于窗口内部的折纸被气浪轻推向外散开
    if (!prev && entry.idx === 0 && now >= popupScatterCd) {
      const cxW = wn.x + wn.w * 0.5;
      let scattered = false;
      for (const p of planes) {
        if (p.mode !== 'glide' && p.mode !== 'perch') continue;
        if (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose') continue;
        if (p.x > wn.x + 24 && p.x < wn.x + wn.w - 24 && p.y > wn.y + 24 && p.y < wn.y + wn.h - 24) {
          const outDir = p.x >= cxW ? 1 : -1;
          p.takeoff(outDir * rand(260, 420), -rand(180, 320));
          if (fxCount++ < 2) spawnBurst('stars', p.x, p.y);
          scattered = true;
        }
      }
      if (scattered) popupScatterCd = now + 1.2;
      continue;
    }

    if (!prev) continue;
    const dx = wn.x - prev.x, dy = wn.y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) continue;

    const dtW = clamp(now - prev.t, 0.05, 0.5);
    const winSpd = dist / dtW;
    const vxW = clamp(dx / dtW, -1350, 1350);
    const vyW = clamp(dy / dtW, -1100, 1100);
    const fastFling = winSpd >= 780 || dist >= 240;

    for (const p of planes) {
      if (p.mode === 'aim' || p.mode === 'respawn') continue;
      const isStuckHere = p.mode === 'stuck' && p.stuckWinId === wn.id;
      const isOnWinTop = (p.mode === 'perch' || p.mode === 'sail' || p.mode === 'walk' || p.mode === 'flat')
        && p.perch?.kind === 'win' && p.perch.id === wn.id;
      if (!isStuckHere && !isOnWinTop) continue;

      if (!fastFling) {
        // 平稳拖动窗口：顺风电梯纯位移（命中 lastKey 走 SetWindowPos 零重绘！）
        if (isStuckHere) {
          p.x = clamp(p.x + dx, 12, space.w - 12);
          p.y = clamp(p.y + dy, barTop(space) + 12, floorY(space) - 12);
          p.draw(false);
        } else {
          const half = p.size * 0.36;
          const nx = p.x + dx;
          const wb = winPerchSpotAt(wn, entry.idx, half, nx);
          if (wb) {
            p.x = clamp(nx, wb.l, wb.r);
            p.perch.l = wb.l;
            p.perch.r = wb.r;
            p.y = p.perch.y = wn.y - p.size * (p.form === 'crab' ? 0.24 : 0.22);
            p.draw(false);
          } else {
            p.passThroughUntil = now + 0.9;
            p.takeoff(clamp(vxW * 0.4, -260, 260), -180);
          }
        }
      } else {
        // 猛甩/晃动窗口：惯性冲浪、惊跳或借风翻筋斗！
        if (p.mode === 'flat') {
          p.flatUntil = 0; p.flatByCapy = ''; p.squashCd = now + 4.0; p.lastKey = '';
        }
        p.boatFishUntil = 0;
        p.crabDanceUntil = 0;
        if (p.form === 'boat') {
          p.boatDir = vxW >= 0 ? 1 : -1;
          p.boatRockAmp = 15;
          p.boatBoostUntil = now + 2.2;
          p.takeoff(clamp(vxW * 0.65, -620, 620) || p.boatDir * 280, Math.min(-250, vyW * 0.4 - 220));
          if (fxCount++ < 2) spawnBurst('water_wave', p.x, wn.y, { dir: p.boatDir });
        } else if (p.form === 'frog') {
          p.frogFace = vxW >= 0 ? 1 : -1;
          p.frogLeapNow(clamp(vxW * 0.55, -520, 520) || p.frogFace * 240, -rand(520, 680));
          if (fxCount++ < 2) spawnBurst('stars', p.x, wn.y);
        } else if (p.form === 'crab') {
          p.crabSnapUntil = now + 1.0;
          p.takeoff(clamp(vxW * 0.5, -460, 460) || p.crabDir * 240, -rand(320, 440));
          if (fxCount++ < 2) spawnBurst('stars', p.x, wn.y);
        } else {
          p.takeoff(clamp(vxW * 0.65, -680, 680) || rand(-300, 300), Math.min(-220, vyW * 0.4 - 200));
          if (p.form === 'plane' && winSpd >= 1100) p.startLoop(vxW >= 0 ? 1 : -1, false);
          if (fxCount++ < 2) spawnBurst('stars', p.x, wn.y);
        }
      }
    }
  }
}

function handleIslandTransition(oldIsl, nextIsl) {
  if (!space || space.full) return;
  const expanded = nextIsl && ((!oldIsl?.open && nextIsl.open) || (oldIsl && nextIsl.w - oldIsl.w >= 26));
  const vanished = oldIsl && !nextIsl;
  if (!expanded && !vanished) return;

  let fxShown = false;
  for (const p of planes) {
    if (p.mode === 'aim' || p.mode === 'respawn') continue;
    if (p.mode === 'perch' && p.perch?.kind === 'island') {
      const side = p.perch.side || 1;
      p.takeoff(side * rand(170, 280), rand(80, 170));
      if (!fxShown) { fxShown = true; spawnBurst(p.form === 'crane' ? 'hearts' : 'stars', p.x, p.y); }
    } else if (expanded && now >= islandReactCd && p.mode === 'glide' && (p.form === 'butterfly' || p.form === 'crane' || p.form === 'dragon')) {
      const ix = nextIsl.x + nextIsl.w * 0.5, iy = nextIsl.y + nextIsl.h;
      if (Math.hypot(p.x - ix, p.y - iy) < 240) {
        islandReactCd = now + 4.0;
        const dir = p.x >= ix ? 1 : -1;
        if (p.form === 'dragon') {
          p.dragonStuntUntil = now + 1.3;
          p.dragonStuntCenter = { x: clamp(ix, 180, space.w - 180), y: Math.max(barTop(space) + 150, iy + 110) };
          p.dragonStuntDir = dir;
        } else {
          p.vx += dir * 130;
          p.vy = Math.min(p.vy, 110) + 60;
        }
        if (!fxShown) { fxShown = true; spawnBurst('stars', ix, iy + 8); }
      }
    }
  }
}

// ---------- 锚点持久化与五区机群调度辅助 ----------
const savedBarSpots = desk.storage.get('pinnedBarSpots', {}) ?? {};
function savePinnedBarSpots() {
  const out = {};
  for (const p of planes) {
    if (p.pinnedZone || p.pinnedTopBar || Number.isFinite(p.pinnedBarX)) {
      out[p.slot] = {
        pinned: !!p.pinnedTopBar,
        zone: p.pinnedZone || (p.pinnedTopBar ? 'topbar' : ''),
        x: Number.isFinite(p.pinnedBarX) ? Math.round(p.pinnedBarX) : null,
      };
    }
  }
  desk.storage.set('pinnedBarSpots', out);
}

function settleFleetToZone(zone, exceptPet = null) {
  if (!space) return;
  for (const p of planes) {
    if (p === exceptPet) continue;
    if (zone === 'free') {
      const wasPinned = p.perch?.kind === 'topbar' || p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock';
      p.clearPin();
      if (wasPinned) {
        p.sendToZone('free');
      }
    } else {
      p.sendToZone(zone);
    }
  }
  savePinnedBarSpots();
}

function hasAnyStack() {
  return planes.some(p => !!p.stackHost || !!p.stackRider);
}

function stackAllPets() {
  if (!space || space.full || planes.length < 2) return false;
  const candidates = planes.filter(p => p.mode !== 'respawn' && p.mode !== 'aim');
  if (candidates.length < 2) return false;
  for (const p of candidates) { p.stackHost = null; p.stackRider = null; }
  // 优先选水陆系或当前已停驻的伙伴作底座（乌篷船/螃蟹/小狐/跳蛙载塔超可爱！）
  const base = candidates.find(p => LAND_FORMS.includes(p.form))
    ?? candidates.find(p => p.mode === 'perch' || p.mode === 'sail' || p.mode === 'walk')
    ?? candidates[0];
  const r = roamMode();
  if (r === 'topbar' && base.perch?.kind !== 'topbar') base.sendToZone('topbar');
  else if (r === 'dock' && base.perch?.kind !== 'dock' && base.perch?.kind !== 'side_dock') base.sendToZone('dock');
  else if (r === 'wall' && base.perch?.kind !== 'wall') base.sendToZone('wall');
  else if (r === 'win' && base.perch?.kind !== 'win') base.sendToZone('win');
  else if (base.mode === 'glide') {
    const surf = getBottomDockSurface(base.size);
    if (surf && r !== 'bottom') base.landOn({ kind: 'dock', x: (surf.l + surf.r) * 0.5, y: surf.y, l: surf.l, r: surf.r }, (surf.l + surf.r) * 0.5, { noAutoMorph: true });
    else base.landOn({ kind: 'floor', x: clamp(base.x, base.size, space.w - base.size), y: floorY(space) - base.size * 0.26, l: base.size * 0.36, r: space.w - base.size * 0.36 }, base.x, { noAutoMorph: true });
  }
  const others = candidates.filter(p => p !== base).slice(0, 4);
  for (const o of others) {
    o.attachToStack(base, true);
  }
  spawnBurst('lotus', base.x, base.y - base.size * 0.5);
  refreshMenu();
  if (panelOpen) drawPanel();
  wake();
  return true;
}

function unstackAllPets() {
  let scattered = false;
  for (const p of planes) {
    if (!p.stackHost && p.stackRider) {
      if (p.scatterStack(p.vx || 0)) scattered = true;
    }
  }
  for (const p of planes) {
    if (p.stackHost) { p.detachFromStack(); scattered = true; }
  }
  refreshMenu();
  if (panelOpen) drawPanel();
  wake();
  return scattered;
}

function startOrigamiParade() {
  if (!space || space.full || !planes.length) return;
  clearAimLayer();
  unstackAllPets();
  const r = roamMode();
  const isPinned = r !== 'free';
  for (const p of planes) {
    if (p.mode === 'respawn') p.finishRespawn();
    if (p.mode === 'flat') p.unfoldFromFlatPaper();
    if (p.mode === 'ball') p.unfoldFromBall();
    p.drag = null;
    p.paradeUntil = now + 3.6;
    p.paradeMode = isPinned ? 'zone' : 'circle';
    if (isPinned) {
      p.sendToZone(r);
      p.paradeUntil = now + 3.6;
      p.paradeMode = 'zone';
      if (p.form === 'crab') p.crabDanceUntil = now + 3.0;
      else if (p.form === 'fox') p.foxTailFanUntil = now + 3.0;
      else if (p.form === 'crane') p.craneBlessUntil = now + 3.2;
      else if (p.form === 'phoenix') p.phoenixHaloUntil = now + 3.2;
      else if (p.form === 'plane') p.tbRollUntil = now + 0.9;
    }
    spawnBurst('stars', p.x, p.y);
  }
  wake();
}

// ---------- 机群与编队特技动作 ----------
function syncFleet(syncForm = false) {
  const n = planeCount();
  // 若扩容后超过 13 层阈值，先切换至复合小部件图层再新增宠物，杜绝瞬间越界 16 层！
  if (n + props.length > 13 && props.length) {
    for (const s of PROP_SLOTS) setLayer(s, null);
    propCompositeActive = true;
  }
  while (planes.length > n) {
    const bye = planes.pop();
    bye.detachFromStack();
    if (bye.stackRider) bye.scatterStack(0);
    bye.gone();
  }
  while (planes.length < n) {
    const idx = planes.length;
    const p = new Plane(idx);
    const saved = savedBarSpots[p.slot];
    if (saved) {
      p.pinnedZone = saved.zone || (saved.pinned ? 'topbar' : '');
      p.pinnedTopBar = p.pinnedZone === 'topbar';
      if (Number.isFinite(saved.x)) p.pinnedBarX = saved.x;
    }
    if (space) {
      p.x = clamp(space.w * (0.12 + (idx % 6) * 0.15), 90, space.w - 90);
      p.y = clamp(barTop(space) + 115 + Math.floor(idx / 6) * 145 + (idx % 3) * 36, barTop(space) + 80, floorY(space) - 80);
    }
    planes.push(p);
  }
  const curRoam = roamMode();
  const isInZone = (p, ez) => {
    if (p.mode === 'stack') return true;
    if (ez === 'topbar') return p.perch?.kind === 'topbar';
    if (ez === 'wall') return p.perch?.kind === 'wall';
    if (ez === 'dock') return (space?.dock && space.dock.pos !== 0) ? p.perch?.kind === 'side_dock' : (p.perch?.kind === 'dock' || p.wantDock || (p.mode === 'glide' && space?.dock?.pos === 0));
    if (ez === 'win') return p.perch?.kind === 'win' || p.wantWin || (p.mode === 'glide' && listExposedWinSpots(p.size).length > 0);
    if (ez === 'bottom') return p.perch?.kind === 'floor' || (p.mode === 'glide' && p.y >= floorY(space) - 180);
    return true;
  };
  for (const p of planes) {
    p.syncAppearance(syncForm);
    const ez = curRoam !== 'free' ? curRoam : p.pinnedZone;
    if (ez && ez !== 'free' && space && !isInZone(p, ez)) {
      if (ez === 'topbar') p.pinToTopBar(p.pinnedBarX);
      else p.sendToZone(ez);
    }
  }
  reconcilePropLayerMode(true);
}

function blowCrossWind() {
  if (!space || space.full) return;
  const dir = Math.random() < 0.5 ? 1 : -1;
  spawnBurst('wind', space.w * 0.34, space.h * 0.40, { dir });
  spawnBurst('wind', space.w * 0.66, space.h * 0.55, { dir });
  for (const p of planes) {
    if (p.mode === 'respawn' || p.mode === 'aim') continue;
    if (p.mode === 'flat') { p.unfoldFromFlatPaper(); continue; }
    const ez = effectiveZone(p);
    if (ez === 'topbar' || p.perch?.kind === 'topbar') {
      p.tbState = 'move';
      p.tbFace = dir;
      p.tbTargetX = dir > 0 ? (p.perch?.r ?? space.w - 40) : (p.perch?.l ?? 40);
      p.tbUntil = now + 1.8;
      p.tbNextAt = 0;
      continue;
    }
    if (ez === 'wall' || (ez === 'dock' && space.dock && space.dock.pos !== 0) || p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') {
      p.swState = 'move';
      p.swFaceY = dir;
      p.swTargetY = dir > 0 ? (p.perch?.maxY ?? floorY(space) - 60) : (p.perch?.minY ?? barTop(space) + 60);
      p.swUntil = now + 1.8;
      p.swNextAt = 0;
      continue;
    }
    if (ez !== 'free') {
      if ((p.form === 'boat' || p.form === 'koi') && p.mode === 'sail') {
        p.boatDir = dir; p.boatBoostUntil = now + 2.4; p.boatWaveVel = dir * 320; p.boatRockAmp = 10;
        spawnBurst('water_wave', p.x - dir * 24, p.y + p.size * 0.22, { dir });
      } else if ((p.form === 'crab' || p.form === 'fox') && p.mode === 'walk') {
        p.crabDir = dir; p.crabBurstVel = dir * 260; p.crabSnapUntil = now + 0.9;
      } else if (p.form === 'frog') {
        p.frogFace = dir; p.frogLeapNow();
      } else {
        p.vx = dir * 280; p.vy = -24;
      }
      continue;
    }
    if (p.form === 'dragon') {
      p.takeoff(-dir * 340, -260);
      p.dragonStuntUntil = now + 1.4;
      p.dragonStuntCenter = { x: clamp(p.x, 180, space.w - 180), y: clamp(p.y - 80, barTop(space) + 160, floorY(space) - 180) };
      p.dragonStuntDir = dir;
    } else if ((p.form === 'boat' || p.form === 'koi') && p.mode === 'sail') {
      p.boatDir = dir; p.boatBoostUntil = now + 2.8; p.boatWaveVel = dir * 420; p.boatRockAmp = 12;
      spawnBurst('water_wave', p.x - dir * 32, p.y + p.size * 0.24, { dir });
    } else if ((p.form === 'crab' || p.form === 'fox') && p.mode === 'walk') {
      p.crabDir = dir; p.crabBurstVel = dir * 310; p.crabSnapUntil = now + 0.9;
    } else if (p.form === 'frog') {
      p.frogFace = dir; p.frogLeapNow(dir * rand(280, 420), -rand(420, 560));
    } else {
      p.takeoff(dir * rand(620, 960), -rand(220, 420));
    }
  }
  if (on('capy', '1')) {
    sendPeer('capybara', { t: 'wind_gust', dir });
    broadcastGenericPeers({ t: 'wind_gust', dir });
  }
  wake();
}

function startAirshow() {
  if (!space || space.full || !planes.length) return;
  clearAimLayer();
  planes.forEach((p, i) => {
    if (p.mode === 'respawn') p.finishRespawn();
    if (p.mode === 'flat') p.unfoldFromFlatPaper();
    if (p.mode === 'ball') p.unfoldFromBall();
    p.drag = null;
    if (effectiveZone(p) !== 'free') {
      p.triggerDoubleClickTrick(p.x, p.y);
      return;
    }
    const dir = i % 2 ? -1 : 1;
    p.x = clamp(p.x, 90, space.w - 90);
    p.y = clamp(p.y, barTop(space) + 95, floorY(space) - 70);

    if (p.form === 'dragon') {
      p.mode = 'glide';
      p.perch = null;
      p.vx = dir * 500; p.vy = -180;
      p.ang = Math.atan2(p.vy, p.vx);
      p.updateDragonSpine(0.016);
      p.dragonStuntUntil = now + 2.4;
      p.dragonStuntDir = dir;
      p.dragonStuntCenter = {
        x: clamp(p.x, 200, space.w - 200),
        y: clamp(p.y - 60, barTop(space) + 170, floorY(space) - 180),
      };
      spawnBurst('stars', p.x, p.y);
    } else if (p.form === 'frog') {
      p.frogChainJumps = 2;
      p.frogLeapNow(dir * rand(220, 340), -rand(680, 840));
      spawnBurst('stars', p.x, p.y);
    } else if (p.form === 'boat') {
      p.splashBoatWave(p.x - dir * 56, p.y + p.size * 0.24);
      p.boatWaveVel = dir * 640;
      p.boatBoostUntil = now + 2.6;
    } else if (p.form === 'crab') {
      p.crabDir = dir;
      p.crabSnapUntil = now + 1.4;
      p.crabBurstVel = dir * 480;
      spawnBurst('stars', p.x, p.y);
    } else if (p.form === 'butterfly') {
      p.takeoff(dir * 260, -320);
      spawnBurst('stars', p.x, p.y);
    } else if (p.form === 'crane') {
      p.takeoff(dir * 280, -300);
      const healed = healScarNear(p.x, p.y, 260);
      spawnBurst('hearts', healed ? healed.x : p.x, healed ? healed.y : p.y);
    } else if (p.form === 'shuriken') {
      p.ricochetsLeft = 5;
      p.takeoff(dir * 1280, -640);
      spawnBurst('impact', p.x, p.y, { ammo: 'slash' });
    } else if (p.form === 'rocket') {
      p.rocketEnd = now + 2.1;
      p.takeoff(rand(-140, 140), -620);
      spawnBurst('firework', p.x, p.y);
    } else if (p.form === 'swallow' || p.form === 'bat' || p.form === 'koi' || p.form === 'fox' || p.form === 'phoenix' || p.form === 'ufo') {
      p.triggerDoubleClickTrick(p.x, p.y);
    } else {
      p.ang = dir > 0 ? 0 : Math.PI;
      p.startLoop(dir, false);
    }
  });
  wake();
}

function stopChaosActivities(withHealFx = true) {
  clearAllScars(withHealFx);
  clearCornerNote();
  clearBombBursts();
  for (const p of planes) {
    p.carpetMode = false;
    p.bombTarget = null;
  }
}

function startCarpetBombing() {
  if (!space || space.full || !planes.length) return;
  if (!isChaos()) { setOpt('chaos', '1'); refreshChrome(); }
  const dir = Math.random() < 0.5 ? 1 : -1;
  planes.forEach((p, i) => {
    if (p.mode === 'respawn') p.finishRespawn();
    if (p.form !== 'plane') p.morphTo('plane', { silent: true });
    p.takeoff(dir * 720, 0);
    p.x = dir > 0 ? 80 + i * 70 : space.w - 80 - i * 70;
    p.y = barTop(space) + 95 + i * 26;
    p.carpetMode = true;
    p.carpetEnd = now + 2.8;
    p.nextBombAt = now + 0.15 + i * 0.12;
  });
  showTip(space.w * 0.5, barTop(space) + 90, isHeavyChaos() ? L('重度震窗地毯式轰炸开始！', 'Heavy window-shake bombing run!') : L('机群地毯式轰炸开始！', 'Carpet bombing run!'), 2.2);
  drawPanel(); wake();
}

function commandAirdropOrange(targetInfo = null) {
  pollCapyPeers();
  if (!planes.length || !space) return;
  const topCapy = capyPeers.filter(c => c.isTop);
  const topOther = otherPeers.filter(o => o.isTop);
  const p = planes.find(x => x.mode !== 'respawn' && x.form === 'plane' && x.model === 'bomber') ?? planes.find(x => x.mode !== 'respawn') ?? planes[0];
  if (p.mode === 'respawn') p.finishRespawn();
  const target = targetInfo ?? (topCapy.length ? any(topCapy) : (topOther.length ? any(topOther) : null));
  if (!target) { p.releaseParachute(null, true); wake(); return; }
  const pid = target.peerId || 'capybara';
  const gift = target.gift !== undefined ? !!target.gift : (pid !== 'capybara');
  p.airdropTarget = { peerId: pid, name: target.name, x: target.cx ?? target.x, y: target.headY ?? target.y, gift };
  if (p.mode !== 'glide') p.takeoff(clamp((p.airdropTarget.x - p.x) * 1.6, -560, 560), -260);
  showTip(p.x, p.y - 24, L('收到呼叫！降落伞橘子空投出发！', 'Roger! Parachute orange inbound!'), 2.0);
  wake();
}

function commandWearHat() {
  pollCapyPeers();
  if (!planes.length || !space) return;
  const top = capyPeers.filter(c => c.isTop);
  const fallback = otherPeers.filter(o => o.isTop);
  const pool = top.length ? top : fallback;
  const p = planes[0];
  if (p.mode === 'respawn') p.finishRespawn();
  if (!pool.length) { showTip(p.x, p.y - 24, L('桌面上没看到可戴帽的桌宠哦', 'No peer pet spotted on desktop'), 2.0); return; }
  p.landAsHat(any(pool));
  wake();
}

// ---------- 主循环（真高刷纯位移 + 重绘降频 + 休眠零占用） ----------
let timer = 0, lastTick = time();
function loop() {
  clearTimeout(timer);
  now = time();
  const dt = clamp(now - lastTick, 0.002, 0.05);
  lastTick = now;

  if (!space || space.full || space.idle) {
    if (fxBursts.length) clearAllFx();
    if (deliveries.length) detachDeliverySlots();
    clearPropHoverCache();
    cancelAllAimHolds(false);
    if (activePropDrag) { activePropDrag.drag = null; activePropDrag = null; }
    clearAimLayer();
    flushStats(true);
    timer = setTimeout(loop, 1000);
    return;
  }

  // 孤儿 aim 层安全护栏：无任何宠物处于按压/拖拽态时强制清除 aim 层，彻底杜绝残留拉弓或手套！
  if (aimOwnerSlot && !planes.some(p => p.slot === aimOwnerSlot && p.mode === 'aim' && p.drag)) {
    clearAimLayer();
  }

  const scarWait = stepScars();
  let propWait = 1000;
  if (isCompositePropsMode()) {
    if (props.length) drawCompositeProps(false);
    for (const pr of props) {
      if (now < (pr.failUntil || 0)) propWait = Math.min(propWait, 55);
      else if (pr.kind === 'fan' || pr.kind === 'portal') propWait = Math.min(propWait, Math.round(propAnimInterval(pr) * 1000));
      else if (pr.kind === 'balloon') propWait = Math.min(propWait, now < pr.respawnAt ? 140 : 48);
      else if (now - pr.lastHit < 0.60 || now < (pr.targetedUntil || 0)) propWait = Math.min(propWait, 90);
    }
  } else {
    if (propCompositeActive) reconcilePropLayerMode(true);
    for (const pr of props) {
      drawProp(pr, false);
      if (now < (pr.failUntil || 0)) propWait = Math.min(propWait, 55);
      else if (pr.kind === 'fan' || pr.kind === 'portal') propWait = Math.min(propWait, Math.round(propAnimInterval(pr) * 1000));
      else if (pr.kind === 'balloon') propWait = Math.min(propWait, now < pr.respawnAt ? 140 : 48);
      else if (now - pr.lastHit < 0.60 || now < (pr.targetedUntil || 0)) propWait = Math.min(propWait, 90);
    }
  }

  let minWait = 900;
  let highAct = fxBursts.length > 0 || deliveries.length > 0;
  for (const p of planes) {
    const topBarActive = p.perch?.kind === 'topbar' && p.tbState !== 'rest';
    const wallActive = (p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') && p.swState !== 'rest';
    const squashing = p.impactSquashDur > 0 && now < p.impactSquashAt + p.impactSquashDur;
    if (topBarActive || wallActive || p.paradeUntil > now || squashing || p.mode === 'aim' || p.mode === 'refold' || p.mode === 'loop' || p.onFire || p.form === 'rocket' || p.form === 'shuriken' || (p.form === 'dragon' && (p.huntTargetSlot || (p.curT > 0 && now - p.curT < 0.55)))) highAct = true;
    minWait = Math.min(minWait, p.tick(dt));
  }
  const fxWait = stepFx(dt);
  const delivWait = stepDeliveries(dt);
  const wait = clamp(Math.min(minWait, fxWait, delivWait, propWait, scarWait), motionMs(highAct), 1000);

  flushStats(false);
  timer = setTimeout(loop, wait);
}
function wake() { lastTick = time(); clearTimeout(timer); loop(); }

// ---------- 对象感知上下文切换辅助 ----------
function setMenuContext(kind, slot = '') {
  clearTimeout(menuResetTimer);
  if (menuCtx.kind === kind && menuCtx.slot === slot) return;
  menuCtx = { kind, slot };
  refreshMenu();
}

function scheduleMenuReset(fromSlot) {
  if (time() - lastRightDownAt < 1.2) return;
  clearTimeout(menuResetTimer);
  menuResetTimer = setTimeout(() => {
    if (time() - lastRightDownAt < 1.2) return;
    if (menuCtx.slot === fromSlot) {
      menuCtx = { kind: 'bar', slot: '' };
      refreshMenu();
    }
  }, 260);
}

// ---------- 滑动时间窗 2D 摇晃揉纸团检测（与拖拽距离无关，高刷不漏计，正常长距离拖动零误触！） ----------
function detectDragShake(d, x, y, t) {
  if (!d.shakePts) {
    d.shakePts = [{ x, y, t }];
    d.segX = x; d.segY = y;
    d.lastDirX = 0; d.lastDirY = 0;
    d.lastVecX = 0; d.lastVecY = 0;
    d.revTimes = [];
    return false;
  }
  d.shakePts.push({ x, y, t });
  while (d.shakePts.length > 42 || (d.shakePts.length > 2 && t - d.shakePts[0].t > 0.42)) {
    d.shakePts.shift();
  }
  while (d.revTimes.length && t - d.revTimes[0] > 0.44) {
    d.revTimes.shift();
  }

  const dx = x - d.segX, dy = y - d.segY;
  let flipped = false;
  if (Math.abs(dx) >= 13) {
    const sx = Math.sign(dx);
    if (d.lastDirX && sx !== d.lastDirX) flipped = true;
    d.lastDirX = sx;
    d.segX = x;
  }
  if (Math.abs(dy) >= 13) {
    const sy = Math.sign(dy);
    if (d.lastDirY && sy !== d.lastDirY) flipped = true;
    d.lastDirY = sy;
    d.segY = y;
  }
  const segD = Math.hypot(dx, dy);
  if (segD >= 15) {
    const ux = dx / segD, uy = dy / segD;
    if ((d.lastVecX || d.lastVecY) && (ux * d.lastVecX + uy * d.lastVecY) < -0.22) {
      flipped = true;
    }
    d.lastVecX = ux; d.lastVecY = uy;
    d.segX = x; d.segY = y;
  }
  if (flipped) d.revTimes.push(t);
  if (d.revTimes.length < 2) return false;

  let winTravel = 0, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let i = 0; i < d.shakePts.length; i++) {
    const pt = d.shakePts[i];
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (i > 0) winTravel += Math.hypot(pt.x - d.shakePts[i - 1].x, pt.y - d.shakePts[i - 1].y);
  }
  const winSpan = Math.hypot(maxX - minX, maxY - minY);
  const winDt = Math.max(0.06, t - d.shakePts[0].t);
  const compact = winTravel / Math.max(18, winSpan);
  return winTravel >= 64 && (compact >= 1.48 || (winTravel / winDt >= 420 && d.revTimes.length >= 2));
}

// ---------- 图层鼠标事件（小部件滚轮秒切 + 免点击滑流/旋风/指针互动 + 1:1 挥甩 + 折纸弹弓 + 摇晃折纸换模） ----------
function updatePlaneSlingshot(p, d, cx, cy) {
  const forkY = d.anchorY - 20;
  const rx = cx - d.anchorX, ry = cy - forkY, r = Math.hypot(rx, ry);
  d.rawPull = r;
  if (r > 1) {
    d.pullDirX = -rx / r;
    d.pullDirY = -ry / r;
  } else {
    d.pullDirX = NaN;
    d.pullDirY = NaN;
  }
  const cl = slingshotVisualDist(r);
  p.x = clamp(r > 1 ? d.anchorX + (rx / r) * cl : cx, 12, space.w - 12);
  p.y = clamp(r > 1 ? forkY + (ry / r) * cl : cy, barTop(space) + 12, floorY(space) - 12);
  if (r >= 12) p.ang = Math.atan2(-ry, -rx);
  syncSlingshotReticle(p, d);
}

desk.on('layer', e => {
  now = time();
  if (!space || space.full) {
    if (e.type === 'leave' && (e.name === 'props_grp0' || e.name === 'props_grp1')) {
      clearPropHoverCache();
    }
    if (e.type === 'up' || e.type === 'cancel') {
      cancelAllAimHolds(false);
      if (activePropDrag) { activePropDrag.drag = null; activePropDrag = null; }
    }
    return;
  }
  // 任何桌面图层收到鼠标按下事件时，宿主必然已收起面板；同步复位 panelOpen 彻底杜绝残留自锁！
  if (e.type === 'down') panelOpen = false;

  // 0. 窗口「折纸书签卷角」互动（左键哗地揭开爆星唤宠，右键 2 行精简菜单）
  if (e.name === 'corner') {
    if (e.type === 'enter' || (e.type === 'down' && e.button === 1)) {
      setMenuContext('corner', 'corner');
      return;
    }
    if (e.type === 'leave') {
      scheduleMenuReset('corner');
      return;
    }
    if (e.type === 'down' && e.button === 0) {
      peelCornerNote(null);
      return;
    }
    return;
  }

  // 1. 折纸桌面小部件交互（支持独立图层 prop0..5 与复合防爆图层 props_grp0..1 按坐标精确命中！）
  const isPropGrp = e.name === 'props_grp0' || e.name === 'props_grp1';
  if (isPropGrp && e.type === 'leave') {
    const prev = lastHoveredPropByGroup[e.name];
    lastHoveredPropByGroup[e.name] = null;
    if (prev) scheduleMenuReset(prev.slot);
    else if (menuCtx.kind === 'prop') scheduleMenuReset(menuCtx.slot);
    return;
  }
  const pr = isPropGrp
    ? ((e.type === 'move' || (e.type === 'up' && (e.button ?? 0) === 0)) && activePropDrag ? activePropDrag : findPropInGroup(e.name, e.x, e.y))
    : props.find(k => k.slot === e.name);
  if (pr) {
    if (e.type === 'enter' || (e.type === 'down' && e.button === 1)) {
      setMenuContext('prop', pr.slot);
      if (e.button === 1) return;
    } else if (e.type === 'leave') {
      scheduleMenuReset(pr.slot);
      return;
    }
    if (e.type === 'move' && !pr.drag && !activePropDrag && isPropGrp) {
      setMenuContext('prop', pr.slot);
      return;
    }
    if (e.type === 'wheel') {
      if (now < pr.wheelCd) return;
      pr.wheelCd = now + 0.14;
      if (pr.kind === 'fan') {
        stepFanDir(pr, e.delta >= 0 ? 1 : -1);
      } else if (pr.kind === 'trampoline') {
        pr.power = pr.power > 1.1 ? 1.0 : 1.48;
        pr.lastKey = ''; drawProp(pr, true);
        showTip(pr.x, pr.y - 48, pr.power > 1.1 ? L('跳板切换为：超级冲天弹力！', 'Trampoline: SUPER bounce!') : L('跳板切换为：标准柔和弹力', 'Trampoline: Standard bounce'), 1.6);
        refreshMenu();
      } else {
        cyclePropKind(pr);
      }
      wake(); return;
    }
    if (e.type === 'down' && e.button === 0) {
      pr.drag = { dx: pr.x - e.x, dy: pr.y - e.y, sx: e.x, sy: e.y, moved: false, grpSlot: isPropGrp ? e.name : '' };
      activePropDrag = pr;
      setMenuContext('prop', pr.slot);
    } else if (e.type === 'move' && pr.drag) {
      if (Math.hypot(e.x - pr.drag.sx, e.y - pr.drag.sy) > 6) pr.drag.moved = true;
      pr.x = clamp(e.x + pr.drag.dx, 54, space.w - 54);
      pr.y = clamp(e.y + pr.drag.dy, barTop(space) + 54, floorY(space) - 54);
      pr.baseY = pr.y;
      drawProp(pr, true);
    } else if (e.type === 'up' && (e.button ?? 0) === 0 && pr.drag) {
      const wasClick = pr.drag && !pr.drag.moved;
      const wasMoved = pr.drag && pr.drag.moved;
      pr.drag = null;
      if (activePropDrag === pr) activePropDrag = null;
      if (wasClick) {
        const isDbl = now - (pr.lastClickAt || 0) < 0.36;
        pr.lastClickAt = isDbl ? 0 : now;
        if (pr.kind === 'fan') {
          stepFanDir(pr, 1);
        } else if (pr.kind === 'trampoline') {
          pr.power = pr.power > 1.1 ? 1.0 : 1.48;
          pr.lastKey = ''; drawProp(pr, true);
          showTip(pr.x, pr.y - 48, pr.power > 1.1 ? L('跳板切换为：超级冲天弹力！', 'Trampoline: SUPER bounce!') : L('跳板切换为：标准柔和弹力', 'Trampoline: Standard bounce'), 1.6);
          refreshMenu();
        } else if (isDbl) {
          cyclePropStyle(pr);
        }
      } else if (wasMoved) {
        if (pr.kind === 'fan') notifyCapyFan();
        if (isCompositePropsMode()) drawCompositeProps(true);
      }
    }
    return;
  }

  // 2. 九大折纸宠物交互
  const p = planes.find(k => k.slot === e.name);
  if (!p || p.mode === 'respawn') return;

  if (e.type === 'down' && e.button === 1) {
    lastRightDownAt = now;
    if (!planes.some(k => k.drag)) cancelAllAimHolds(false);
    setMenuContext('pet', p.slot);
    return;
  }

  // 宿主仅在 !l.down 时才发送 enter，因此 aim 态收到 enter 表明鼠标捕获已丢失 -> 立刻自愈收弓（不销毁图层）
  if (e.type === 'enter') {
    if (p.mode === 'aim') cancelAimHold(p, false);
    setMenuContext('pet', p.slot);
    p.hoverEnterAt = now;
    p.hoverLastX = e.x ?? p.x;
    p.hoverLastY = e.y ?? p.y;
    // 防躲鼠标：鼠标移入准备点击时绝不吓跑任何模型，统一给 0.9s 温和迎客驻留！
    p.hoverCalmUntil = now + 0.90;
    if (p.form === 'frog' && p.mode === 'perch') {
      p.frogCrouchUntil = now + 0.50;
      p.frogJumpAt = Math.max(p.frogJumpAt, now + 0.95);
      p.draw(false);
    } else if (p.form === 'crab' && p.mode === 'walk') {
      p.crabHoverPauseUntil = now + 0.70;
      p.crabSnapUntil = now + 0.55;
      p.draw(false);
    } else if (p.form === 'butterfly') {
      p.bfTarget = null;
    }
    return;
  }
  if (e.type === 'leave') {
    p.hoverEnterAt = 0;
    scheduleMenuReset(p.slot);
    return;
  }

  // 滚轮悬停秒变 9 大折纸形态（若正在拖拽拉弓，立刻清掉旧弹弓并无缝接管为新形态按住态！）
  if (e.type === 'wheel') {
    if (now < p.wheelCd) return;
    p.wheelCd = now + 0.16;
    const step = e.delta >= 0 ? 1 : -1;
    const nextForm = FORMS[(FORMS.indexOf(p.form) + step + FORMS.length) % FORMS.length];
    const wasHolding = p.mode === 'aim' && !!p.drag;
    clearAimLayer(p.slot);
    p.morphTo(nextForm, { manual: true, keepHold: wasHolding, holdX: e.x ?? p.x, holdY: e.y ?? p.y });
    wake(); return;
  }

  // 按 15 大折纸形态物理特性定制的免点击鼠标互动（含顶栏/侧栏即时满帧唤醒 + 鼠标静止礼让 + 慢移欲点保护区）
  if (e.type === 'near') {
    if (p.mode === 'aim') return;
    p.hoverLastX = e.x; p.hoverLastY = e.y;
    const distNear = Math.hypot(e.x - p.x, e.y - p.y);
    if (isDodgeOn() && (p.perch?.kind === 'topbar' || p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock' || p.perch?.kind === 'dock' || p.perch?.kind === 'win')) {
      if (distNear < p.size * 0.62) {
        if (!p.hoverEnterAt) p.hoverEnterAt = now;
        else if (now - p.hoverEnterAt >= 0.52 && p.tryDodgeCursor(e.x, e.y)) {
          wake();
          return;
        }
      } else {
        p.hoverEnterAt = 0;
      }
    }
    const mMode = mousePlayMode();
    if (mMode === 'off') return;
    if (p.perch?.kind === 'topbar') {
      p.tbState = 'emote';
      p.tbUntil = now + rand(1.4, 2.2);
      p.tbFace = e.x >= p.x ? 1 : -1;
      p.ang = p.tbFace >= 0 ? 0 : Math.PI;
      p.frogFace = p.tbFace;
      p.crabDir = p.tbFace;
      p.boatDir = p.tbFace;
      p.lastKey = '';
      if (now >= p.windCd) {
        p.windCd = now + 1.8;
        spawnBurst('stars', p.x, p.y);
      }
      wake();
      return;
    }
    if (p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') {
      p.swState = 'emote';
      p.swUntil = now + rand(1.4, 2.2);
      p.swFaceY = e.y >= p.y ? 1 : -1;
      p.lastKey = '';
      if (now >= p.windCd) {
        p.windCd = now + 1.8;
        spawnBurst('stars', p.x, p.y);
      }
      wake();
      return;
    }
    const lively = mMode === 'lively';
    const distToPet = Math.hypot(e.x - p.x, e.y - p.y);
    const dtC = p.curT > 0 ? clamp(now - p.curT, 0.02, 0.5) : 0;
    const rvx = dtC > 0 ? (e.x - p.curX) / dtC : 0;
    const rvy = dtC > 0 ? (e.y - p.curY) / dtC : 0;
    p.curVx = dtC > 0 ? p.curVx * 0.35 + rvx * 0.65 : 0;
    p.curVy = dtC > 0 ? p.curVy * 0.35 + rvy * 0.65 : 0;
    p.curX = e.x; p.curY = e.y; p.curT = now;
    p.lastCursor = { x: e.x, y: e.y, t: now };
    const mSpd = Math.hypot(p.curVx, p.curVy);
    const aimingToClick = (distToPet < p.size * 0.78 && mSpd < 360) || (now - p.lastTapAt < 0.55) || (now < p.tapHoldUntil);
    if (aimingToClick) p.hoverCalmUntil = Math.max(p.hoverCalmUntil, now + 0.55);

    // 1) 折纸游龙：纯物理「舞龙戏珠 / 盘龙绕珠」，慢移贴近时自动温顺悬停不躲点击！
    if (p.form === 'dragon') {
      wake();
      return;
    }

    // 2) 折纸蝴蝶：慢移靠近时原地悬停迎接点击，持续牵引移动时才轻盈偏置伴飞
    if (p.form === 'butterfly') {
      if (p.mode === 'glide' && distToPet < (lively ? 175 : 130)) {
        if (aimingToClick) {
          p.bfTarget = null;
        } else if (mSpd >= 260) {
          p.bfTarget = { x: e.x, y: e.y, t: now, side: p.x >= e.x ? 1 : -1 };
        }
        if (!aimingToClick && mSpd > 1250 && distToPet < 95 && now > p.windCd) {
          p.windCd = now + 2.2;
          p.vy -= 230;
          p.vx += clamp(p.curVx * 0.18, -220, 220);
          spawnBurst('stars', p.x, p.y);
        }
        wake();
      }
      return;
    }

    // 3) 蓄力跳跳蛙：慢移靠近时乖乖蹲伏等你点击/双击，绝不因鼠标靠近而自己逃走！仅高速横扫才借风起跳
    if (p.form === 'frog') {
      if (p.mode === 'perch' && distToPet < (lively ? 96 : 76)) {
        p.frogCrouchUntil = now + 0.55;
        if (distToPet < 68 && mSpd < 900) {
          p.frogJumpAt = Math.max(p.frogJumpAt, now + 0.85);
        }
        p.draw(false);
        if (!aimingToClick && mSpd > (lively ? 1280 : 1580) && now > p.windCd) {
          p.windCd = now + 1.8;
          p.frogFace = e.x >= p.x ? -1 : 1;
          p.takeoff(p.frogFace * rand(220, 340), -rand(500, 660));
          spawnBurst('stars', p.x, p.y);
          wake();
        }
      }
      return;
    }

    // 4) 折纸螃蟹：慢移准备点击时原地驻足举钳迎接；仅极快挥扫才横向急闪
    if (p.form === 'crab') {
      if (p.mode === 'walk') {
        if (aimingToClick) {
          p.crabHoverPauseUntil = now + 0.65;
          p.crabHover = null;
          p.draw(false);
          return;
        }
        const sideDist = Math.abs(e.x - p.x);
        if (sideDist >= 22 && sideDist < p.size * 1.15 && Math.abs(e.y - p.y) < p.size * 0.65) {
          p.crabHover = { x: e.x, y: e.y, t: now };
          p.draw(false);
        } else if (p.crabHover) {
          p.crabHover = null;
          p.draw(false);
        }
        if (distToPet < (lively ? 92 : 68) && mSpd > (lively ? 1220 : 1520)) {
          p.crabSnapUntil = now + 0.7;
          p.crabDodgeUntil = now + 0.85;
          p.crabDir = e.x >= p.x ? -1 : 1;
          wake();
        }
      }
      return;
    }

    // 5) 旋风手里剑：慢移贴近准备双击时温和降速；快划才「弹反偏转加速」
    if (p.form === 'shuriken') {
      if (aimingToClick) return;
      if (mSpd > (lively ? 1050 : 1340) && distToPet < 96 && now > p.windCd) {
        p.windCd = now + 1.2;
        const sp = clamp(Math.max(960, Math.hypot(p.vx, p.vy) * 1.15), 960, 2650);
        const dirAng = Math.atan2(p.curVy, p.curVx);
        p.vx = Math.cos(dirAng) * sp;
        p.vy = Math.sin(dirAng) * sp;
        p.ricochetsLeft = Math.max(p.ricochetsLeft, 3);
        spawnBurst('stars', p.x, p.y);
        wake();
      }
      return;
    }

    // 6) 风帆船：悬停船左侧或右侧水面时显示柔和涟漪感应圈（点击即可拍浪推船！），垂钓中快掠浮漂立刻惊鱼收竿
    if (p.form === 'boat') {
      if (p.mode === 'sail') {
        if (now < p.boatFishUntil) {
          if (Math.hypot(e.x - p.x, e.y - (p.y + p.size * 0.5)) < 48 && mSpd > 520) {
            p.reelInBoatFish();
            wake();
          }
          return;
        }
        const sideDist = Math.abs(e.x - p.x);
        if (sideDist >= 22 && sideDist < p.size * 1.52 && Math.abs(e.y - p.y) < p.size * 0.68) {
          p.boatHover = { x: e.x, y: e.y, t: now };
          p.draw(false);
        } else if (p.boatHover) {
          p.boatHover = null;
          p.draw(false);
        }
        if (!aimingToClick && Math.abs(p.curVx) > (lively ? 820 : 1120) && distToPet < 120 && now > p.windCd) {
          p.windCd = now + 1.4;
          p.boatDir = p.curVx >= 0 ? 1 : -1;
          p.boatWaveVel = clamp(p.boatWaveVel + p.boatDir * 240, -640, 640);
          p.boatBoostUntil = now + 2.0;
          p.boatRockAmp = Math.max(p.boatRockAmp, 9);
          spawnBurst('water_wave', e.x, p.y + p.size * 0.26, { dir: p.boatDir });
          wake();
        }
      }
      return;
    }

    // 7) 穿云纸火箭：慢移准备点击时不偏移；快移指针时微调推力矢向
    if (p.form === 'rocket') {
      if (!aimingToClick && p.mode === 'glide' && mSpd > 750 && distToPet < 120) {
        p.vx += clamp(p.curVx * 0.12, -180, 180);
        wake();
      }
      return;
    }

    // 8) 纸飞机 & 千纸鹤：慢移准备点击时不吹飞；快速挥扫/刻意绕圈才触发热气流旋风
    if (aimingToClick) return;
    const curAng = Math.atan2(e.y - p.y, e.x - p.x);
    if (now > p.orbitResetAt) { p.orbitRad = 0; p.orbitLastAng = curAng; }
    if (p.orbitLastAng !== null && distToPet > 20 && distToPet < (lively ? 175 : 145)) {
      const da = wrapPi(curAng - p.orbitLastAng);
      if (Math.abs(da) < 1.25) p.orbitRad += da;
      p.orbitResetAt = now + 0.65;
    }
    p.orbitLastAng = curAng;

    const orbitNeed = lively ? 4.4 : 5.4;
    if (Math.abs(p.orbitRad) >= orbitNeed && now > p.windCd) {
      p.orbitRad = 0;
      if (p.form === 'crane') {
        p.windCd = now + 3.5;
        p.vy -= 220;
        spawnBurst('hearts', p.x, p.y);
      } else {
        p.windCd = now + (lively ? 2.8 : 5.5);
        spawnBurst('warp', p.x, p.y);
        p.takeoff(clamp((p.x - e.x) * 3, -500, 500), -rand(400, 520));
        p.startLoop(p.orbitRad >= 0 ? 1 : -1, false);
      }
      wake();
      return;
    }

    const fanSpd = lively ? 1100 : 1580;
    const fanDist = lively ? 135 : 96;
    if (mSpd > fanSpd && distToPet < fanDist && now > p.windCd) {
      p.windCd = now + (lively ? 1.4 : 3.0);
      if (p.form === 'crane') {
        p.vx += clamp(p.curVx * 0.16, -240, 240);
        p.vy -= 120;
        spawnBurst('stars', p.x, p.y);
      } else {
        spawnBurst('wind', (p.x + e.x) / 2, (p.y + e.y) / 2, { dir: p.curVx >= 0 ? 1 : -1 });
        if (p.mode === 'perch' || p.mode === 'stuck' || p.mode === 'hover') {
          p.takeoff(clamp(p.curVx * 0.32, -680, 680), -rand(240, 380));
        } else {
          p.vx += clamp(p.curVx * 0.22, -400, 400);
          p.vy += clamp(p.curVy * 0.22 - 90, -380, 220);
        }
      }
      wake();
    }
    return;
  }
  if (e.type === 'far') {
    p.lastCursor = null; p.curT = 0; p.curVx = 0; p.curVy = 0;
    p.cursorEngageAt = 0; p.orbitRad = 0; p.orbitLastAng = null;
    p.bfStillSince = 0; p.bfTarget = null;
    if (p.boatHover || p.crabHover) { p.boatHover = null; p.crabHover = null; p.draw(false); }
    return;
  }

  if (e.type === 'down' && e.button === 0) {
    // 取消任何上一击尚未触发的单击延迟动作，避免干扰即将命中的第 2 下双击
    p.pendingTapAct = '';
    p.pendingTapAt = 0;
    // 点击被踩扁的薄纸片 -> 立刻触发折纸动作弹起复原！
    if (p.mode === 'flat') {
      p.flatUntil = Math.min(p.flatUntil, now + 0.95);
      wake(); return;
    }
    // 帆船垂钓中点击船身或浮漂 -> 立刻提竿收鱼！
    if (p.form === 'boat' && p.mode === 'sail' && now < p.boatFishUntil) {
      p.reelInBoatFish();
      wake(); return;
    }
    // 统一进入 beginFormHold（水陆宽画布模型不再在 down 提前 return 拦截长按拖拽；快速短点松手时仍在 up 触发拍浪/侧戳！）
    beginFormHold(p, e.x, e.y, p.mode);
    wake(); return;
  }

  if (e.type === 'move' && p.mode === 'aim' && p.drag) {
    const d = p.drag;
    const prev = d.path[d.path.length - 1];
    const stepX = e.x - prev.x, stepY = e.y - prev.y;
    const stepD = Math.hypot(stepX, stepY);
    const stepDt = Math.max(0.012, now - prev.t);
    if (stepD >= 0.4) d.lastMoveT = now;
    d.curX = e.x; d.curY = e.y;
    d.moveVx = stepX / stepDt;
    d.swingDeg = (d.swingDeg || 0) * 0.72 + clamp(-d.moveVx * 0.024, -22, 22) * 0.28;
    d.travel += stepD;
    const prevMaxDisp = d.maxDisp || 0;
    d.maxDisp = Math.max(prevMaxDisp, Math.hypot(e.x - d.startX, e.y - d.startY));
    d.path.push({ x: e.x, y: e.y, t: now });
    if (d.path.length > 14) d.path.shift();

    // 滑动时间窗 2D 快速摆动检测：已锁定弹弓时不误触白手套揉团；其余拖拽态任意位置快摆即刻揉团准备换模！
    if (!d.slingshotLocked && !d.crumpledInHand && detectDragShake(d, e.x, e.y, now)) {
      if (d.carryStack && p.stackRider) { p.scatterStack(0); d.carryStack = false; }
      d.crumpledInHand = true;
      d.shakeMorph = true;
      d.crumpledAt = now;
      d.lastShakeMoveAt = now;
      d.slingshot = false;
      d.kind = 'glove_carry';
      clearAimLayer(p.slot);
      p.x = clamp(e.x, 28, space.w - 28);
      p.y = clamp(e.y, 18, floorY(space) - 20);
      spawnBurst('confetti', p.x, p.y, { stamp: isComic() ? L('揉团!', 'BALL!') : '' });
      p.draw(true);
      return;
    }
    if (d.crumpledInHand) {
      if (stepD >= 4) d.lastShakeMoveAt = now;
      p.x = clamp(e.x, 28, space.w - 28);
      p.y = clamp(e.y, 18, floorY(space) - 20);
      p.draw(true);
      return;
    }

    // 0) 统一等待态（press_pending）：位移未满 CLICK_DRAG_PX（12px）保持零手套原位，拖满 12px 才丝滑切入弹弓或白手套抓持！
    if (d.kind === 'press_pending') {
      const disp0 = Math.hypot(e.x - d.startX, e.y - d.startY);
      if (disp0 < CLICK_DRAG_PX) return;
      const isEdge = d.prevPerch?.kind === 'topbar' || d.prevPerch?.kind === 'wall' || d.prevPerch?.kind === 'side_dock';
      const tm = throwMode();
      if (p.form === 'plane' && !isEdge && !d.carryStack && (tm === 'slingshot' || (tm === 'hybrid' && holdElapsedMs(d) < HOLD_GLOVE_MS))) {
        d.kind = 'plane';
        d.slingshot = true;
        d.slingshotLocked = true;
        p.perch = null;
        updatePlaneSlingshot(p, d, e.x, e.y);
        p.draw(true);
        drawAim(p);
        return;
      }
      promoteToGloveCarry(p, d, e.x, e.y);
      p.draw(true);
      return;
    }

    // 1) 青蛙原地按压蓄力跳：微移调整朝向/跳距，拖离 >= 34px 无缝切 QQ 农场同层白手套拎走！
    if (d.kind === 'frog_press') {
      if (Math.hypot(e.x - d.startX, e.y - d.startY) >= 34) {
        promoteToGloveCarry(p, d, e.x, e.y);
        p.draw(true);
        return;
      }
      const ch = frogPressCharge(p);
      p.frogFace = ch.dir;
      drawFrogCharge(p);
      p.draw(true);
      return;
    }

    // 2) 旋风手里剑指尖蓄转 / 纸火箭点火蓄压：原地微移瞄准，拖离 >= 34px 切白手套拎换发射点！
    if (d.kind === 'spin_charge' || d.kind === 'rocket_charge') {
      const dist0 = Math.hypot(e.x - d.startX, e.y - d.startY);
      if (dist0 >= 34) {
        p.onFire = false;
        promoteToGloveCarry(p, d, e.x, e.y);
        p.draw(true);
        return;
      }
      if (d.kind === 'spin_charge') {
        if (dist0 >= 10) d.aimAng = Math.atan2(e.y - d.startY, e.x - d.startX);
        drawShurikenCharge(p);
      } else {
        const tilt = clamp((e.x - d.startX) / 55, -1, 1) * 0.92;
        d.aimAng = -Math.PI / 2 + tilt;
        p.ang = d.aimAng;
        drawRocketCharge(p);
      }
      p.draw(true);
      return;
    }

    // 4) QQ 农场白色小手套同层零延迟捏住任意模型拖放至任意位置（支持整座叠叠乐搬家与跨区拖放！）
    if (d.kind === 'glove_carry') {
      clearAimLayer(p.slot);
      p.x = clamp(e.x, 28, space.w - 28);
      p.y = clamp(e.y, 18, floorY(space) - 20);
      if (stepD >= 3 && p.form === 'dragon') {
        p.ang = wrapPi(p.ang + wrapPi(Math.atan2(stepY, stepX) - p.ang) * 0.45);
        p.updateDragonSpine(stepDt);
      }
      if (p.form === 'crab') p.crabSnapUntil = now + 0.35;
      p.draw(true);
      if (d.carryStack && p.stackRider) {
        for (let r = p.stackRider, guard = 0; r && guard++ < 8; r = r.stackRider) {
          r.syncStackPos();
          r.draw(false);
        }
      }
      return;
    }

    // 5) 经典纸飞机：整数毫秒统一 300ms 临界区；先判长按是否已在 prevMaxDisp < 18 时成熟，杜绝浮点误差与定时器竞态
    const tm = throwMode();
    const dispFromStart = Math.hypot(e.x - d.startX, e.y - d.startY);
    const elapsedMs = holdElapsedMs(d);
    if ((tm === 'hybrid' || tm === 'slingshot') && !d.slingshot && !d.slingshotLocked) {
      if (tm === 'hybrid' && elapsedMs >= PLANE_HOLD_GLOVE_MS && prevMaxDisp < PLANE_SLING_DISP) {
        d.kind = 'glove_carry';
        clearAimLayer(p.slot);
        p.x = clamp(e.x, 28, space.w - 28);
        p.y = clamp(e.y, 18, floorY(space) - 20);
        p.draw(true);
        return;
      }
      if (dispFromStart >= PLANE_SLING_DISP && (tm === 'slingshot' || elapsedMs < PLANE_HOLD_GLOVE_MS)) {
        d.slingshot = true;
        d.slingshotLocked = true;
      }
    }
    if (d.slingshot) {
      updatePlaneSlingshot(p, d, e.x, e.y);
      p.draw(true);
      drawAim(p);
    } else {
      p.x = clamp(e.x, 28, space.w - 28);
      p.y = clamp(e.y, 18, floorY(space) - 20);
      if (stepD >= 3) p.ang = Math.atan2(stepY, stepX);
      p.draw(true);
    }
    return;
  }

  // 兼容兜底：官方主程序在截图抢占捕获后按松开补发 up，此处保留 cancel 兼容处理
  if (e.type === 'cancel') {
    cancelAimHold(p, false);
    wake(); return;
  }

  if (e.type === 'up' && (e.button ?? 0) === 0) {
    const d = p.drag;
    p.drag = null;
    clearAimLayer(p.slot);
    if (!d || p.mode !== 'aim') return;

    const held = now - d.startT;
    const endX = Number.isFinite(e.x) ? e.x : p.x;
    const endY = Number.isFinite(e.y) ? e.y : p.y;
    const netDist = Math.hypot(endX - d.startX, endY - d.startY);
    const spec = MODEL_SPEC[p.model];
    if (d.kind === 'plane' && !d.slingshot && !d.slingshotLocked && throwMode() === 'hybrid' && holdElapsedMs(d) >= PLANE_HOLD_GLOVE_MS && (d.maxDisp || 0) < PLANE_SLING_DISP) {
      d.kind = 'glove_carry';
    }

    if (d.crumpledInHand) {
      const fv = calcFlickVel(d.path, endX, endY, 1.15, 2200);
      const spd = Math.hypot(fv.vx, fv.vy);
      if (d.shakeMorph) {
        // 摇晃揉团松手：轻轻松手立刻就地三段折纸随机换模；用力甩出先弹跳 1.2s 再折纸随机换模！
        if (spd < 340) {
          p.refoldFromShakeBall({ inHand: false });
        } else {
          p.crumpleToBall(fv.vx, fv.vy, '', { forceMorph: true });
        }
        wake(); return;
      }
      if (netDist < 12 && held < 0.28) { p.unfoldFromBall(); wake(); return; }
      p.crumpleToBall(spd > 140 ? fv.vx : rand(-260, 260), spd > 140 ? fv.vy : -300);
      wake(); return;
    }

    // 0) 纯粹短点（press_pending 直接松手）：全程零白手套！双击触发区内安全特技，单击即时轻巧响应！
    if (d.kind === 'press_pending') {
      p.perch = d.prevPerch;
      if (now - p.lastTapAt < 0.42) {
        p.lastTapAt = 0;
        p.triggerDoubleClickTrick(endX, endY);
      } else {
        p.lastTapAt = now;
        p.handleSingleClick(endX, endY, d);
      }
      wake(); return;
    }

    // 1) 青蛙长按蓄力松手弹跳：固定区遵循走廊跳距，自由区随按压时长平滑递增（420 -> 1380 px/s）！
    if (d.kind === 'frog_press') {
      const ch = frogPressCharge(p, d);
      if (effectiveZone(p) !== 'free') {
        p.frogFace = ch.dir;
        p.frogLeapNow();
      } else {
        p.frogLeapNow(ch.vx, ch.vy);
      }
      spawnBurst('stars', p.x, p.y + p.size * 0.22);
      stats.maxSpd = Math.max(stats.maxSpd, Math.hypot(ch.vx, ch.vy));
      markStats();
      wake(); return;
    }

    // 2) 旋风手里剑蓄转松手激射
    if (d.kind === 'spin_charge') {
      const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.12, 1);
      const fv = calcFlickVel(d.path, endX, endY, 1.35, 2850);
      const fSpd = Math.hypot(fv.vx, fv.vy);
      const ang = fSpd > 180 ? Math.atan2(fv.vy, fv.vx) : (d.aimAng ?? p.ang);
      const spd = effectiveZone(p) !== 'free' ? 320 : clamp(Math.max(fSpd, 960 + pct * 1890), 960, 2850);
      p.ricochetsLeft = pct > 0.65 ? 5 : 4;
      p.takeoff(Math.cos(ang) * spd, Math.sin(ang) * spd);
      spawnBurst('stars', p.x, p.y);
      stats.maxSpd = Math.max(stats.maxSpd, spd);
      markStats(); wake(); return;
    }

    // 3) 折纸火箭点火蓄压松手升空
    if (d.kind === 'rocket_charge') {
      const pct = clamp((now - (d.chargeStartT ?? d.startT)) / 0.95, 0.12, 1);
      const ang = d.aimAng ?? (-Math.PI / 2);
      const spd = effectiveZone(p) !== 'free' ? 280 : (620 + pct * 1030);
      p.rocketEnd = now + (1.6 + pct * 1.4);
      if (p.onFire) p.fireUntil = now + (2.0 + pct * 1.8);
      p.takeoff(Math.cos(ang) * spd, effectiveZone(p) !== 'free' ? -24 : Math.sin(ang) * spd);
      spawnBurst(pct > 0.7 ? 'firework' : 'stars', p.x, p.y + 18);
      wake(); return;
    }

    // 4) QQ 农场白手套松手安置：若仅原地长按看了一眼手套并未拖动（< 12px），温柔放回原固定区/原位不误解固定！
    if (d.kind === 'glove_carry') {
      const fv = calcFlickVel(d.path, endX, endY, 0.95, 1650);
      const fSpd = Math.hypot(fv.vx, fv.vy);
      if ((d.maxDisp || 0) < CLICK_DRAG_PX && fSpd < 120) {
        p.x = d.baseX;
        p.y = d.baseY;
        p.perch = d.prevPerch;
        p.mode = (d.prevMode && d.prevMode !== 'aim') ? d.prevMode : 'perch';
        if (p.form === 'dragon') p.updateDragonSpine(0.016);
        p.lastKey = '';
        p.draw(true);
        wake(); return;
      }
      placeGloveDrop(p, endX, endY, fv, d);
      wake(); return;
    }

    // 6) 经典纸飞机短点（悬停 / 揉团）与愤怒的小鸟弹弓 / 挥甩发射
    if (netDist < 14 && held < 0.28 && d.travel < 28) {
      if (d.prevMode === 'hover' || (now - p.lastPoke < 1.3 && p.pokes >= 1)) {
        p.pokes = 0;
        p.crumpleToBall(rand(-420, 420), -rand(320, 460));
      } else {
        p.pokes = 1; p.lastPoke = now;
        p.mode = 'hover'; p.hoverUntil = now + 1.7;
      }
      wake(); return;
    }

    const fv = calcFlickVel(d.path, endX, endY, spec.launch, spec.maxV);
    const flickSpd = Math.hypot(fv.vx, fv.vy);
    if (!d.slingshot && flickSpd < 280 && on('capy', '1') && (capyPeers.length || otherPeers.length)) {
      const hitCapy = capyPeers.find(c => c.isTop && Math.abs(endX - c.cx) < c.w * 0.48 && Math.abs(endY - c.headY) < c.h * 0.48)
        ?? otherPeers.find(o => o.isTop && Math.abs(endX - o.cx) < o.w * 0.48 && Math.abs(endY - o.headY) < o.h * 0.48);
      if (hitCapy) { p.landAsHat(hitCapy); wake(); return; }
    }

    if (d.slingshot) {
      if (Number.isFinite(e.x) && Number.isFinite(e.y)) updatePlaneSlingshot(p, d, endX, endY);
      const forkY = d.anchorY - 20;
      const dx = d.anchorX - p.x, dy = forkY - p.y, visPull = Math.hypot(dx, dy);
      const rawPull = Number.isFinite(d.rawPull) ? d.rawPull : visPull;
      if (rawPull < 24 || (visPull < 1 && !Number.isFinite(d.pullDirX))) {
        p.mode = 'hover'; p.hoverUntil = now + 1.4;
        p.onFire = false;
        p.fireUntil = 0;
        p.draw(true); wake(); return;
      }
      const ux = Number.isFinite(d.pullDirX) ? d.pullDirX : (dx / visPull);
      const uy = Number.isFinite(d.pullDirY) ? d.pullDirY : (dy / visPull);
      const power = slingshotLaunchPower(rawPull, spec);
      const vx = ux * power, vy = uy * power;
      if (p.onFire) p.fireUntil = now + 4.4;
      if (roamMode() !== 'free' && power >= 620) {
        setOpt('roam', 'free');
        p.clearPin();
        settleFleetToZone('free', p);
        savePinnedBarSpots();
        refreshChrome();
        if (panelOpen) drawPanel();
      }
      p.takeoff(vx, vy);
      if (p.model === 'boomerang') { p.homeX = d.anchorX; p.homeY = forkY; p.returnActive = true; }
      if (isChaos() && rawPull >= 56 && Number.isFinite(d.reticleX) && Number.isFinite(d.reticleY)) {
        p.bombTarget = { x: d.reticleX, y: d.reticleY, winId: findWinAt(d.reticleX, d.reticleY), tMax: now + 1.25 };
      }
      stats.maxSpd = Math.max(stats.maxSpd, power);
      markStats(); wake(); return;
    }

    if (flickSpd >= 220) {
      if (roamMode() !== 'free' && flickSpd >= 420) {
        setOpt('roam', 'free');
        p.clearPin();
        settleFleetToZone('free', p);
        savePinnedBarSpots();
        refreshChrome();
        if (panelOpen) drawPanel();
      }
      p.takeoff(fv.vx, fv.vy);
      if (p.model === 'boomerang') { p.homeX = d.startX; p.homeY = d.startY; p.returnActive = true; }
      if (isChaos() && flickSpd >= 980) {
        const bx = clamp(p.x + (fv.vx / flickSpd) * 340, 48, space.w - 48);
        const by = clamp(p.y + (fv.vy / flickSpd) * 340, barTop(space) + 48, floorY(space) - 48);
        p.bombTarget = { x: bx, y: by, winId: findWinAt(bx, by), tMax: now + 0.95 };
      }
      stats.maxSpd = Math.max(stats.maxSpd, flickSpd);
      markStats();
    } else {
      placeGloveDrop(p, endX, endY, fv, d);
    }
    wake();
  }
});

// 正式切入 QQ 农场白手套拎持态（仅在拖满 CLICK_DRAG_PX=12px 或原地长按满 HOLD_GLOVE_MS=320ms 时调用）
function promoteToGloveCarry(p, d, x, y) {
  d.kind = 'glove_carry';
  d.gloveAt = now;
  d.slingshot = false;
  clearAimLayer(p.slot);
  if (p.stackHost) p.detachFromStack();
  if (p.stackRider) d.carryStack = true;
  p.perch = null;
  p.stuckWinId = null;
  p.bombTarget = null;
  p.x = clamp(x, 20, space.w - 20);
  p.y = clamp(y, 16, floorY(space) - 18);
  if (p.form === 'dragon') p.updateDragonSpine(0.016);
  if (d.carryStack && p.stackRider) {
    for (let r = p.stackRider, guard = 0; r && guard++ < 8; r = r.stackRider) {
      r.syncStackPos();
      r.draw(false);
    }
  }
  p.lastKey = '';
}

// 按下初始化（全 15 形态统一先入 press_pending 零手套原位等待：短点松手直接交互不闪手套，拖动 >= 12px 或长按 >= 320ms 才出白手套！）
function beginFormHold(p, x, y, prevMode) {
  const prevPerch = p.perch ? { ...p.perch } : null;
  p.mode = 'aim';
  p.stuckWinId = null; p.bombTarget = null;
  p.overloadAt = 0; p.vx = 0; p.vy = 0;
  p.boatHover = null; p.crabHover = null;
  p.boatFishUntil = 0; p.crabDanceUntil = 0;
  const base = {
    startX: x, startY: y, curX: x, curY: y, baseX: p.x, baseY: p.y, startT: now, startMs: Date.now(),
    chargeStartT: now, gloveAt: 0,
    downOffsetX: x - p.x, downOffsetY: y - p.y,
    lastMoveT: now, winSig: spaceWinSig, swingDeg: 0,
    prevMode, prevPerch, moveVx: 0,
    carryStack: !!p.stackRider,
    anchorX: clamp(x, 145, Math.max(145, space.w - 145)),
    anchorY: clamp(y + 20, barTop(space) + 140, Math.max(barTop(space) + 140, floorY(space) - 100)),
    path: [{ x, y, t: now }],
    travel: 0,
    maxDisp: 0,
    shakePts: [{ x, y, t: now }],
    segX: x, segY: y, lastDirX: 0, lastDirY: 0, lastVecX: 0, lastVecY: 0, revTimes: [],
    slingshot: false,
    slingshotLocked: false,
    rawPull: 0,
    pullDirX: NaN,
    pullDirY: NaN,
    crumpledInHand: prevMode === 'ball',
    shakeMorph: false,
    crumpledAt: 0,
    lastShakeMoveAt: 0,
    reticleX: x, reticleY: y,
    kind: 'press_pending',
    aimAng: p.ang,
  };

  if (base.crumpledInHand) {
    base.kind = 'glove_carry';
    base.gloveAt = now;
    p.perch = null;
    p.x = x; p.y = y;
    p.drag = base;
    p.draw(true);
    return;
  }

  // 保持 p.perch 与原位坐标不动，不弹白手套、不弹 aim 层，仅轻给一点按下触感
  p.perch = prevPerch;
  p.drag = base;
  p.impactSquashAt = now;
  p.impactSquashAmp = 0.08;
  p.impactSquashDur = 0.16;
  p.draw(false);
}

// 根据松手坐标与速度识别用户的目标活动区域（支持顶栏 / 底部与侧栏 Dock / 左右屏边 / 前景窗顶 / 屏幕底部 / 开放桌面）
function detectDropZone(p, endX, endY, fSpd) {
  const half = p.size * 0.36;
  const floor = floorY(space);
  const topBandY = Math.max(46, barTop(space) + 20);
  const sideBandW = Math.max(56, p.size * 0.72);

  if (fSpd >= 420) return { zone: 'free', flung: true };
  if (endY <= topBandY) return { zone: 'topbar', x: endX };

  if (space.dock) {
    const d = space.dock;
    if (d.pos === 0 && endX >= d.x - 18 && endX <= d.x + d.w + 18 && endY >= d.y - 76) {
      return { zone: 'dock', side: 0, x: endX };
    }
    if (d.pos !== 0 && endY >= d.y - 18 && endY <= d.y + d.h + 18) {
      if ((d.pos === 1 && endX <= d.x + d.w + 64) || (d.pos === 2 && endX >= d.x - 64)) {
        return { zone: 'dock', side: d.pos === 1 ? -1 : 1, y: endY };
      }
    }
  }

  if ((endX <= sideBandW || endX >= space.w - sideBandW) && endY > topBandY + 16 && endY < floor - 56) {
    return { zone: 'wall', dir: endX < space.w * 0.5 ? -1 : 1, y: endY };
  }

  for (const entry of winField.entries) {
    const w = entry.w;
    const wb = winPerchSpotAt(w, entry.idx, half, endX);
    if (wb && Math.abs(endY - w.y) < 58) {
      return { zone: 'win', win: w, wb, x: endX };
    }
  }

  if (endY >= floor - 76) return { zone: 'bottom', x: endX };
  return { zone: 'free', flung: false };
}

// 白手套松手安置逻辑：支持拖拽叠叠乐、拖拽落点自动改固定区/切回自由桌面、贴靠卡皮巴拉头顶或自然放飞！
function placeGloveDrop(p, endX, endY, fv, dragCtx = null) {
  const fSpd = Math.hypot(fv.vx, fv.vy);
  const carryStack = !!dragCtx?.carryStack && !!p.stackRider;
  if (carryStack && fSpd >= 520) {
    p.scatterStack(fv.vx);
  }

  // 0) 温柔放到同插件另一只停驻伙伴背上/头顶 -> 折纸叠叠乐！
  if (!carryStack && fSpd < 360 && planes.length >= 2) {
    const mate = planes.find(o => o !== p && o.mode !== 'respawn' && o.mode !== 'aim' && !o.stackRider
      && (o.mode === 'perch' || o.mode === 'sail' || o.mode === 'walk' || o.mode === 'stack')
      && Math.hypot(endX - o.x, endY - o.y) < Math.max(52, o.size * 0.68));
    if (mate && p.attachToStack(mate)) return;
  }

  // 1) 温柔放到卡皮巴拉或第三方桌宠头顶 / 鼻尖
  if (!carryStack && fSpd < 280 && on('capy', '1') && (capyPeers.length || otherPeers.length)) {
    const hitCapy = capyPeers.find(c => c.isTop && Math.abs(endX - c.cx) < c.w * 0.52 && Math.abs(endY - c.headY) < c.h * 0.52)
      ?? otherPeers.find(o => o.isTop && Math.abs(endX - o.cx) < o.w * 0.52 && Math.abs(endY - o.headY) < o.h * 0.52);
    if (hitCapy) {
      if (p.form === 'butterfly') { p.landButterflyOnCapy(hitCapy); return; }
      if (p.form === 'plane') { p.landAsHat(hitCapy); return; }
    }
  }

  const hit = detectDropZone(p, endX, endY, fSpd);
  const curRoam = roamMode();
  const resyncCarriedTower = () => {
    if (!p.stackRider) return;
    for (let r = p.stackRider, guard = 0; r && guard++ < 8; r = r.stackRider) {
      r.syncStackPos();
      r.draw(true);
    }
  };

  // 2) 全局处于某个固定区（例如当前固定在顶栏）时，拖到别处松手：落到其他边栏/Dock/底部/窗顶则自动改区，拖到桌面中央或甩飞则切回自由！
  if (curRoam !== 'free') {
    if (hit.zone !== 'free') {
      const changed = hit.zone !== curRoam;
      if (changed) {
        setOpt('roam', hit.zone);
        rememberPinZone(hit.zone);
      }
      p.sendToZone(hit.zone, { ...hit, keepStack: carryStack });
      resyncCarriedTower();
      if (changed) {
        settleFleetToZone(hit.zone, p);
        refreshChrome();
        if (panelOpen) drawPanel();
      }
      spawnBurst('stars', p.x, p.y);
      return;
    }
    // 拖到开放桌面空白处或挥甩放飞 -> 自动解除固定切回自由模式！
    setOpt('roam', 'free');
    p.clearPin();
    settleFleetToZone('free', p);
    savePinnedBarSpots();
    refreshChrome();
    if (panelOpen) drawPanel();
  } else {
    // 3) 全局处于自由模式：支持单宠拖上顶栏固定、拖离顶栏解除、拖到屏边贴壁巡游或拖到 Dock/窗顶/底边落脚
    if (hit.zone === 'topbar') {
      p.sendToZone('topbar', { x: endX, pinSingle: true, keepStack: carryStack });
      resyncCarriedTower();
      spawnBurst('stars', p.x, p.y);
      refreshMenu();
      return;
    }
    if (hit.zone === 'wall') {
      p.clearPin();
      savePinnedBarSpots();
      p.sendToZone('wall', { dir: hit.dir, y: endY, freeWallDur: rand(7.5, 13.0), keepStack: carryStack });
      resyncCarriedTower();
      spawnBurst('stars', p.x, p.y);
      refreshMenu();
      return;
    }
    if (p.pinnedZone || p.pinnedTopBar) {
      p.clearPin();
      savePinnedBarSpots();
      refreshMenu();
    }
    if (hit.zone === 'dock' || hit.zone === 'win' || hit.zone === 'bottom') {
      p.sendToZone(hit.zone, { ...hit, keepStack: carryStack });
      resyncCarriedTower();
      return;
    }
  }

  // 4) 桌面开放空中松手（自由放飞）
  if (p.stackRider) p.scatterStack(fv.vx);
  p.x = clamp(endX, 32, space.w - 32);
  p.y = clamp(endY, barTop(space) + 32, floorY(space) - 32);
  if (p.form === 'dragon') {
    const vx = fSpd > 220 ? clamp(fv.vx, -680, 680) : (Math.cos(p.ang) * 290);
    const vy = fSpd > 220 ? clamp(fv.vy, -520, 520) : (Math.sin(p.ang) * 290);
    p.takeoff(vx, vy);
    p.updateDragonSpine(0.016);
  } else if (p.form === 'rocket') {
    p.rocketEnd = now + 2.4;
    p.takeoff(fSpd > 180 ? fv.vx * 0.6 : rand(-110, 110), -Math.max(540, Math.abs(fv.vy)));
    spawnBurst('stars', p.x, p.y);
  } else if (p.form === 'shuriken') {
    p.ricochetsLeft = 4;
    const sp = Math.max(760, fSpd);
    const a = fSpd > 140 ? Math.atan2(fv.vy, fv.vx) : p.ang;
    p.takeoff(Math.cos(a) * sp, Math.sin(a) * sp);
  } else if (p.form === 'frog' || p.form === 'boat' || p.form === 'crab' || p.form === 'koi' || p.form === 'fox') {
    p.takeoff(fSpd > 180 ? clamp(fv.vx * 0.75, -520, 520) : 0, fSpd > 180 ? clamp(fv.vy * 0.75, -620, 260) : 40);
  } else {
    p.takeoff(fSpd > 180 ? clamp(fv.vx * 0.8, -560, 560) : rand(-180, 180), fSpd > 180 ? clamp(fv.vy * 0.8, -420, 280) : -80);
  }
}

// ---------- 顶栏、控制中心磁贴、对象感知极简右键菜单与面板 ----------
function refreshChrome() {
  const chaos = isChaos();
  desk.bar({ icon: 'E724', text: '', color: chaos ? (isHeavyChaos() ? '#EF4444' : '#FF6B35') : '' });
  refreshControl();
  refreshMenu();
}

function refreshControl() {
  const chaos = isChaos();
  const r = roamMode();
  desk.control({
    text: L('百变折纸 · 破坏', 'Origami Pets'),
    sub: chaos
      ? (isHeavyChaos() ? L(`重火力全开 · 已砸 ${stats.hits} 处`, `Heavy Chaos · ${stats.hits}`) : L(`火力全开 · 已砸 ${stats.hits} 处`, `Chaos ON · ${stats.hits}`))
      : (r !== 'free' ? L(`固定${ZONE_LABEL[r]()} · ${planes.length} 只`, `Pinned ${ZONE_LABEL[r]()} · ${planes.length}`) : L(`15 大折纸 · ${targetFpsLabel()}`, `15-Form · ${targetFpsLabel()}`)),
    icon: 'E724',
    check: chaos,
    act: 'toggle_chaos',
  });
}

function petTrickLabel(p) {
  if (p.form === 'plane') return L('特技：360°回环', 'Trick: 360° Loop');
  if (p.form === 'dragon') return L('特技：金龙吐珠', 'Trick: Dragon Pearl');
  if (p.form === 'butterfly') return L('特技：蝶舞唤伴', 'Trick: Butterfly Dance');
  if (p.form === 'crane') return L('特技：折星祈福', 'Trick: Star Blessing');
  if (p.form === 'swallow') return L('特技：燕尾剪云', 'Trick: Scissor Swoop');
  if (p.form === 'bat') return L('特技：声波脉冲', 'Trick: Sonic Pulse');
  if (p.form === 'frog') return L('特技：360°后空翻', 'Trick: 360° Backflip');
  if (p.form === 'boat') return now < p.boatFishUntil ? L('特技：提竿收鱼', 'Trick: Reel In') : L('特技：抛锚垂钓', 'Trick: Fishing');
  if (p.form === 'crab') return L('特技：横跳泡泡', 'Trick: Bubble Dance');
  if (p.form === 'koi') return L('特技：跃龙门', 'Trick: Dragon Gate');
  if (p.form === 'fox') return L('特技：九尾扑跃', 'Trick: Nine-Tail');
  if (p.form === 'shuriken') return L('特技：影分身双刃', 'Trick: Twin Spin');
  if (p.form === 'phoenix') return L('特技：涅槃治愈', 'Trick: Revival');
  if (p.form === 'ufo') return L('特技：牵引光束', 'Trick: Tractor Beam');
  return L('特技：冲顶礼花', 'Trick: Firework');
}

function nextPropKindFor(pr) {
  const curIdx = PROP_KINDS.indexOf(pr.kind);
  return PROP_KINDS[(curIdx + 1) % PROP_KINDS.length];
}

// 对象感知悬停级联右键菜单（对标卡皮巴拉：互动区 + 取消固定/叫它们去五区二级菜单 + 3×5 形态与纸张画风级联）
function refreshMenu() {
  let items = [];
  const pinned = roamMode();
  const stacked = hasAnyStack();
  const skinSubmenu = () => {
    const comic = isComic(), sk = skinKey();
    const list = [
      ['lined', L('立体 · 作业本', '3D · Lined'), !comic && sk === 'lined'],
      ['kraft', L('立体 · 牛皮纸', '3D · Kraft'), !comic && sk === 'kraft'],
      ['origami', L('立体 · 折纸红', '3D · Origami Red'), !comic && sk === 'origami'],
      ['foil', L('立体 · 银锡箔', '3D · Silver Foil'), !comic && sk === 'foil'],
      ['comic', L('动漫涂鸦画风', 'Anime Sketch'), comic],
    ];
    const nextIdx = (Math.max(0, list.findIndex(x => x[2])) + 1) % list.length;
    return {
      text: L('纸张与画风', 'Paper & style'),
      act: `skin_set:${list[nextIdx][0]}`,
      items: list.map(([k, t, ck]) => ({ text: t, check: ck, act: `skin_set:${k}` })),
    };
  };
  const buildZoneBlock = (focusPet = null) => {
    const curZ = petCurrentZone(focusPet ?? planes[0]);
    const zoneIdx = PIN_TARGET_ZONES.indexOf(pinned !== 'free' ? pinned : curZ);
    const nextZone = PIN_TARGET_ZONES[(Math.max(0, zoneIdx) + 1) % PIN_TARGET_ZONES.length];
    const block = [];
    if (pinned === 'free' && focusPet?.pinnedZone) {
      block.push({
        text: L(`解除此宠固定（${ZONE_LABEL[focusPet.pinnedZone]()}）`, `Unpin pet (${ZONE_LABEL[focusPet.pinnedZone]()})`),
        act: `pet_unpin:${focusPet.slot}`,
      });
    }
    block.push({
      text: pinned === 'free'
        ? L(`固定在当前区域（${ZONE_LABEL[curZ]()}）`, `Pin here (${ZONE_LABEL[curZ]()})`)
        : L(`取消固定（当前：${ZONE_LABEL[pinned]()}）`, `Unpin (${ZONE_LABEL[pinned]()})`),
      act: 'pin_here',
    });
    block.push({
      text: L('叫它们去', 'Send them to'),
      act: `go_zone:${nextZone}`,
      items: PIN_TARGET_ZONES.map(z => ({
        text: ZONE_LABEL[z](),
        check: pinned === z,
        act: `go_zone:${z}`,
      })),
    });
    return block;
  };

  if (menuCtx.kind === 'pet') {
    const p = planes.find(k => k.slot === menuCtx.slot);
    if (p) {
      items.push({ text: L('折一颗许愿星', 'Toss a lucky star'), act: 'toss_star' });
      if (p.mode === 'ball') {
        items.push({ text: L('折纸随机重折', 'Refold random form'), act: `pet_refold:${p.slot}` });
        items.push({ text: L('展开恢复原形态', 'Unfold original'), act: `pet_unball:${p.slot}` });
      } else if (p.mode === 'perch' && (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose')) {
        items.push({ text: L('从头顶展开起飞', 'Take off'), act: `pet_fly:${p.slot}` });
        items.push({ text: L('揉团随机重折', 'Crumple & refold'), act: `pet_refold:${p.slot}` });
      } else {
        items.push({ text: petTrickLabel(p), act: `pet_trick:${p.slot}` });
        items.push({ text: L('揉团随机重折', 'Crumple & refold'), act: `pet_refold:${p.slot}` });
      }
      if (planes.length >= 2) {
        items.push({ text: stacked ? L('散花解开叠叠乐', 'Scatter origami stack') : L('折纸叠叠乐', 'Origami stack'), act: stacked ? 'unstack_all' : 'stack_all' });
      }
      items.push({ text: L('折纸编队巡游', 'Origami parade'), act: 'parade' });
      items.push({ text: L('吹一阵穿堂风', 'Blow cross-wind'), act: 'gust' });
      if (on('capy', '1') && capyPeers.length > 0) {
        items.push({ text: L('给卡皮巴拉空投橘子', 'Airdrop orange to Capy'), act: 'airdrop' });
      }
      items.push({ sep: true });
      items.push(...buildZoneBlock(p));
      items.push(skinSubmenu());
      items.push({ sep: true });
      // 三大折纸派系悬停级联二级菜单（15 模型全部直选且当前项带勾选；保留 act 作为旧宿主点击回退）
      for (const g of FORM_GROUPS) {
        const inGroup = g.forms.includes(p.form);
        const nextForm = inGroup ? g.forms[(g.forms.indexOf(p.form) + 1) % g.forms.length] : g.forms[0];
        items.push({
          text: L(`${g.label()}形态`, `${g.label()} forms`),
          check: inGroup,
          act: `pet_morph:${p.slot}:${nextForm}:${g.key}`,
          items: g.forms.map(f => ({
            text: FORM_LABEL[f](),
            check: p.form === f,
            act: `pet_morph:${p.slot}:${f}:${g.key}`,
          })),
        });
      }
    }
  } else if (menuCtx.kind === 'prop') {
    const pr = props.find(k => k.slot === menuCtx.slot);
    if (pr) {
      const sameN = countProps(pr.kind);
      if (pr.kind === 'fan') {
        items.push({ text: L('顺时针转风向', 'Rotate breeze CW'), act: `prop_action:${pr.slot}` });
      } else if (pr.kind === 'trampoline') {
        items.push({ text: pr.power > 1.1 ? L('切回标准弹力', 'Standard bounce') : L('切为超级弹力', 'Super bounce'), act: `prop_action:${pr.slot}` });
      } else if (pr.kind === 'portal') {
        items.push({ text: sameN >= 2 ? L('唤宠穿梭虫洞', 'Summon to wormhole') : L('唤宠钻入漩涡', 'Summon to vortex'), act: `prop_action:${pr.slot}` });
      } else {
        items.push({ text: L(`清零计分 (${pr.combo})`, `Reset score (${pr.combo})`), act: `prop_action:${pr.slot}` });
      }
      items.push({ text: L('再放一个同款', 'Duplicate widget'), act: `prop_dup:${pr.slot}` });
      items.push({ sep: true });
      items.push({
        text: L('切换配色样式', 'Color theme'),
        act: `prop_style_set:${pr.slot}:${((pr.styleIdx || 0) + 1) % PROP_THEMES.length}`,
        items: PROP_THEMES.map((th, ti) => ({
          text: th.name(),
          check: (pr.styleIdx || 0) === ti,
          act: `prop_style_set:${pr.slot}:${ti}`,
        })),
      });
      items.push({
        text: L('换成其他部件', 'Switch widget'),
        act: `prop_kind_set:${pr.slot}:${nextPropKindFor(pr)}`,
        items: PROP_KINDS.map(k => ({
          text: PROP_LABEL[k](),
          check: pr.kind === k,
          act: `prop_kind_set:${pr.slot}:${k}`,
        })),
      });
      items.push({ sep: true });
      items.push({ text: L('收起此部件', 'Hide this widget'), act: `prop_hide:${pr.slot}` });
      if (sameN >= 2) {
        items.push({ text: L(`收起全部同款 (${sameN})`, `Hide all same (${sameN})`), act: `prop_hide_kind:${pr.kind}` });
      }
    }
  } else if (menuCtx.kind === 'corner' && cornerNote) {
    items = [
      { text: L('揭开折纸书签角（唤宠飞来）', 'Peel bookmark corner'), act: 'corner_peel' },
      { text: L('收起书签卷角', 'Dismiss corner'), act: 'corner_hide' },
      { text: L('关闭窗口角落贴纸', 'Disable corner stickers'), act: 'corner_off' },
    ];
  }

  if (!items.length) {
    const chaos = isChaos();
    const sc = totalScars();
    const curForm = formPref();
    items = [
      { text: L('折一颗许愿星', 'Toss a lucky star'), act: 'toss_star' },
      ...(on('capy', '1') && capyPeers.length > 0 ? [{ text: L('给卡皮巴拉空投橘子', 'Airdrop orange to Capy'), act: 'airdrop' }] : []),
      { text: L('百变特技表演', 'Stunt show'), act: 'airshow' },
      ...(planes.length >= 2 ? [{ text: stacked ? L('散花解开叠叠乐', 'Scatter origami stack') : L('折纸叠叠乐', 'Origami stack'), act: stacked ? 'unstack_all' : 'stack_all' }] : []),
      { text: L('折纸编队巡游', 'Origami parade'), act: 'parade' },
      { text: L('全员摇团随机重折', 'Crumple & reroll all'), act: 'ball_all' },
      { text: L('吹一阵穿堂风', 'Blow cross-wind'), act: 'gust' },
      { sep: true },
      ...buildZoneBlock(planes[0]),
      {
        text: L('切换折纸派系', 'Origami faction'),
        act: 'cat_next',
        items: [
          { text: L('全系混编 (15)', 'All Mix (15)'), check: curForm === 'party', act: 'cat_set:party' },
          { text: L('天空系 (5)', 'Sky (5)'), check: curForm === 'sky_mix' || SKY_FORMS.includes(curForm), act: 'cat_set:sky' },
          { text: L('水陆系 (5)', 'Shore (5)'), check: curForm === 'land_mix' || LAND_FORMS.includes(curForm), act: 'cat_set:land' },
          { text: L('奇幻系 (5)', 'Fantasy (5)'), check: curForm === 'stunt_mix' || STUNT_FORMS.includes(curForm), act: 'cat_set:stunt' },
        ],
      },
      skinSubmenu(),
      { sep: true },
      { text: chaos ? L('关闭破坏模式（创可贴修复）', 'Turn off Chaos (Patch all)') : L('开启破坏模式', 'Enable Destruction Mode'), icon: 'E724', act: 'toggle_chaos' },
      ...(sc > 0 ? [{ text: L(`创可贴修复裂纹 (${sc})`, `Patch cracks (${sc})`), act: 'wipe' }] : []),
      ...(props.length ? [{ text: L(`收起全部部件 (${props.length})`, `Hide all widgets (${props.length})`), act: 'props_clear' }] : []),
    ];
  }

  const sig = JSON.stringify(items);
  if (sig === lastMenuSig) return;
  lastMenuSig = sig;
  desk.menu(items);
}

// 单屏快捷面板（对标卡皮巴拉五区快速调度 + 固定开关 + 许愿星/叠叠乐/巡游互动 + 3×5 派系速选 + 6 件多开工坊）
function drawPanel() {
  const chaos = isChaos(), heavy = isHeavyChaos(), fxOn = isFxOn();
  const roam = roamMode(), eco = ecoMode();
  const ammoMap = [['mix', L('混合', 'Mix')], ['glass', L('碎玻璃', 'Glass')], ['rip', L('次元洞', 'Rip')], ['scorch', L('焦黑坑', 'Burn')], ['ink', L('彩墨', 'Ink')]];
  const curForm = formPref();
  // 自动同步当前浏览的派系页签
  if (curForm === 'sky_mix' || SKY_FORMS.includes(curForm)) panelCatTab = 'sky';
  else if (curForm === 'land_mix' || LAND_FORMS.includes(curForm)) panelCatTab = 'land';
  else if (curForm === 'stunt_mix' || STUNT_FORMS.includes(curForm)) panelCatTab = 'stunt';

  const catList = [
    ['party', L('全系混编', 'All Mix')],
    ['sky', L('天空系(5)', 'Sky (5)')],
    ['land', L('水陆系(5)', 'Shore (5)')],
    ['stunt', L('奇幻系(5)', 'Stunt (5)')],
  ];
  const catVal = curForm === 'party' ? catList[0][1] : (catList.find(([k]) => k === panelCatTab)?.[1] ?? catList[1][1]);
  const activeGroup = FORM_GROUPS.find(g => g.key === panelCatTab) ?? FORM_GROUPS[0];
  const subFormPairs = [
    [activeGroup.mixKey, L('本系混编', 'Mix')],
    ...activeGroup.forms.map(f => [f, FORM_SHORT[f]()]),
  ];
  const subFormVal = subFormPairs.find(([k]) => k === curForm)?.[1] ?? subFormPairs[0][1];

  const curCount = planeCount();
  const styleOpts = [L('立体折纸', '3D Origami'), L('动漫涂鸦', 'Anime Sketch')];
  const ecoPairs = [
    ['vivid', L('捕食与警觉', 'Hunt & Evade')],
    ['peace', L('友爱共生', 'Peaceful')],
    ['off', L('独立巡航', 'Solo')],
  ];
  const ecoVal = ecoPairs.find(([k]) => k === eco)?.[1] ?? ecoPairs[0][1];
  const livPairs = [
    ['1.75', L('停不下来', 'Restless')],
    ['1', L('刚刚好', 'Just right')],
    ['0.55', L('安静省心', 'Calm')],
  ];
  const livVal = livPairs.find(([k]) => Math.abs(Number(k) - livelyMul()) < 0.15)?.[1] ?? livPairs[1][1];

  const capyCount = capyPeers.length;
  const peerTotal = capyCount + otherPeers.length;
  const linkCapy = on('capy', '1');
  const bfAlert = now < ecoState.butterflyAlertUntil;
  const fgAlert = now < ecoState.frogAlertUntil;
  const stacked = hasAnyStack();

  const headerRight = roam !== 'free'
    ? L(`固定${ZONE_LABEL[roam]()} · ${planes.length}只`, `${ZONE_LABEL[roam]()} · ${planes.length}`)
    : (chaos
      ? L(`${heavy ? '重火' : '破坏'} · ${totalScars()} 痕`, `${heavy ? 'Heavy' : 'Chaos'} · ${totalScars()}`)
      : (bfAlert ? L('蝴蝶警觉中!', 'Bfly Alert!') : `${curForm === 'party' ? L('15形态混编', '15-Form Mix') : (FORM_SHORT[curForm]?.() ?? activeGroup.label())} · ${targetFpsLabel()}`));

  const ecoRight = bfAlert
    ? L('蝴蝶警觉躲龙中!', 'Bfly Evading!')
    : (fgAlert ? L('跳蛙警觉防狐中!', 'Frog Alert!') : (peerTotal ? L(`已连 ${peerTotal} 只`, `${peerTotal} peers`) : dayPhaseLabel()));

  const propBtn = (kind, zh, en) => {
    const n = countProps(kind);
    return {
      tag: 'button',
      text: n > 0 ? L(`${zh} ×${n}`, `${en} ×${n}`) : L(`+${zh}`, `+${en}`),
      act: `prop:${kind}`,
      check: n > 0,
    };
  };

  const ui = [
    // 区块 1：创意互动与 15 形态速选
    { tag: 'title', text: L('百变折纸', 'Origami Pets'), right: headerRight },
    { tag: 'button', text: L('许愿星', 'Star'), act: 'toss_star', check: true },
    ...(planes.length >= 2 ? [{ tag: 'button', text: stacked ? L('散花拆塔', 'Unstack') : L('叠叠乐', 'Stack'), act: stacked ? 'unstack_all' : 'stack_all' }] : []),
    { tag: 'button', text: L('大巡游', 'Parade'), act: 'parade' },
    { tag: 'button', text: L('百变特技', 'Stunt'), act: 'airshow' },
    { tag: 'button', text: L('穿堂风', 'Wind'), act: 'gust' },
    { tag: 'button', text: L('摇团换模', 'Reroll'), act: 'ball_all' },

    // 区块 2：对标卡皮巴拉的「叫它们去」五区调度与固定开关
    { tag: 'title', text: L('叫它们去', 'Send them to'), right: L(`★ 已集 ${stats.starsCaught || 0} 星`, `★ ${stats.starsCaught || 0}`) },
    ...PIN_TARGET_ZONES.map(z => ({ tag: 'cell', text: ZONE_LABEL[z](), act: `go_zone:${z}`, check: roam === z })),
    {
      tag: 'switch',
      text: L('固定活动区域', 'Pin to zone'),
      sub: roam === 'free'
        ? L('自由漫游，开启后留在所选区域', 'Free roam; turn on to stay in one zone')
        : L(`已固定：${ZONE_LABEL[roam]()}（点上方或拖动折纸可切换）`, `Pinned: ${ZONE_LABEL[roam]()} (tap above or drag)`),
      check: roam !== 'free',
      act: 'pin_toggle',
    },

    // 区块 3：派系形态、数量与手感快捷设置
    { tag: 'title', text: L('形态与偏好', 'Forms & Preferences') },
    { tag: 'select', options: catList.map(x => x[1]), value: catVal, act: 'cat' },
    ...(curForm !== 'party' ? [{ tag: 'select', options: subFormPairs.map(x => x[1]), value: subFormVal, act: 'form', indent: true }] : []),
    { tag: 'slider', text: L('放飞数量', 'Fleet size'), min: 1, max: 12, step: 1, value: String(curCount), right: L(`${curCount} 只`, `${curCount}`), act: 'count_slide' },
    { tag: 'select', text: L('爱动的程度', 'Energy'), options: livPairs.map(x => x[1]), value: livVal, act: 'lively' },
    { tag: 'select', options: styleOpts, value: isComic() ? styleOpts[1] : styleOpts[0], act: 'style' },
    { tag: 'switch', text: L('鼠标停留自动让开', 'Dodge idle cursor'), check: isDodgeOn(), act: 'toggle_dodge' },
    { tag: 'switch', text: L('视觉特效', 'Visual effects'), check: fxOn, act: 'toggle_fx' },

    // 区块 4：桌面折纸小部件多开工坊（支持同款叠加，最多 6 件；超 13 层自动合批为复合图层防爆 16 层）
    { tag: 'title', text: L('桌面小部件', 'Origami Widgets'), right: props.length ? L(`${props.length}/${MAX_PROPS} · 点即叠加`, `${props.length}/${MAX_PROPS} · +Add`) : L(`可多开至 ${MAX_PROPS} 件`, `Up to ${MAX_PROPS}`) },
    propBtn('fan', '风车', 'Fan'),
    propBtn('trampoline', '跳板', 'Jump'),
    propBtn('ring', '花环', 'Hoop'),
    { tag: 'line' },
    propBtn('portal', '漩涡', 'Warp'),
    propBtn('balloon', '气球', 'Pop'),
    { tag: 'button', text: L('机关赛道', 'Course'), act: 'prop_course' },
    ...(props.length ? [{ tag: 'button', text: L('撤回', 'Undo'), act: 'prop_undo' }, { tag: 'button', text: L('清空', 'Clear'), act: 'props_clear' }] : []),

    // 区块 5：生态学习互动、破坏模式（子项带缩进导引条）与跨插件桌宠联动
    { tag: 'title', text: L('生态、破坏与联动', 'Eco, Chaos & Link'), right: ecoRight },
    { tag: 'select', options: ecoPairs.map(x => x[1]), value: ecoVal, act: 'eco' },
    { tag: 'switch', text: L('破坏模式（3 秒自动愈合）', 'Chaos mode (3s heal)'), check: chaos, act: 'toggle_chaos', color: chaos ? '#FF6B35' : '' },
  ];
  if (chaos) {
    ui.push({ tag: 'switch', text: L('重火力巨痕（大裂纹+胶带）', 'Heavy decals (mega cracks)'), check: heavy, act: 'toggle_heavy', color: heavy ? '#EF4444' : '', indent: true });
    ui.push({ tag: 'switch', text: L('窗口角落贴纸（折角书签）', 'Window corner sticker'), check: isCornerNoteOn(), act: 'toggle_corner_note', indent: true });
    ui.push({ tag: 'select', options: ammoMap.map(x => x[1]), value: ammoMap.find(([k]) => k === ammoMode())?.[1] ?? ammoMap[0][1], act: 'ammo', indent: true });
    ui.push({ tag: 'button', text: L('地毯轰炸', 'Carpet Bomb'), act: 'carpet', indent: true });
    ui.push({ tag: 'button', text: L('创可贴修复', 'Patch Up'), act: 'wipe', indent: true });
  }
  if (linkCapy) {
    if (chaos) ui.push({ tag: 'line' });
    ui.push({ tag: 'button', text: L('空投橘子', 'Drop Orange'), act: 'airdrop' });
    ui.push({ tag: 'button', text: peerTotal ? L(`戴折纸帽(${peerTotal})`, `Hat (${peerTotal})`) : L('找卡皮巴拉', 'Find Capy'), act: 'wear_hat' });
  }
  ui.push({ tag: 'line' });
  ui.push({
    tag: 'row',
    text: L(`里程 ${Math.round(stats.distM)}m · ${chaos ? '破坏 ' + stats.hits : (ecoState.dragonHunts ? '生态捕猎 ' + ecoState.dragonHunts : '打靶 x' + stats.bestCombo)}`, `Dist ${Math.round(stats.distM)}m · ${chaos ? 'Hits ' + stats.hits : 'Combo x' + stats.bestCombo}`),
    right: L('更多设置', 'Settings'),
    icon: 'E713',
    act: 'settings',
  });
  desk.panel(ui);
}

// ---------- 事件监听 ----------
desk.on('act', ({ act, text }) => {
  now = time();

  if (act.startsWith('pet_morph:')) {
    const [, slot, form, gKey] = act.split(':');
    const p = planes.find(k => k.slot === slot);
    if (p) {
      if (gKey && p.groupCursor) {
        const g = FORM_GROUPS.find(x => x.key === gKey);
        if (g) {
          const gi = g.forms.indexOf(form);
          if (gi >= 0) p.groupCursor[gKey] = (gi + 1) % g.forms.length;
        }
      }
      p.morphTo(form, { manual: true });
      refreshMenu();
      wake();
    }
    return;
  }
  if (act.startsWith('pet_trick:')) {
    const p = planes.find(k => k.slot === act.slice(10));
    if (p) {
      p.triggerDoubleClickTrick(p.x, p.y);
      refreshMenu();
      wake();
    }
    return;
  }
  if (act.startsWith('pet_refold:')) {
    const p = planes.find(k => k.slot === act.slice(11));
    if (p) { p.refoldFromShakeBall({ inHand: false }); wake(); }
    return;
  }
  if (act.startsWith('pet_pin:')) {
    const p = planes.find(k => k.slot === act.slice(8));
    if (p) { p.pinToTopBar(); refreshChrome(); if (panelOpen) drawPanel(); wake(); }
    return;
  }
  if (act.startsWith('pet_unpin:')) {
    const p = planes.find(k => k.slot === act.slice(10));
    if (p) { p.unpinTopBar(); refreshChrome(); if (panelOpen) drawPanel(); wake(); }
    return;
  }
  if (act.startsWith('pet_ball:')) {
    const p = planes.find(k => k.slot === act.slice(9));
    if (p) { p.crumpleToBall(rand(-420, 420), -rand(280, 420), '', { forceMorph: true }); wake(); }
    return;
  }
  if (act.startsWith('pet_unball:')) {
    const p = planes.find(k => k.slot === act.slice(11));
    if (p) { p.unfoldFromBall({ restoreOriginal: true }); wake(); }
    return;
  }
  if (act.startsWith('pet_fly:')) {
    const p = planes.find(k => k.slot === act.slice(8));
    if (p) { p.takeoff(rand(-260, 260), -300, L('折纸展开起飞！', 'Unfolded & airborne!')); wake(); }
    return;
  }

  if (act.startsWith('prop_action:')) {
    const pr = props.find(k => k.slot === act.slice(12));
    if (!pr) return;
    if (pr.kind === 'fan') {
      stepFanDir(pr, 1);
    } else if (pr.kind === 'trampoline') {
      pr.power = pr.power > 1.1 ? 1.0 : 1.48;
      pr.lastKey = ''; drawProp(pr, true);
      showTip(pr.x, pr.y - 48, pr.power > 1.1 ? L('跳板切换为：超级冲天弹力！', 'Trampoline: SUPER bounce!') : L('跳板切换为：标准柔和弹力', 'Trampoline: Standard bounce'), 1.6);
      refreshMenu();
    } else if (pr.kind === 'portal') {
      const p = planes.find(k => k.mode !== 'respawn') ?? planes[0];
      if (p) {
        if (p.mode === 'respawn') p.finishRespawn();
        p.takeoff((pr.x - p.x) * 2.2, (pr.y - p.y) * 2.2, L('冲向折纸漩涡！', 'Diving into Vortex!'));
        wake();
      }
    } else {
      pr.combo = 0; drawProp(pr, true);
      showTip(pr.x, pr.y - 44, L('靶标计分已清零', 'Target score cleared'), 1.5);
      refreshMenu();
    }
    return;
  }
  if (act.startsWith('prop_style_set:')) {
    const [, slot, idxStr] = act.split(':');
    const pr = props.find(k => k.slot === slot);
    if (pr) setPropStyle(pr, parseInt(idxStr, 10));
    return;
  }
  if (act.startsWith('prop_kind_set:')) {
    const [, slot, nextKind] = act.split(':');
    const pr = props.find(k => k.slot === slot);
    if (pr) setPropKind(pr, nextKind);
    return;
  }
  if (act.startsWith('prop_style:')) {
    const pr = props.find(k => k.slot === act.slice(11));
    if (pr) cyclePropStyle(pr);
    return;
  }
  if (act.startsWith('prop_cycle:')) {
    const pr = props.find(k => k.slot === act.slice(11));
    if (pr) cyclePropKind(pr);
    return;
  }
  if (act.startsWith('prop_dup:')) {
    const pr = props.find(k => k.slot === act.slice(9));
    if (pr) duplicateProp(pr);
    return;
  }
  if (act.startsWith('prop_hide_kind:')) {
    removePropsOfKind(act.slice(15));
    return;
  }
  if (act === 'prop_undo') {
    removeLastProp();
    return;
  }
  if (act.startsWith('prop_hide:')) {
    const pr = props.find(k => k.slot === act.slice(10));
    if (pr) removeProp(pr);
    return;
  }
  if (act === 'prop_course') {
    deployPropCourse();
    return;
  }
  if (act === 'corner_peel') {
    peelCornerNote(null);
    return;
  }
  if (act === 'corner_hide') {
    clearCornerNote();
    nextCornerAt = now + rand(40, 65);
    return;
  }
  if (act === 'corner_off') {
    setOpt('corner_note', '0');
    clearCornerNote();
    if (panelOpen) drawPanel();
    wake();
    return;
  }
  if (act === 'props_clear') {
    props.length = 0;
    activePropDrag = null;
    clearAllPropLayers();
    propCompositeActive = false;
    menuCtx = { kind: 'bar', slot: '' };
    refreshMenu(); drawPanel(); return;
  }
  if (act === 'toss_star') {
    tossLuckyStar();
    return;
  }
  if (act === 'stack_all') {
    stackAllPets();
    return;
  }
  if (act === 'unstack_all') {
    unstackAllPets();
    return;
  }
  if (act === 'parade') {
    startOrigamiParade();
    return;
  }
  if (act === 'pin_here' || act === 'pin_toggle') {
    const cur = roamMode();
    if (act === 'pin_toggle' ? text !== '1' : cur !== 'free') {
      setOpt('roam', 'free');
      settleFleetToZone('free');
    } else {
      const focusPet = (menuCtx.kind === 'pet' ? planes.find(k => k.slot === menuCtx.slot) : null) ?? planes[0];
      const dst = act === 'pin_toggle'
        ? (PIN_TARGET_ZONES.includes(lastPinZone) ? lastPinZone : petCurrentZone(focusPet))
        : petCurrentZone(focusPet);
      setOpt('roam', dst);
      rememberPinZone(dst);
      if (dst !== 'free') clearCornerNote();
      settleFleetToZone(dst);
    }
    refreshChrome(); drawPanel(); wake(); return;
  }
  if (act.startsWith('go_zone:')) {
    const dst = act.slice(8);
    if (PIN_TARGET_ZONES.includes(dst)) {
      rememberPinZone(dst);
      if (roamMode() !== 'free') {
        setOpt('roam', dst);
        clearCornerNote();
      }
      settleFleetToZone(dst);
      refreshChrome(); drawPanel(); wake();
    }
    return;
  }
  if (act.startsWith('skin_set:')) {
    const sk = act.slice(9);
    if (sk === 'comic') {
      setOpt('style', 'comic');
    } else if (SKINS.includes(sk)) {
      setOpt('style', '3d');
      setOpt('skin', sk);
    }
    for (const p of planes) { p.lastKey = ''; p.draw(true); }
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
    for (const cl of scarClusters) redrawScarCluster(cl);
    refreshMenu(); drawPanel(); wake(); return;
  }
  if (act.startsWith('cat_set:') || act === 'cat_next') {
    const order = ['party', 'sky', 'land', 'stunt'];
    const curF = formPref();
    const curKey = curF === 'party' ? 'party' : (curF === 'sky_mix' || SKY_FORMS.includes(curF) ? 'sky' : (curF === 'land_mix' || LAND_FORMS.includes(curF) ? 'land' : 'stunt'));
    const chosen = act === 'cat_next' ? order[(order.indexOf(curKey) + 1) % order.length] : act.slice(8);
    if (chosen === 'party') setFormPref('party');
    else if (order.includes(chosen)) { panelCatTab = chosen; setFormPref(`${chosen}_mix`); }
    for (const p of planes) {
      if (p.mode === 'respawn') p.finishRespawn();
      p.manualHoldUntil = 0;
      p.nextAutoMorphAt = now + 24 + p.idx * 11 + rand(0, 8);
      p.morphTo(p.pickForm(), { silent: p.idx > 0 });
    }
    refreshMenu(); drawPanel(); wake(); return;
  }
  if (act === 'lively') {
    const map = { [L('停不下来', 'Restless')]: '1.75', [L('刚刚好', 'Just right')]: '1', [L('安静省心', 'Calm')]: '0.55' };
    if (map[text]) { setOpt('lively', map[text]); drawPanel(); wake(); }
    return;
  }
  if (act === 'toggle_dodge') {
    setOpt('dodge', isDodgeOn() ? '0' : '1');
    drawPanel(); wake(); return;
  }
  if (act === 'roam_topbar' || act === 'roam_free' || act === 'roam') {
    const map = {
      [L('自由', 'Free')]: 'free',
      [L('全屏自由', 'Full')]: 'free',
      [L('Dock', 'Dock')]: 'dock',
      [L('顶栏', 'Top bar')]: 'topbar',
      [L('固定顶栏', 'Top bar')]: 'topbar',
      [L('固定顶栏(免打扰)', 'Topbar Quiet')]: 'topbar',
      [L('底部', 'Bottom')]: 'bottom',
      [L('仅底边', 'Bottom')]: 'bottom',
      [L('窗顶', 'Window')]: 'win',
      [L('屏边', 'Edge')]: 'wall',
    };
    const nextRoam = act === 'roam_topbar' ? 'topbar' : (act === 'roam_free' ? 'free' : (map[text] || 'free'));
    setOpt('roam', nextRoam);
    if (nextRoam !== 'free') { rememberPinZone(nextRoam); clearCornerNote(); }
    settleFleetToZone(nextRoam);
    refreshChrome(); drawPanel(); wake(); return;
  }
  if (act === 'eco') {
    const map = {
      [L('捕食与警觉', 'Hunt & Evade')]: 'vivid',
      [L('丰富生态(捕食/警觉)', 'Vivid Eco')]: 'vivid',
      [L('友爱共生', 'Peaceful')]: 'peace',
      [L('独立巡航', 'Solo')]: 'off',
    };
    if (map[text]) {
      setOpt('eco', map[text]);
      if (map[text] !== 'vivid') {
        ecoState.butterflyAlertUntil = 0;
        ecoState.frogAlertUntil = 0;
        for (const p of planes) { p.huntTargetSlot = ''; p.huntUntil = 0; }
      }
      drawPanel(); wake();
    }
    return;
  }
  if (act === 'cat') {
    const catMap = {
      [L('全系混编', 'All Mix')]: 'party',
      [L('天空系(5)', 'Sky (5)')]: 'sky',
      [L('水陆系(5)', 'Shore (5)')]: 'land',
      [L('奇幻系(5)', 'Stunt (5)')]: 'stunt',
      '天空系': 'sky', '水陆系': 'land', '奇幻系': 'stunt',
      'party': 'party', 'sky': 'sky', 'land': 'land', 'stunt': 'stunt',
    };
    const chosen = catMap[text];
    if (chosen === 'party') {
      setFormPref('party');
      for (const p of planes) {
        if (p.mode === 'respawn') p.finishRespawn();
        p.manualHoldUntil = 0;
        p.nextAutoMorphAt = now + 24 + p.idx * 11 + rand(0, 8);
        p.morphTo(p.pickForm(), { silent: p.idx > 0 });
      }
    } else if (chosen) {
      panelCatTab = chosen;
      setFormPref(`${chosen}_mix`);
      for (const p of planes) {
        if (p.mode === 'respawn') p.finishRespawn();
        p.manualHoldUntil = 0;
        p.nextAutoMorphAt = now + 24 + p.idx * 11 + rand(0, 8);
        p.morphTo(p.pickForm(), { silent: p.idx > 0 });
      }
    }
    refreshMenu(); drawPanel(); wake(); return;
  }
  if (act === 'count_slide' || act === 'count') {
    const m = String(text ?? '').match(/-?\d+(?:\.\d+)?/);
    const raw = m ? Math.round(Number(m[0])) : planeCount();
    const n = Math.round(clamp(Number.isFinite(raw) ? raw : 2, 1, MAX_PLANES));
    const prevLen = planes.length;
    setOpt('count', n);
    syncFleet(false);
    for (let i = prevLen; i < planes.length; i++) {
      spawnBurst('stars', planes[i].x, planes[i].y);
    }
    for (const p of planes) { p.lastKey = ''; p.draw(true); }
    refreshChrome(); drawPanel(); wake(); return;
  }

  if (act === 'toggle_fx') {
    const next = !isFxOn();
    setOpt('fx', next ? '1' : '0');
    if (!next) {
      clearAllFx();
      for (const p of planes) { p.trail.length = 0; p.lastKey = ''; p.draw(true); }
      for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
    }
    drawPanel(); wake(); return;
  }
  if (act === 'toggle_chaos' || act === 'control') {
    const next = !isChaos();
    setOpt('chaos', next ? '1' : '0');
    if (!next) {
      stopChaosActivities(true);
    } else {
      syncCornerWithSpace();
      if (planes[0]) showTip(planes[0].x, planes[0].y - 26, L('破坏模式开启！瞄准红框指哪炸哪！', 'Chaos ON! Aim crosshair & smash!'), 2.2);
    }
    refreshChrome(); drawPanel(); wake(); return;
  }
  if (act === 'toggle_heavy') {
    const next = !isHeavyChaos();
    setOpt('chaos_tier', next ? 'heavy' : 'normal');
    refreshChrome(); drawPanel(); wake(); return;
  }
  if (act === 'toggle_corner_note') {
    const next = !isCornerNoteOn();
    setOpt('corner_note', next ? '1' : '0');
    if (!next) clearCornerNote();
    else syncCornerWithSpace();
    drawPanel(); wake(); return;
  }
  if (act === 'ammo') {
    const map = { [L('混合', 'Mix')]: 'mix', [L('碎玻璃', 'Glass')]: 'glass', [L('次元洞', 'Rip')]: 'rip', [L('焦黑坑', 'Burn')]: 'scorch', [L('彩墨', 'Ink')]: 'ink' };
    if (map[text]) { setOpt('ammo', map[text]); drawPanel(); }
    return;
  }
  if (act === 'style') {
    const next = text === L('动漫涂鸦', 'Anime Sketch') ? 'comic' : '3d';
    setOpt('style', next);
    for (const p of planes) { p.lastKey = ''; p.draw(true); }
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
    for (const cl of scarClusters) redrawScarCluster(cl);
    drawPanel(); wake(); return;
  }
  if (act === 'form') {
    const activeGroup = FORM_GROUPS.find(g => g.key === panelCatTab) ?? FORM_GROUPS[0];
    const map = {
      [L('全系混编', 'All Mix')]: 'party',
      [L('本系混编', 'Mix')]: activeGroup.mixKey,
      'Faction Mix': activeGroup.mixKey,
      [L('天空系混编', 'Sky Mix')]: 'sky_mix',
      [L('水陆系混编', 'Shore Mix')]: 'land_mix',
      [L('奇幻系混编', 'Stunt Mix')]: 'stunt_mix',
    };
    for (const f of FORMS) {
      map[FORM_SHORT[f]()] = f;
      map[FORM_LABEL[f]()] = f;
      map[f] = f;
    }
    const chosen = map[text];
    if (chosen) {
      setFormPref(chosen);
      for (const p of planes) {
        if (p.mode === 'respawn') p.finishRespawn();
        if (isMixPref(chosen)) {
          p.manualHoldUntil = 0;
          p.nextAutoMorphAt = now + 24 + p.idx * 11 + rand(0, 8);
        }
        p.morphTo(p.pickForm(), { silent: p.idx > 0 });
      }
      refreshMenu(); drawPanel(); wake();
    }
    return;
  }
  if (act === 'wipe') { clearAllScars(true); return; }
  if (act === 'gust') { blowCrossWind(); return; }
  if (act === 'airshow') { startAirshow(); return; }
  if (act === 'carpet') { startCarpetBombing(); return; }
  if (act.startsWith('prop:')) { addProp(act.slice(5)); return; }
  if (act === 'airdrop') { commandAirdropOrange(); return; }
  if (act === 'wear_hat') { commandWearHat(); return; }
  if (act === 'ball_all') {
    for (const p of planes) {
      if (p.mode === 'respawn') p.finishRespawn();
      if (effectiveZone(p) !== 'free') {
        p.refoldFromShakeBall({ inHand: false });
      } else {
        p.crumpleToBall(rand(-440, 440), -rand(280, 440), '', { forceMorph: true });
      }
    }
    wake(); return;
  }
  if (act === 'settings') { desk.open(':settings:paper-plane'); return; }
});

desk.on('set', (changed = {}) => {
  let formChanged = false, skinOrStyleChanged = false, roamChanged = false;
  for (const [k, v] of Object.entries(changed)) {
    const p = pendingSets.get(k);
    if (p) {
      if (time() - (p.at || 0) >= 1.2) {
        pendingSets.delete(k);
      } else if (p.sent.has(String(v))) {
        p.sent.delete(String(v));
        if (!p.sent.size) pendingSets.delete(k);
      } else if (String(v) === p.before) {
        desk.settings[k] = lastSettings[k];
        continue;
      } else {
        pendingSets.delete(k);
      }
    }
    if ((k === 'form' || k === 'form_sky' || k === 'form_land' || k === 'form_stunt') && String(v) !== String(lastSettings[k])) {
      formChanged = true;
      extraFormPref = '';
      desk.storage.set('extraForm', '');
    }
    if (k === 'roam' && String(v) !== String(lastSettings.roam)) roamChanged = true;
    if ((k === 'skin' || k === 'style') && String(v) !== String(lastSettings[k])) skinOrStyleChanged = true;
    delete quick[k];
  }
  lastSettings = { ...desk.settings };
  if (!isFxOn()) {
    clearAllFx();
    for (const p of planes) { p.trail.length = 0; p.lastKey = ''; p.draw(true); }
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
  }
  if (!isChaos()) stopChaosActivities(false);
  if (!canShowCornerNote()) clearCornerNote();
  else syncCornerWithSpace();
  if (roamChanged) {
    const curR = roamMode();
    if (curR !== 'free') {
      rememberPinZone(curR);
      clearCornerNote();
    }
    settleFleetToZone(curR);
  }
  syncFleet(formChanged);
  if (skinOrStyleChanged) {
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
    for (const cl of scarClusters) redrawScarCluster(cl);
    if (cornerNote) drawCornerNote(cornerNote);
  }
  refreshChrome();
  if (panelOpen) drawPanel();
  wake();
});

desk.on('theme', () => {
  for (const p of planes) {
    if (p.mode !== 'respawn') { p.lastKey = ''; p.draw(true); }
  }
  if (panelOpen) drawPanel();
});
desk.on('show', () => { panelOpen = true; cancelAllAimHolds(false); pollCapyPeers(); drawPanel(); });
desk.on('hide', () => { panelOpen = false; flushStats(true); });

desk.on('space', s => {
  if (!s || !Number.isFinite(s.w) || !Number.isFinite(s.h) || s.w <= 0 || s.h <= 0) return;
  const first = !space;
  const wasIdle = !!space?.idle;
  const geomChanged = first || space.w !== s.w || space.h !== s.h || space.scale !== s.scale;
  const oldDock = prevDock;
  const oldWinMap = prevWinRects;
  const oldIsl = prevIsland;
  const nextDock = validRect(s.dock) ? s.dock : null;
  const wins = (s.windows ?? []).filter(validRect);
  spaceWinSig = wins.map(w => `${w.id}:${Math.round(w.x / 8)},${Math.round(w.y / 8)}`).join('|');
  space = {
    ...s,
    bar: validRect(s.bar) ? { ...s.bar, items: (s.bar.items ?? []).filter(i => Number.isFinite(i?.x) && Number.isFinite(i.w)) } : null,
    dock: nextDock,
    island: validRect(s.island) ? s.island : null,
    windows: wins,
  };
  rebuildWinField();
  prevDock = nextDock;
  now = time();
  if (first) {
    syncFleet(true);
    pollCapyPeers();
    sendPeer('capybara', { t: 'hello' });
    sendPeer('*', { t: 'hello', plugin: 'paper-plane', proto: 1 });
    refreshControl();
  } else {
    handleDockTransition(oldDock, nextDock);
    handleWinTransitions(oldWinMap);
    handleIslandTransition(oldIsl, space.island);
    // 固定 Dock/窗顶模式在 Dock 升起或新窗口出现时，自动把暂候在底部的折纸接回目标区！
    const curR = roamMode();
    if (curR === 'dock' && nextDock && (!oldDock || oldDock.pos !== nextDock.pos)) {
      for (const p of planes) {
        if (p.mode !== 'aim' && p.mode !== 'respawn' && (p.wantDock || (nextDock.pos !== 0 && p.perch?.kind !== 'side_dock') || (nextDock.pos === 0 && p.perch?.kind === 'side_dock'))) {
          p.sendToZone('dock');
        }
      }
    } else if (curR === 'win' && winField.entries.length) {
      for (const p of planes) {
        if (p.wantWin && p.mode !== 'aim' && p.mode !== 'respawn') p.sendToZone('win');
      }
    }
    // 暂离归来（idle: true -> false）迎客彩蛋：正在休息的折纸齐刷刷伸展洒星欢迎主人回来！
    if (wasIdle && !space.idle && !space.full && !space.saver) {
      let fxGreet = 0;
      for (const p of planes) {
        if (p.mode === 'respawn' || p.mode === 'aim') continue;
        p.impactSquashAt = now; p.impactSquashAmp = 0.20; p.impactSquashDur = 0.28;
        if (p.perch?.kind === 'topbar') { p.tbState = 'emote'; p.tbUntil = now + 1.8; p.tbNextAt = 0; }
        else if (p.perch?.kind === 'wall' || p.perch?.kind === 'side_dock') { p.swState = 'emote'; p.swUntil = now + 1.8; p.swNextAt = 0; }
        if (fxGreet++ < 2) spawnBurst('stars', p.x, p.y);
      }
    }
  }
  const nextWinMap = new Map();
  for (const w of winField.list) {
    nextWinMap.set(w.id, { x: w.x, y: w.y, w: w.w, h: w.h, t: now });
  }
  prevWinRects = nextWinMap;
  prevIsland = space.island ? { ...space.island } : null;
  syncScarsWithSpace();
  syncCornerWithSpace();
  if (space.full || space.idle) clearPropHoverCache();
  // 关键性能优化：仅在首次或屏幕几何/缩放变化时才重绘小部件，不在每 60ms space 事件里冗余重绘！
  if (geomChanged) {
    if (isCompositePropsMode()) drawCompositeProps(true);
    else for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
  }
  wake();
});

desk.on('peers', list => { if (on('capy', '1')) updateCapyPeers(list); });

desk.on('peer', ({ from, data }) => {
  if (!from || from === 'paper-plane' || !data || typeof data !== 'object') return;
  now = time();

  // 1) 卡皮巴拉专属深度联动通道（保持 100% 原有协议行为）
  if (from === 'capybara') {
    if (data.t === 'capy_ack' || data.t === 'orange_accepted') {
      capyAck = true;
      pollCapyPeers();
      if (data.t === 'capy_ack' && findProp('fan')) notifyCapyFan();
      return;
    }
    if (!on('capy', '1') || !space || space.full) return;

    if (data.t === 'call_airdrop') {
      capyAck = true;
      commandAirdropOrange({ peerId: 'capybara', name: data.name, x: Number(data.x) || space.w * 0.5, y: Number(data.y) || floorY(space) - 80, gift: false });
      return;
    }
    if (data.t === 'tower_beacon') {
      capyAck = true;
      const p = planes.find(k => k.mode !== 'respawn') ?? planes[0];
      if (p && p.mode !== 'aim') {
        if (p.mode === 'respawn') p.finishRespawn();
        const tx = Number(data.x) || space.w * 0.5, ty = Math.max(barTop(space) + 80, (Number(data.y) || 400) - 90);
        p.takeoff(clamp((tx - p.x) * 1.4, -560, 560), clamp((ty - p.y) * 1.4, -360, 260), L(`哇！${data.layers || 3} 层卡皮巴拉高塔！礼花致敬！`, `Whoa ${data.layers || 3}-tier Capybara tower! Salute!`));
        spawnBurst('firework', tx, ty);
        if (p.form === 'dragon') {
          sendPeer('capybara', { t: 'drop_orange', x: Math.round(tx), y: Math.round(ty), vx: 0, vy: 50 });
        }
        wake();
      }
      return;
    }
    if (data.t === 'hat_shakeoff') {
      const hat = planes.find(p => p.mode === 'perch' && (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose') && (p.perch.peerId || 'capybara') === 'capybara' && (!data.name || p.perch.capyName === data.name));
      if (hat) {
        hat.takeoff(Number(data.vx) || rand(-280, 280), Number(data.vy) || -280, hat.form === 'butterfly' ? L('蝴蝶轻盈飞起～', 'Butterfly fluttered off~') : L('被卡皮巴拉抖飞啦！', 'Shaken off into glide!'));
        refreshMenu();
        wake();
      }
      return;
    }
    if (data.t === 'kick_ball') {
      capyAck = true;
      const bx = Number(data.x), by = Number(data.y);
      const ball = planes.filter(p => p.mode === 'ball').sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0];
      if (ball) {
        ball.vx = Number(data.vx) || (ball.vx >= 0 ? -420 : 420);
        ball.vy = Number(data.vy) || -380;
        ball.ballUntil = Math.max(ball.ballUntil, now + 4.2);
        ball.ballVolleys++;
        stats.volleys++;
        markStats();
        spawnBurst('stars', ball.x, ball.y, { stamp: isComic() ? L('顶球!', 'VOLLEY!') : '' });
        showTip(ball.x, ball.y - 26, L(`卡皮巴拉顶球回击！连顶 x${ball.ballVolleys}`, `Capybara volley! x${ball.ballVolleys}`), 1.8);
        if (panelOpen) drawPanel();
        wake();
      }
    }
    return;
  }

  // 2) 开放给任意第三方 layer 桌宠插件的通用联动协议（proto v1）
  if (explicitPeerIds.size < 8) explicitPeerIds.add(from);
  if (genericPeerIds.size < 16) genericPeerIds.add(from);

  if (data.t === 'hello' || data.t === 'peer_ack' || data.t === 'origami_ack') {
    pollCapyPeers();
    if (data.t === 'hello') {
      sendPeer(from, { t: 'origami_ack', plugin: 'paper-plane', proto: 1 });
    }
    if (on('capy', '1') && findProp('fan')) {
      const fan = findProp('fan');
      sendPeer(from, { t: 'fan_state', on: true, dir: fan.dir, x: Math.round(fan.x), y: Math.round(fan.y) });
    }
    return;
  }
  if (!on('capy', '1') || !space || space.full) return;

  if (data.t === 'kick_ball') {
    const bx = Number(data.x), by = Number(data.y);
    const ball = planes.filter(p => p.mode === 'ball').sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0];
    if (ball) {
      ball.vx = Number(data.vx) || (ball.vx >= 0 ? -420 : 420);
      ball.vy = Number(data.vy) || -380;
      ball.ballUntil = Math.max(ball.ballUntil, now + 4.2);
      ball.ballVolleys++;
      stats.volleys++;
      markStats();
      spawnBurst('stars', ball.x, ball.y, { stamp: isComic() ? L('顶球!', 'VOLLEY!') : '' });
      if (panelOpen) drawPanel();
      wake();
    }
    return;
  }
  if (data.t === 'bonk') {
    const bx = Number(data.x), by = Number(data.y);
    const hasPos = Number.isFinite(bx) && Number.isFinite(by);
    const candidates = planes.filter(p => p.mode !== 'respawn' && p.mode !== 'aim');
    const target = hasPos
      ? candidates.filter(p => Math.hypot(p.x - bx, p.y - by) < 200).sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0]
      : candidates[0];
    if (target) {
      spawnBurst('stars', target.x, target.y);
      const nvx = Number.isFinite(Number(data.vx)) ? clamp(Number(data.vx), -620, 620) : rand(-360, 360);
      const nvy = Number.isFinite(Number(data.vy)) ? clamp(Number(data.vy), -620, -180) : -320;
      target.takeoff(nvx, nvy);
      wake();
    }
    return;
  }
  if (data.t === 'wind_gust') {
    if (now < genericWindCd) return;
    genericWindCd = now + 1.5;
    const dir = Number(data.dir) < 0 ? -1 : 1;
    for (const p of planes) {
      if (p.mode === 'aim' || p.mode === 'respawn') continue;
      if (p.mode === 'flat') p.unfoldFromFlatPaper();
      if (p.mode === 'ball') {
        p.vx += dir * 480; p.vy -= 260;
      } else if (p.form === 'boat' && p.mode === 'sail') {
        p.boatDir = dir; p.boatBoostUntil = now + 2.4; p.boatWaveVel = dir * 380; p.boatRockAmp = 10;
      } else if (p.form === 'crab' && p.mode === 'walk') {
        p.crabDir = dir; p.crabBurstVel = dir * 300; p.crabSnapUntil = now + 0.85;
      } else if (p.form === 'frog') {
        p.frogFace = dir; p.frogLeapNow(dir * rand(240, 380), -rand(380, 520));
      } else {
        p.takeoff(dir * rand(540, 820), -rand(200, 360));
      }
    }
    wake();
    return;
  }
  if (data.t === 'frog_leap' || data.t === 'jump') {
    const jx = Number(data.x), jy = Number(data.y);
    let woke = false;
    for (const p of planes) {
      if (p.form !== 'frog' || p.mode !== 'perch' || now <= p.capyBonkCd) continue;
      const dist = (Number.isFinite(jx) && Number.isFinite(jy)) ? Math.hypot(jx - p.x, jy - p.y) : 0;
      if (dist < 360) {
        p.capyBonkCd = now + 2.0;
        p.frogFace = Number.isFinite(jx) ? (jx >= p.x ? 1 : -1) : p.frogFace;
        p.frogLeapNow(p.frogFace * rand(170, 260), -rand(460, 620));
        woke = true;
      }
    }
    if (woke) wake();
    return;
  }
  if (data.t === 'hat_shakeoff') {
    const hat = planes.find(p => p.mode === 'perch' && (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose') && (p.perch.peerId || 'capybara') === from && (!data.name || p.perch.capyName === data.name));
    if (hat) {
      hat.takeoff(Number(data.vx) || rand(-280, 280), Number(data.vy) || -280);
      refreshMenu();
      wake();
    }
    return;
  }
  if (data.t === 'call_airdrop') {
    commandAirdropOrange({ peerId: from, name: data.name, x: Number(data.x) || space.w * 0.5, y: Number(data.y) || floorY(space) - 80, gift: true });
    return;
  }
  if (data.t === 'tower_beacon' || data.t === 'celebrate') {
    const p = planes.find(k => k.mode !== 'respawn') ?? planes[0];
    if (p && p.mode !== 'aim') {
      if (p.mode === 'respawn') p.finishRespawn();
      const tx = Number(data.x) || space.w * 0.5, ty = Math.max(barTop(space) + 80, (Number(data.y) || 400) - 90);
      p.takeoff(clamp((tx - p.x) * 1.4, -560, 560), clamp((ty - p.y) * 1.4, -360, 260));
      spawnBurst('firework', tx, ty);
      wake();
    }
  }
});

// 初始化启动（含 v1.5 默认切为百变混编自动变换与 30 秒自动愈合的一次性平滑迁移）
const savedQuick = desk.storage.get('quick', {}) ?? {};
if (typeof desk.set !== 'function') Object.assign(quick, savedQuick);
if (!desk.storage.get('v14_scars_fade', false)) {
  desk.storage.set('v14_scars_fade', true);
  if (String(desk.settings.scars || '') === 'pool') setOpt('scars', 'fade');
}
if (!desk.storage.get('v15_party_default', false)) {
  desk.storage.set('v15_party_default', true);
  if (!extraFormPref && (!desk.settings.form || String(desk.settings.form) === 'plane')) setOpt('form', 'party');
}
// 一次性迁移 v1.0.1 遗留 extraForm 或旧版直接形态至新二级派系字段，不覆盖已使用新派系配置的用户（忽略宿主默认填充的 mix）
const nonDefaultSubForm = [desk.settings.form_sky, desk.settings.form_land, desk.settings.form_stunt]
  .some(v => v && String(v) !== 'mix');
const hasNewFactionSetting = ['sky_mix', 'land_mix', 'stunt_mix'].includes(String(desk.settings.form || ''))
  || nonDefaultSubForm;
if (!desk.storage.get('v124_extra_migrated', false)) {
  if (!hasNewFactionSetting) {
    if (extraFormPref && FORMS.includes(extraFormPref)) {
      setFormPref(extraFormPref);
    } else if (FORMS.includes(String(desk.settings.form || ''))) {
      setFormPref(String(desk.settings.form));
    }
  }
  desk.storage.set('v124_extra_migrated', true);
}
refreshChrome();
syncFleet(true);
drawPanel();
sendPeer('capybara', { t: 'hello' });
pollCapyPeers();
