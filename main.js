// 百变折纸（Origami Pets）：九大折纸桌宠（默认混编自动变换），含正方形零偏图集、QQ农场同层白手套、真Z序前景遮挡与多窗叠加引擎、视觉特效开关、3秒自动愈合与多青蛙合力顶窗破坏（DeskGlaze api=5）
// 架构要点：自适应高帧率（高速/拖拽满刷、平稳巡航 60Hz 纯位移零重绘）+ 严格 16 图层上限 + 单桶正方形位图缓存 + 零主动打扰气泡。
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
const FORMS = ['plane', 'dragon', 'butterfly', 'crab', 'crane', 'frog', 'shuriken', 'boat', 'rocket'];
const INI_FORMS = new Set(['plane', 'party', 'dragon', 'butterfly', 'crab', 'crane', 'frog', 'shuriken']);
const PARTY_FORMS = ['plane', 'dragon', 'butterfly', 'frog', 'boat', 'crab', 'crane', 'shuriken', 'rocket'];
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

// morph_<skin>.png (8x6 = 48 格)：5 套画风/皮肤同步的九大折纸形态、小部件与特效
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
};

const FORM_LABEL = {
  plane:     () => L('纸飞机', 'Plane'),
  dragon:    () => L('折纸游龙', 'Dragon'),
  butterfly: () => L('折纸蝴蝶', 'Butterfly'),
  crab:      () => L('折纸螃蟹', 'Crab'),
  crane:     () => L('千纸鹤', 'Crane'),
  frog:      () => L('跳跳蛙', 'Frog'),
  shuriken:  () => L('手里剑', 'Shuriken'),
  boat:      () => L('风帆船', 'Sailboat'),
  rocket:    () => L('纸火箭', 'Rocket'),
};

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
      const pending = pendingSets.get(k) ?? { before: String(desk.settings[k]), sent: new Set() };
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
const isAutoMorph = () => on('auto_morph', '1');
const isFxOn = () => on('fx', '1');
const ammoMode = () => { const m = String(opt('ammo', 'mix')); return ['mix', 'glass', 'rip', 'scorch', 'ink'].includes(m) ? m : 'mix'; };
const formPref = () => {
  if (extraFormPref && FORMS.includes(extraFormPref)) return extraFormPref;
  const f = String(opt('form', 'party'));
  return (f === 'party' || FORMS.includes(f)) ? f : 'party';
};
const throwMode = () => { const m = String(opt('throw_mode', 'hybrid')); return ['hybrid', 'slingshot', 'flick'].includes(m) ? m : 'hybrid'; };
const isComic = () => String(opt('style', '3d')) === 'comic';
const skinKey = () => { const s = String(opt('skin', 'lined')); return SKINS.includes(s) ? s : 'lined'; };
const sheetFile = () => (isComic() ? 'plane_comic.png' : `plane_${skinKey()}.png`);
const morphFile = () => (isComic() ? 'morph_comic.png' : `morph_${skinKey()}.png`);
const planeCount = () => Math.round(clamp(Number(opt('count', 2)) || 2, 1, 4));
const planeSize = () => clamp(Number(opt('size', 88)) || 88, 64, 136);
const scarMode = () => { const m = String(opt('scars', 'fade')); return ['fade', 'pool', 'keep'].includes(m) ? m : 'fade'; };
const mousePlayMode = () => { const m = String(opt('mouse_play', 'gentle')); return ['gentle', 'lively', 'off'].includes(m) ? m : 'gentle'; };
function formNearRadius(form, mode, perch) {
  const m = mousePlayMode();
  if (m === 'off') return 0;
  const lively = m === 'lively';
  if (mode === 'perch' && perch?.kind === 'capy') return lively ? 90 : 60;
  if (form === 'dragon') return lively ? 360 : 280;
  if (form === 'butterfly') return lively ? 180 : 130;
  if (form === 'crane') return lively ? 165 : 115;
  if (form === 'boat') return lively ? 180 : 145;
  if (form === 'crab') return lively ? 135 : 105;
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

// 向量折箭辅助（替代 <28px 极小图集 sprite，防止生成冗余小尺寸 ID2D1Bitmap 缓存桶）
function chevronPoly(cx, cy, rad, sz, col, thick = 2.6) {
  const ux = Math.cos(rad), uy = Math.sin(rad);
  const px = -uy, py = ux;
  const tipX = cx + ux * sz * 0.55, tipY = cy + uy * sz * 0.55;
  const b1X = cx - ux * sz * 0.45 + px * sz * 0.52, b1Y = cy - uy * sz * 0.45 + py * sz * 0.52;
  const b2X = cx - ux * sz * 0.45 - px * sz * 0.52, b2Y = cy - uy * sz * 0.45 - py * sz * 0.52;
  return `poly ${thick} ${col} ${n1(b1X)} ${n1(b1Y)} ${n1(tipX)} ${n1(tipY)} ${n1(b2X)} ${n1(b2Y)}`;
}

// ---------- 严格 16 图层托管（4 宠物 + 1 气泡 + 1 瞄准 + 2 小部件 + 2 动效 + 6 静态裂纹 = 16） ----------
const liveLayers = new Set();
const FX_SLOTS = ['fx0', 'fx1'];
const fxBursts = [];
const SCAR_SLOTS = ['s0', 's1', 's2', 's3', 's4', 's5'];
const scarClusters = [];
let aimOwnerSlot = '';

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
    if (fxBursts.length) {
      const oldFx = fxBursts.shift();
      if (oldFx && liveLayers.delete(oldFx.slot)) desk.layer(oldFx.slot, null);
    } else if (scarClusters.length) {
      const oldSc = scarClusters.shift();
      if (oldSc && liveLayers.delete(oldSc.slot)) desk.layer(oldSc.slot, null);
    }
    if (liveLayers.size >= 16) return;
  }
  if (v.draw && v.draw.length > 460) v = { ...v, draw: v.draw.slice(0, 460) };
  liveLayers.add(name);
  desk.layer(name, v);
}

// ---------- 战绩黑匣子 ----------
const stats = Object.assign(
  { distM: 0, maxSpd: 0, hits: 0, healed: 0, ringScore: 0, bestCombo: 0, airdrops: 0, volleys: 0 },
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
  });
}

// ---------- 布局、Dock 动态感知与卡皮巴拉双向联动 ----------
let space = null, prevDock = null, now = time(), panelOpen = false;
let spaceWinSig = '';
let winField = { list: [], entries: [], byId: new Map() };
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

// 识别未全屏/未最大化的浮动应用窗口
function isFloatingAppWin(w) {
  if (!w || !space) return false;
  const availH = floorY(space) - barTop(space);
  return w.w >= 220 && w.h >= 150 && (w.w < space.w - 32 || w.h < availH - 36);
}

// 查找靠屏幕下方、上方有空间且底边真正暴露在最前方的未全屏浮动窗口
function findLowPushableWindow() {
  if (!space || !isHeavyChaos()) return null;
  const safeTop = barTop(space) + 100;
  const floor = floorY(space);
  let best = null, bestBot = -1;
  for (const entry of winField.entries) {
    const w = entry.w;
    if (!isFloatingAppWin(w)) continue;
    if (w.y <= safeTop) continue;
    if (!entry.visBotSegs.some(([a, b]) => b - a >= 140)) continue;
    const bot = w.y + w.h;
    if (bot > space.h * 0.54 || (w.y + w.h * 0.5) > space.h * 0.50) {
      if (bot <= floor + 60 && bot > bestBot) {
        bestBot = bot;
        best = w;
      }
    }
  }
  return best;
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

function hitAppWindow(winId, mode, dx = 0, dy = 0) {
  if (!isHeavyChaos() || !winId || winId === 'screen') return false;
  if (typeof desk.hitWindow === 'function') {
    try { desk.hitWindow(winId, mode, clamp(dx, -130, 130), clamp(dy, -110, 110)); return true; } catch { return false; }
  }
  if (mode !== 'collapse' && typeof desk.shakeWindow === 'function') {
    try { desk.shakeWindow(winId, clamp(dx, -18, 18), clamp(dy, -18, 18)); return true; } catch { return false; }
  }
  return false;
}

function restoreAppWindows() {
  if (typeof desk.restoreWindows === 'function') {
    try { desk.restoreWindows(); return true; } catch { return false; }
  }
  return false;
}

function safeShakeWindow(winId, vx, vy, boost = 1.0, mode = 'shove') {
  if (!isHeavyChaos() || !winId || winId === 'screen') return false;
  const spd = Math.hypot(vx, vy) || 1;
  const amp = mode === 'shake' ? clamp((spd / 120) * boost, 8, 17) : clamp((spd / 18) * boost, 34, 96);
  let dx = (vx / spd) * amp;
  let dy = (vy / spd) * amp * 0.72;
  if (Math.abs(dx) < 12 && Math.abs(dy) < 12) dx = (Math.random() < 0.5 ? 1 : -1) * (mode === 'shake' ? 12 : 46);
  return hitAppWindow(winId, mode, dx, dy);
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

// ---------- 高清动态特效池（fx0, fx1；降频 30Hz 绘制保性能，播完即 null） ----------
function allocFxSlot() {
  const used = new Set(fxBursts.map(b => b.slot));
  const free = FX_SLOTS.find(s => !used.has(s));
  if (free) return free;
  const oldest = fxBursts.shift();
  if (oldest) setLayer(oldest.slot, null);
  return oldest?.slot ?? FX_SLOTS[0];
}

function spawnBurst(kind, cx, cy, opts = {}) {
  if (!space || space.full) return;
  // 关闭视觉特效时，仅保留带物理/回调投递功能的空投伞与轰炸纸团本体，全部粒子/光圈/水波/风带零创建！
  if (!isFxOn() && kind !== 'chute' && kind !== 'bomb') return;
  const comic = isComic(), slot = allocFxSlot();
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
      const rows = useMorph ? 6 : 4;
      const cell = useMorph
        ? (i % 2 ? MORPH.STAR : MORPH.PETAL)
        : (opts.fire ? (i % 3 === 0 ? FX.FLAME : FX.EMBER) : (opts.ammo === 'glass' ? FX.SHARD : FX.CONFETTI));
      items.push({ x: w / 2, y: h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, sz: rand(16, 26), rot: rand(0, 360), vrot: rand(-420, 420), g: kind === 'warp' ? 110 : 620, cell, file, rows });
    }
    const comicCell = comic ? (kind === 'warp' ? FX.COMIC[2] : any([FX.COMIC[0], FX.COMIC[1]])) : -1;
    fxBursts.push({ slot, x: cx - w / 2, y: cy - h / 2, w, h, born: now, lastDraw: 0, dur, kind, items, comic, fire: !!opts.fire, warp: kind === 'warp', comicStar: comicCell });
  } else if (kind === 'stars' || kind === 'hearts' || kind === 'firework' || kind === 'splash') {
    w = kind === 'firework' ? 310 : 240;
    h = kind === 'firework' ? 310 : 240;
    dur = kind === 'firework' ? 0.92 : 0.64;
    const count = kind === 'firework' ? 10 : 8;
    for (let i = 0; i < count; i++) {
      const a = kind === 'splash' ? rand(-Math.PI * 0.92, -Math.PI * 0.08) : (i / count) * Math.PI * 2 + rand(-0.22, 0.22);
      const sp = kind === 'firework' ? rand(140, 310) : rand(80, 200);
      let cell = MORPH.STAR;
      if (kind === 'hearts') cell = i % 3 === 0 ? MORPH.PETAL : MORPH.HEART;
      else if (kind === 'firework') cell = [MORPH.STAR, MORPH.PETAL, MORPH.HEART][i % 3];
      else if (kind === 'splash') cell = i % 2 === 0 ? MORPH.PETAL : MORPH.STAR;
      else cell = i % 2 === 0 ? MORPH.STAR : MORPH.PETAL;
      items.push({
        x: w / 2, y: h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'hearts' ? 110 : 65),
        sz: rand(18, kind === 'firework' ? 28 : 24), rot: rand(0, 360), vrot: rand(-300, 300),
        g: kind === 'hearts' ? 120 : (kind === 'splash' ? 460 : 280), cell, file: mf, rows: 6,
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
        file: useStar ? mf : FX_FILE, rows: useStar ? 6 : 4,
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
    w = 180; h = 380; dur = kind === 'chute' ? 3.2 : 1.35;
    const tx = clamp(cx - w / 2, 0, Math.max(0, space.w - w));
    const ty = clamp(cy - 20, barTop(space), Math.max(barTop(space), space.h - h));
    items.push({
      x: cx - tx, y: Math.max(24, cy - ty), vx: opts.vx ?? 0, vy: kind === 'chute' ? 95 : (opts.vy ?? 80),
      targetY: clamp((opts.floorY ?? floorY(space)) - ty - 14, 60, h - 22),
      gift: !!opts.gift,
    });
    fxBursts.push({ slot, x: tx, y: ty, w, h, born: now, lastDraw: 0, dur, kind, items, comic, onHit: opts.onHit || null, hitDone: false, comicStar: -1 });
  }
}

function clearAllFx() { while (fxBursts.length) setLayer(fxBursts.pop().slot, null); }

function stepFx(dt) {
  if (!fxBursts.length || !space || space.full) return 1000;
  for (let i = fxBursts.length - 1; i >= 0; i--) {
    const b = fxBursts[i];
    const age = now - b.born, t = age / b.dur;
    if (t >= 1) { setLayer(b.slot, null); fxBursts.splice(i, 1); continue; }

    // 物理步进始终实时平滑，Direct2D 重绘节流在 ~33ms（30Hz），高刷 144Hz 屏幕下也不吃 CPU！
    if (b.kind === 'wind') {
      for (const it of b.items) it.x += it.vx * dt;
    } else if (b.kind === 'chute') {
      const it = b.items[0];
      it.x = clamp(it.x + Math.sin(age * 4.5) * 42 * dt, 34, b.w - 34);
      it.y += 108 * dt;
      if (it.y >= it.targetY) {
        it.y = it.targetY;
        if (!b.hitDone) {
          b.hitDone = true;
          if (b.onHit) b.onHit(b.x + it.x, b.y + it.y);
          if (capyAck && !it.gift) { setLayer(b.slot, null); fxBursts.splice(i, 1); continue; }
        }
        if (age > 0.3 && b.dur - age > 0.55) b.dur = age + 0.55;
      }
    } else if (b.kind === 'bomb') {
      const it = b.items[0];
      it.vy += 1200 * dt;
      it.x = clamp(it.x + it.vx * dt, 16, b.w - 16);
      it.y += it.vy * dt;
      if (it.y >= it.targetY) {
        it.y = it.targetY;
        if (!b.hitDone) {
          b.hitDone = true;
          if (b.onHit) b.onHit(b.x + it.x, b.y + it.y);
          setLayer(b.slot, null); fxBursts.splice(i, 1); continue;
        }
      }
    } else {
      for (const it of b.items) {
        it.vy += it.g * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
      }
    }

    if (b.lastDraw && now - b.lastDraw < 0.036) continue;
    b.lastDraw = now;

    const draw = [];
    if (b.kind === 'wind') {
      const mf = morphFile();
      for (const it of b.items) {
        const sz = it.sz * (1 - t * 0.30);
        if (it.x < 4 || it.x > b.w - 4) continue;
        draw.push(`sprite ${n1(it.x - sz / 2)} ${n1(it.y - sz / 2)} ${n1(sz)} ${n1(sz)} 8 6 ${MORPH.WIND_RIBBON} ${mf} ${it.flip ? 180 : 0}`);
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
    } else if (b.kind === 'chute') {
      const it = b.items[0];
      const sway = Math.round(Math.sin(age * 4.5) * 14);
      draw.push(`sprite ${n1(it.x - 32)} ${n1(it.y - 34)} 64 64 8 4 ${it.gift ? FX.CHUTE_GIFT : FX.CHUTE_ORANGE} ${FX_FILE} ${n1(degNorm(sway))}`);
    } else if (b.kind === 'bomb') {
      const it = b.items[0];
      draw.push(`sprite ${n1(it.x - 16)} ${n1(it.y - 16)} 32 32 8 4 ${Math.floor(age * 10) % 2 ? BALL_A : BALL_B} ${sheetFile()} ${n1(degNorm(age * 460))}`);
    } else {
      if (b.comicStar >= 0 && t < 0.48) {
        const s = 84 + t * 136;
        draw.push(`sprite ${n1(b.w / 2 - s / 2)} ${n1(b.h / 2 - s / 2)} ${n1(s)} ${n1(s)} 8 4 ${b.comicStar} ${FX_FILE} ${n1(degNorm(t * 28))}`);
      }
      if (b.kind === 'impact' || b.kind === 'pierce' || b.kind === 'warp' || b.kind === 'firework') {
        const rr = 14 + t * (b.kind === 'firework' ? 124 : (b.kind === 'pierce' ? 108 : 82));
        const rw = Math.max(1.2, 4.8 * (1 - t));
        const rc = b.warp ? '#60D2FF' : (b.kind === 'firework' ? '#FFD447' : (b.fire ? '#FF7A28' : (b.comic ? '#FF6884' : '#DDF4FF')));
        draw.push(`ring ${n1(b.w / 2)} ${n1(b.h / 2)} ${n1(rr)} ${n1(rw)} 1 ${rc}`);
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
    draw.push(`sprite ${n1(cx - m.sz / 2)} ${n1(cy - m.sz / 2)} ${n1(m.sz)} ${n1(m.sz)} 8 ${useM ? 6 : 4} ${m.cell} ${useM ? mf : FX_FILE} ${n1(m.deg)}`);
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
  restoreAppWindows();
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

// ---------- 皮肤同步折纸小部件（5 款，同屏最多 2 个；独立低频绘制 + 可视风流 + 手风琴跳板） ----------
const PROP_SLOTS = ['prop0', 'prop1'];
const props = []; // { slot, kind, x, y, baseY, w, h, dir, power, frame, lastDraw, combo, lastHit, respawnAt, drag, lastKey, lastPos, wheelCd }

function findProp(kind) { return props.find(p => p.kind === kind); }

function makeProp(slot, kind, x, y) {
  const def = {
    fan:        { w: 112, h: 172, x: x ?? space.w * 0.24, y: y ?? floorY(space) - 72 },
    trampoline: { w: 106, h: 98,  x: x ?? space.w * 0.48, y: y ?? floorY(space) - 48 },
    ring:       { w: 96,  h: 124, x: x ?? space.w * 0.72, y: y ?? clamp(space.h * 0.36, barTop(space) + 92, floorY(space) - 120) },
    portal:     { w: 106, h: 106, x: x ?? space.w * 0.50, y: y ?? clamp(space.h * 0.44, barTop(space) + 92, floorY(space) - 120) },
    balloon:    { w: 92,  h: 118, x: x ?? space.w * 0.64, y: y ?? clamp(space.h * 0.30, barTop(space) + 95, floorY(space) - 150) },
  }[kind];
  return {
    slot, kind, x: def.x, y: def.y, baseY: def.y, w: def.w, h: def.h,
    dir: 'up', power: 1.0, frame: 0, lastDraw: 0, combo: 0, lastHit: 0, respawnAt: 0,
    drag: null, lastKey: '', lastPos: '', wheelCd: 0,
  };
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
  showTip(pr.x, pr.y - 54, L(`折纸风车风向：${FAN_DIR_LABEL[pr.dir]()}（滚轮/单击速切）`, `Pinwheel: ${FAN_DIR_LABEL[pr.dir]()} (scroll/click)`), 1.6);
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) refreshMenu();
}

function toggleProp(kind) {
  const existing = findProp(kind);
  if (existing) { removeProp(existing); return; }
  if (!space) return;
  if (props.length >= 2) {
    const old = props.shift();
    setLayer(old.slot, null);
    if (old.kind === 'fan') notifyCapyFan();
  }
  const slot = PROP_SLOTS.find(s => !props.some(p => p.slot === s)) ?? 'prop0';
  const item = makeProp(slot, kind);
  props.push(item);
  drawProp(item, true);
  if (kind === 'fan') {
    notifyCapyFan();
    showTip(item.x, item.y - 56, L('折纸风车就绪！悬停滚轮或单击秒切四向风流！', 'Pinwheel ready! Scroll or click to rotate wind!'), 2.3);
  } else if (kind === 'trampoline') {
    showTip(item.x, item.y - 52, L('折纸手风琴跳板摆好！滚轮可切超级冲天弹力！', 'Origami Trampoline ready! Scroll for super bounce!'), 2.3);
  } else if (kind === 'portal') {
    showTip(item.x, item.y - 46, L('折纸万花筒漩涡开启！钻进去惊喜变身跃迁！', 'Origami Vortex open! Fly in to warp & morph!'), 2.3);
  } else if (kind === 'balloon') {
    showTip(item.x, item.y - 52, L('折纸热气球升空！用纸飞机或手里剑击破它！', 'Origami Balloon up! Hit it to pop stars!'), 2.3);
  }
  refreshMenu(); drawPanel(); wake();
}

function removeProp(pr) {
  const idx = props.indexOf(pr);
  if (idx < 0) return;
  setLayer(pr.slot, null);
  props.splice(idx, 1);
  if (pr.kind === 'fan') notifyCapyFan();
  if (menuCtx.kind === 'prop' && menuCtx.slot === pr.slot) menuCtx = { kind: 'bar', slot: '' };
  refreshMenu(); drawPanel();
}

function cyclePropKind(pr) {
  if (!space) return;
  const wasFan = pr.kind === 'fan';
  const curIdx = PROP_KINDS.indexOf(pr.kind);
  let nextKind = PROP_KINDS[(curIdx + 1) % PROP_KINDS.length];
  if (props.some(o => o !== pr && o.kind === nextKind)) {
    nextKind = PROP_KINDS[(curIdx + 2) % PROP_KINDS.length];
  }
  const rep = makeProp(pr.slot, nextKind, pr.x, pr.y);
  Object.assign(pr, rep);
  drawProp(pr, true);
  if (wasFan || nextKind === 'fan') notifyCapyFan();
  showTip(pr.x, pr.y - 48, L(`换成了${PROP_LABEL[nextKind]()}！`, `Switched to ${PROP_LABEL[nextKind]()}!`), 1.8);
  refreshMenu(); drawPanel(); wake();
}

function drawProp(pr, force = false) {
  if (!space || space.full) return;
  if (pr.kind === 'balloon' && now < pr.respawnAt) {
    if (liveLayers.has(pr.slot)) setLayer(pr.slot, null);
    return;
  }
  const mf = morphFile();

  // 热气球温和上下浮动：仅改位置触发宿主零重绘 shift()
  if (pr.kind === 'balloon' && !pr.drag) {
    pr.y = clamp(pr.baseY + Math.sin(now * 2.1 + (pr.slot === 'prop1' ? 2.1 : 0)) * 13, barTop(space) + pr.h / 2 + 8, floorY(space) - pr.h / 2 - 14);
  }

  // 折纸风车按当前风向动态延展风流通道，一眼看清吹向哪！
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

  let key = '';
  const draw = [];
  if (pr.kind === 'fan') {
    if (!force && now - pr.lastDraw < 0.095) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    pr.lastDraw = now;
    pr.frame = (pr.frame + 1) % 8;
    const fxOn = isFxOn();
    key = `fan|${mf}|${pr.frame}|${pr.dir}|${fxOn ? 1 : 0}`;
    if (!force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    const wx = pr.dir === 'right' ? 6 : (pr.dir === 'left' ? cw - 98 : cw / 2 - 46);
    const wy = pr.dir === 'up' ? ch - 98 : (pr.dir === 'down' ? 6 : ch / 2 - 46);
    const ribDeg = pr.dir === 'up' ? 270 : (pr.dir === 'down' ? 90 : (pr.dir === 'left' ? 180 : 0));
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
        draw.push(`sprite ${n1(rx - rSz / 2)} ${n1(ry - rSz / 2)} ${rSz} ${rSz} 8 6 ${MORPH.WIND_RIBBON} ${mf} ${ribDeg}`);
      }
    }
    draw.push(`sprite ${n1(wx)} ${n1(wy)} 92 92 8 6 ${MORPH.FAN[pr.frame % 4]} ${mf} 0`);
    const ribRad = (ribDeg * Math.PI) / 180;
    draw.push(`circle ${n1(wx + 78)} ${n1(wy + 78)} 10 ${desk.dark ? '#1E293B' : '#FFFFFF'}`);
    draw.push(chevronPoly(wx + 78, wy + 78, ribRad, 11, '#38A8FF', 2.6));
  } else if (pr.kind === 'trampoline') {
    const hot = now - pr.lastHit < 0.34;
    key = `tramp|${mf}|${hot ? 1 : 0}|${pr.power > 1.1 ? 2 : 1}`;
    if (!force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    pr.lastDraw = now;
    draw.push(`sprite ${n1((cw - 92) / 2)} ${n1(ch - 92)} 92 92 8 6 ${hot ? MORPH.TRAMPOLINE_BOUNCE : MORPH.TRAMPOLINE_IDLE} ${mf} 0`);
    if (pr.power > 1.1) {
      draw.push(`rect ${n1(cw / 2 - 22)} 0 44 16 8 #FF6B35`);
      draw.push(`text ${n1(cw / 2 - 20)} 1 40 14 10 c #FFFFFF MAX`);
    }
  } else if (pr.kind === 'ring') {
    const hot = now - pr.lastHit < 0.55;
    key = `ring|${mf}|${hot ? 1 : 0}|${pr.combo}`;
    if (!force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    pr.lastDraw = now;
    draw.push(`sprite ${n1((cw - 96) / 2)} ${n1(ch - 96)} 96 96 8 6 ${hot ? MORPH.HOOP_HIT : MORPH.HOOP} ${mf} 0`);
    if (pr.combo > 0) {
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 18 9 #FF6B35`);
      draw.push(`text ${n1(cw / 2 - 22)} 2 44 14 11 c #FFFFFF x${pr.combo}`);
    }
  } else if (pr.kind === 'portal') {
    if (!force && now - pr.lastDraw < 0.092) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    pr.lastDraw = now;
    const phase = Math.floor(now * 2.4) % 2;
    const deg = Math.round(degNorm(now * 110) / 6) * 6;
    key = `portal|${mf}|${phase}|${deg}`;
    if (!force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    draw.push(`sprite 1 1 104 104 8 6 ${MORPH.PORTAL[phase]} ${mf} ${n1(deg)}`);
  } else {
    const swayIdx = Math.floor(now * 1.4) % 2;
    key = `balloon|${mf}|${swayIdx}|${pr.combo}`;
    if (!force && key === pr.lastKey) {
      if (posStr !== pr.lastPos) { pr.lastPos = posStr; setLayer(pr.slot, { x: lx, y: ly }); }
      return;
    }
    pr.lastDraw = now;
    draw.push(`sprite ${n1((cw - 92) / 2)} ${n1(ch - 92)} 92 92 8 6 ${MORPH.BALLOON[swayIdx]} ${mf} 0`);
    if (pr.combo > 0) {
      draw.push(`rect ${n1(cw / 2 - 24)} 0 48 18 9 #38A8FF`);
      draw.push(`text ${n1(cw / 2 - 22)} 2 44 14 11 c #FFFFFF ★${pr.combo}`);
    }
  }
  pr.lastKey = key;
  pr.lastPos = posStr;
  setLayer(pr.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, draw });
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

function drawAim(plane) {
  const d = plane.drag;
  if (!d || d.kind !== 'plane' || !d.slingshot || !space || space.full) { clearAimLayer(plane.slot); return; }
  const ax = d.anchorX, ay = d.anchorY;
  // 愤怒的小鸟同款竖立木质弹弓：发射中心在双叉口正中 (ax, ay - 20)
  const forkY = ay - 20;
  const dx = ax - plane.x, dy = forkY - plane.y;
  const dist = Math.hypot(dx, dy);

  // 拖回叉口 24px 内显示柔和取消环，松手优雅取消发射
  if (dist < 24) {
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

  const maxPull = 195;
  const pct = clamp(dist / maxPull, 0, 1);
  if (pct >= 0.85) {
    if (!plane.overloadAt) plane.overloadAt = now;
    if (!plane.onFire && now - plane.overloadAt >= 0.50) {
      plane.onFire = true;
      plane.fireUntil = now + 4.4;
    }
  } else {
    plane.overloadAt = 0;
  }

  const ux = dx / dist, uy = dy / dist;
  const spec = MODEL_SPEC[plane.model];
  const power = Math.min(dist, maxPull) * (11.4 * spec.launch);
  const vx0 = ux * power, vy0 = uy * power;
  const pts = predictBallistic(plane, ax, forkY, vx0, vy0);
  const retPt = pts[Math.min(pts.length - 1, 6)];
  d.reticleX = clamp(retPt.x, 24, space.w - 24);
  d.reticleY = clamp(retPt.y, barTop(space) + 24, floorY(space) - 24);

  // 竖立木质 Y 形弹弓左右双叉固定挂点 + 兜住纸飞机机尾的皮革皮兜坐标
  const fL = { x: ax - 16, y: forkY - 2 };
  const fR = { x: ax + 16, y: forkY - 2 };
  const vib = plane.onFire ? Math.sin(now * 58) * 1.6 : 0;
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
  const bandW = clamp(6.4 - pct * 2.8, 3.2, 6.4);
  const bandOuter = plane.onFire ? '#991B1B' : '#2D180A';
  const bandInner = plane.onFire ? '#FDE047' : (pct > 0.72 ? '#92400E' : '#5C3317');

  const draw = [];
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

  // 5) 经典愤怒的小鸟白点抛物线轨迹（深描边 + 亮白芯，暗浅壁纸都清晰！）
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (pt.x < minX + 8 || pt.x > maxX - 8 || pt.y < minY + 8 || pt.y > maxY - 8) continue;
    const r = Math.max(2.4, 5.2 - i * 0.25);
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r + 1.3)} #1E293B`);
    draw.push(`circle ${n1(pt.x - minX)} ${n1(pt.y - minY)} ${n1(r)} ${plane.onFire ? (i % 2 ? '#FF6B35' : '#FFE066') : '#FFFFFF'}`);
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
  const held = Math.max(0, now - d.startT);
  const pct = clamp(held / 1.05, 0.06, 1);
  const steerX = clamp((d.curX - d.baseX) / 115, -1, 1);
  const dir = Math.abs(d.curX - d.baseX) > 10 ? (steerX >= 0 ? 1 : -1) : (plane.frogFace || 1);
  const horizK = Math.abs(d.curX - d.baseX) > 10 ? clamp(Math.abs(steerX) * 0.85 + 0.35, 0.35, 1.15) : 0.62;
  const vx = dir * (165 + pct * 485) * horizK;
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
  const pct = clamp((now - d.startT) / 0.95, 0.08, 1);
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
  const pct = clamp((now - d.startT) / 0.95, 0.08, 1);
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

// ---------- 退出/取消拖拽自愈（PixPin 截图/失焦/切窗/超时彻底杜绝弹弓卡死） ----------
function cancelAimHold(p, resetLayer = false) {
  if (!p) return;
  const d = p.drag;
  p.drag = null;
  p.onFire = false;
  p.overloadAt = 0;
  clearAimLayer(p.slot);
  if (p.mode === 'aim') {
    if (d?.prevMode === 'sail' && p.form === 'boat') {
      p.mode = 'sail';
      p.perch = d.prevPerch || (space ? { kind: 'floor', l: p.size * 0.36, r: space.w - p.size * 0.36, y: floorY(space) - p.size * 0.26 } : null);
      p.vx = p.boatDir * p.boatSpd; p.vy = 0;
    } else if (d?.prevMode === 'walk' && p.form === 'crab') {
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
    this.slot = `p${idx}`;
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
    this.nextAutoMorphAt = now + rand(28, 48);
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
    this.heaveWinId = null;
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
    if (f === 'party') {
      const used = new Set(planes.filter(o => o !== this).map(o => o.form));
      const free = PARTY_FORMS.filter(k => !used.has(k));
      if (free.length) return free[this.idx % free.length];
      return PARTY_FORMS[this.idx % PARTY_FORMS.length];
    }
    return f;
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
      this.rocketEnd = now + 2.95;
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
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    spawnBurst('stars', this.x, this.y);
    showTip(this.x, this.y + 28, L(`新折好一只${FORM_LABEL[this.form]()}登场啦！`, `A freshly folded ${FORM_LABEL[this.form]()} arrives!`), 1.8);
    this.draw(true);
  }

  morphTo(newForm, opts = {}) {
    if (!FORMS.includes(newForm)) return;
    clearAimLayer(this.slot);
    this.form = newForm;
    this.tempMorphUntil = opts.tempUntil || 0;
    this.revertForm = opts.revertForm || '';
    this.nextAutoMorphAt = now + rand(30, 50);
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
      this.rocketEnd = now + 2.95;
      this.vx = opts.vx ?? dir * rand(260, 400);
      this.vy = opts.vy ?? -460;
    }
    this.ang = Math.atan2(this.vy || 0, this.vx || dir);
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
    if (isHeavyChaos() && this.perch?.kind === 'win' && this.perch.id && now >= this.chaosHitCd) {
      this.chaosHitCd = now + 0.85;
      hitAppWindow(this.perch.id, 'shove', pushDir * 50, 14);
    }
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
    const pushDir = clickX <= this.x ? 1 : -1;
    this.crabDir = pushDir;
    this.crabBurstVel = pushDir * 400;
    this.crabSnapUntil = now + 0.95;
    this.crabDodgeUntil = now + 1.05;
    spawnBurst('stars', clickX, this.y);
    this.lastKey = '';
    this.draw(true);
  }

  takeoff(vx, vy, bubble = '') {
    this.mode = 'glide';
    this.perch = null;
    this.stuckWinId = null;
    this.returnActive = false;
    this.bombTarget = null;
    this.bfFollow = null;
    this.perchCd = now + 9.0;
    this.stallAt = now;
    this.stallX = this.x;
    this.stallY = this.y;
    this.vx = vx; this.vy = vy;
    this.ang = Math.atan2(vy, vx);
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    if (this.form === 'rocket') this.rocketEnd = now + 2.95;
    this.trail.length = 0;
    this.lastKey = '';
    if (bubble) showTip(this.x, this.y - 24, bubble, 1.8);
  }

  crumpleToBall(vx, vy, bubble = '') {
    this.mode = 'ball';
    this.perch = null;
    this.stuckWinId = null;
    this.bombTarget = null;
    this.onFire = false;
    this.ballVolleys = 0;
    this.vx = vx; this.vy = vy;
    this.ballUntil = now + rand(4.2, 5.6);
    this.trail.length = 0;
    this.lastKey = '';
    spawnBurst('confetti', this.x, this.y, { stamp: isComic() ? L('揉团!', 'CRUMPLE!') : '' });
    if (bubble) showTip(this.x, this.y - 26, bubble, 2.0);
    if (menuCtx.kind === 'pet' && menuCtx.slot === this.slot) refreshMenu();
  }

  unfoldFromBall() {
    this.mode = 'glide';
    this.vx = (this.vx >= 0 ? 1 : -1) * rand(280, 420);
    this.vy = -rand(210, 320);
    this.ang = Math.atan2(this.vy, this.vx);
    if (this.form === 'shuriken') this.ricochetsLeft = 4;
    if (this.form === 'rocket') this.rocketEnd = now + 2.6;
    this.lastKey = '';
    spawnBurst('stars', this.x, this.y);
    showTip(this.x, this.y - 24, L(`噗——展开变回${FORM_LABEL[this.form]()}！`, `Poof— unfolded into ${FORM_LABEL[this.form]()}!`), 1.8);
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

  landOn(spot, x) {
    if (this.form === 'plane' && isAutoMorph() && !isRampage() && !this.onFire) {
      if ((spot.kind === 'dock' || spot.kind === 'floor') && Math.random() < 0.36) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        const pick = Math.random() < 0.58 ? 'boat' : 'crab';
        this.morphTo(pick, { tempUntil: now + rand(10, 16), revertForm: 'plane', onSpot: { ...spot }, silent: true });
        return;
      }
      if (spot.kind === 'win' && Math.random() < 0.28) {
        this.x = clamp(x ?? spot.x, spot.l, spot.r);
        this.y = spot.y;
        this.form = 'frog';
        this.tempMorphUntil = now + rand(9, 14);
        this.revertForm = 'plane';
        this.mode = 'perch';
        this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
        this.vx = 0; this.vy = 0;
        this.winHopCount = 0;
        this.frogJumpAt = now + rand(0.9, 1.6);
        this.lastKey = '';
        spawnBurst('stars', this.x, this.y);
        this.draw(true);
        return;
      }
    }
    const sameWin = this.perch?.kind === 'win' && spot.kind === 'win' && this.perch.id === spot.id;
    this.winHopCount = sameWin ? (this.winHopCount + 1) : 0;
    this.mode = this.form === 'boat' ? 'sail' : (this.form === 'crab' ? 'walk' : 'perch');
    this.perch = { kind: spot.kind, id: spot.id ?? null, l: spot.l, r: spot.r, y: spot.y };
    this.x = clamp(x ?? spot.x, spot.l, spot.r);
    this.y = spot.y;
    this.vx = this.form === 'boat' ? this.boatDir * this.boatSpd : (this.form === 'crab' ? this.crabDir * 88 : 0);
    this.vy = 0;
    this.ang = Math.abs(this.ang) > Math.PI / 2 ? Math.PI : 0;
    this.perchUntil = now + rand(3.0, 5.2);
    if (this.form === 'frog') this.frogJumpAt = now + (isHeavyChaos() && findLowPushableWindow() ? rand(0.70, 1.15) : rand(1.1, 2.1));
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

  tryProps(dt) {
    for (const pr of props) {
      if (pr.kind === 'fan') {
        const inUp = pr.dir === 'up' && Math.abs(this.x - pr.x) < 88 && this.y < pr.y && pr.y - this.y < 430;
        const inDn = pr.dir === 'down' && Math.abs(this.x - pr.x) < 88 && this.y > pr.y && this.y - pr.y < 430;
        const inR = pr.dir === 'right' && this.x > pr.x && this.x - pr.x < 450 && Math.abs(this.y - pr.y) < 110;
        const inL = pr.dir === 'left' && this.x < pr.x && pr.x - this.x < 450 && Math.abs(this.y - pr.y) < 110;
        if (inUp || inDn || inR || inL) {
          if (this.mode === 'sail') {
            this.boatBoostUntil = now + 1.8;
            if (inR) this.boatDir = 1;
            if (inL) this.boatDir = -1;
            this.boatSpd = Math.min(285, this.boatSpd + 920 * dt);
          } else if (this.mode === 'walk') {
            if (inR) this.crabDir = 1;
            if (inL) this.crabDir = -1;
            if (inUp) this.takeoff(this.crabDir * 240, -480, L('咔嚓！被风车吹上天啦！', 'Snip! Blown airborne!'));
          } else {
            if (inUp) { this.vy -= (this.mode === 'ball' ? 2150 : 1580) * dt; this.vx += Math.sin(now * 9 + this.idx) * 24; }
            if (inDn) { this.vy += 1480 * dt; }
            if (inR) { this.vx += 1520 * dt; this.vy -= 200 * dt; }
            if (inL) { this.vx -= 1520 * dt; this.vy -= 200 * dt; }
          }
        }
      } else if (pr.kind === 'trampoline' && now > this.trampCd) {
        if (Math.abs(this.x - pr.x) < 54 && Math.abs(this.y - (pr.y - 6)) < 48 && this.vy >= -40) {
          this.trampCd = now + 0.45;
          pr.lastHit = now;
          drawProp(pr, true);
          const launchV = clamp(780 * pr.power, 720, 1220);
          if (this.mode === 'ball') {
            this.vy = -launchV;
            this.vx = clamp(this.vx * 1.12 + rand(-140, 140), -720, 720);
            this.ballUntil = Math.max(this.ballUntil, now + 3.8);
          } else {
            this.takeoff(clamp(this.vx * 1.15 || rand(-240, 240), -640, 640), -launchV);
            if (this.form === 'plane' && pr.power > 1.1) this.startLoop(this.vx >= 0 ? 1 : -1, false);
          }
          spawnBurst('stars', pr.x, pr.y - 16, { stamp: isComic() ? L('弹射!', 'BOING!') : '' });
          showTip(pr.x, pr.y - 50, pr.power > 1.1 ? L('超级折纸弹簧！一飞冲天！', 'SUPER BOING! Sky-high launch!') : L('Duang！弹簧跳板高弹起飞！', 'Boing! Trampoline launch!'), 1.6);
        }
      } else if (pr.kind === 'ring' && now > this.ringCd) {
        if (Math.hypot(this.x - pr.x, this.y - (pr.y + 10)) < 42) {
          this.ringCd = now + 0.85;
          const bonus = (this.form === 'shuriken' || this.form === 'dragon') ? 2 : 1;
          pr.combo = (now - pr.lastHit < 8.0) ? pr.combo + bonus : bonus;
          pr.lastHit = now;
          stats.ringScore += pr.combo * 10;
          stats.bestCombo = Math.max(stats.bestCombo, pr.combo);
          markStats();
          drawProp(pr, true);
          spawnBurst('stars', pr.x, pr.y + 10, { stamp: isComic() ? `x${pr.combo}!` : '' });
          showTip(pr.x, pr.y - 46, this.form === 'dragon' ? L(`游龙穿环！双倍连击 x${pr.combo}`, `Dragon hoop dash! x${pr.combo}`) : L(`完美穿环！连击 x${pr.combo}`, `Bullseye! Combo x${pr.combo}`), 2.0);
          if (on('capy', '1')) {
            const ringMsg = { t: 'ring_bullseye', x: Math.round(pr.x), y: Math.round(pr.y), combo: pr.combo, ball: this.mode === 'ball' };
            sendPeer('capybara', ringMsg);
            broadcastGenericPeers(ringMsg);
          }
          if (panelOpen) drawPanel();
        }
      } else if (pr.kind === 'balloon' && now >= pr.respawnAt && now > this.ringCd) {
        if (Math.hypot(this.x - pr.x, this.y - (pr.y + 4)) < 46) {
          this.ringCd = now + 0.65;
          const bonus = (this.form === 'shuriken' || this.form === 'rocket' || this.form === 'dragon') ? 2 : 1;
          pr.combo += bonus;
          pr.lastHit = now;
          stats.ringScore += 15 * bonus;
          stats.bestCombo = Math.max(stats.bestCombo, pr.combo);
          markStats();
          spawnBurst('firework', pr.x, pr.y, { stamp: isComic() ? L('爆星!', 'POP!') : '' });
          showTip(pr.x, pr.y - 46, L(`击破折纸热气球！累计 ★${pr.combo}`, `Origami Balloon popped! ★${pr.combo}`), 1.9);
          setLayer(pr.slot, null);
          pr.respawnAt = now + 1.4;
          pr.x = clamp(rand(space.w * 0.16, space.w * 0.84), 80, space.w - 80);
          pr.baseY = clamp(rand(barTop(space) + 100, floorY(space) - 170), barTop(space) + 95, floorY(space) - 150);
          pr.y = pr.baseY;
          pr.lastKey = '';
          if (panelOpen) drawPanel();
        }
      } else if (pr.kind === 'portal' && now > this.portalCd) {
        if (Math.hypot(this.x - pr.x, this.y - pr.y) < 42) {
          this.portalCd = now + 1.15;
          spawnBurst('warp', pr.x, pr.y);
          const outX = pr.x < space.w * 0.5 ? space.w - 90 : 90;
          const outY = clamp(space.h - pr.y, barTop(space) + 84, floorY(space) - 104);
          const dirX = outX > space.w * 0.5 ? -1 : 1;
          const boost = clamp(Math.hypot(this.vx, this.vy) * 1.4, 780, MODEL_SPEC[this.model].maxV);
          this.x = outX; this.y = outY;
          this.vx = dirX * boost * 0.94;
          this.vy = rand(-200, 120);
          this.ang = Math.atan2(this.vy, this.vx);
          this.trail.length = 0;
          this.dragonTrail.length = 0;
          this.dragonSpine.length = 0;
          if (isAutoMorph() && this.mode !== 'ball') {
            const nextF = any(['dragon', 'butterfly', 'crane', 'shuriken', 'rocket', 'plane']);
            this.morphTo(nextF, {
              vx: this.vx, vy: this.vy, silent: true,
              tempUntil: formPref() === 'plane' && nextF !== 'plane' ? now + 12 : 0,
              revertForm: formPref() === 'plane' ? 'plane' : '',
            });
          }
          spawnBurst('warp', outX, outY, { stamp: isComic() ? L('跃迁!', 'WARP!') : '' });
          showTip(outX, outY - 28, L(`折纸漩涡跃迁！${FORM_LABEL[this.form]()}喷出！`, `Vortex warp! ${FORM_LABEL[this.form]()} launch!`), 1.9);
          if (isChaos() && ['plane', 'shuriken', 'rocket', 'dragon'].includes(this.form)) {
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
      if (winId !== 'screen') {
        if (this.onFire || this.form === 'rocket') {
          // 过载火折纸 / 穿云火箭终结技：直接把目标应用窗口「轰塌」收进 Dock！
          hitAppWindow(winId, 'collapse', this.vx, this.vy);
        } else if (spd > 1450) {
          safeShakeWindow(winId, this.vx, this.vy, 1.25, 'unmax');
        } else {
          safeShakeWindow(winId, this.vx, this.vy, 1.05, 'shove');
        }
        if (Math.random() < 0.55) {
          addScar(winId, ix + rand(-26, 26), iy + rand(-18, 18), 0.7, false, Math.random() < 0.65 ? 'tape' : 'bite');
        }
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

    if (heavy && winId !== 'screen' && spd >= 420 && canChaosHit) {
      this.chaosHitCd = now + 0.85;
      if (this.onFire || this.form === 'rocket') hitAppWindow(winId, 'collapse', this.vx, this.vy);
      else if (this.form === 'shuriken' && hitKind === 'win_side') hitAppWindow(winId, 'squeeze', nx * 38, 22);
      else safeShakeWindow(winId, this.vx, this.vy, 1.0, 'shove');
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
        spawnBurst('impact', ix, iy, { ammo: 'slash' });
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
        if (heavy && winId !== 'screen') safeShakeWindow(winId, this.vx, this.vy, 1.15, 'unmax');
      }
      if (canFx) { this.impactFxCd = now + 0.45; spawnBurst('pierce', ix, iy, { fire: this.onFire, ammo }); }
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
        spawnBurst(this.form === 'rocket' ? 'firework' : 'impact', ix, iy, { fire: this.onFire || this.form === 'rocket', ammo });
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
    } else if (spd >= 520 && canFx) {
      this.impactFxCd = now + 0.45;
      spawnBurst('impact', ix, iy, { fire: this.onFire, ammo });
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

    const lowWin = findLowPushableWindow();
    const lowEntry = lowWin ? winField.byId.get(lowWin.id) : null;
    const botSeg = lowEntry?.visBotSegs?.slice().sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] ?? null;
    if (lowWin && botSeg) {
      const frogs = planes.filter(o => o.form === 'frog' && o.mode !== 'respawn' && o.mode !== 'aim');
      const rank = Math.max(0, frogs.indexOf(this));
      const spanL = Math.max(56, botSeg[0] + 22);
      const spanR = Math.min(space.w - 56, botSeg[1] - 22);
      const slotX = spanR > spanL
        ? clamp(spanL + (spanR - spanL) * ((rank + 0.8) / (frogs.length + 0.6)), spanL, spanR)
        : clamp((botSeg[0] + botSeg[1]) * 0.5, 56, space.w - 56);
      const onBottomBand = this.y >= Math.min(lowWin.y + lowWin.h - 40, floor - 140);
      const underWinX = this.x >= botSeg[0] + 6 && this.x <= botSeg[1] - 6;
      if (!onBottomBand) {
        if (this.perch?.kind === 'win') {
          this.ignoreWinId = this.perch.id;
          this.ignoreWinUntil = now + 0.9;
        }
        const dx = slotX - this.x;
        this.frogFace = dx >= 0 ? 1 : -1;
        this.mode = 'glide'; this.perch = null; this.heaveWinId = lowWin.id;
        this.vx = clamp(dx * 1.25, -480, 480);
        this.vy = -260;
        this.ang = Math.atan2(this.vy, this.vx);
        this.lastKey = '';
        this.notifyFrogLeap();
        return;
      }
      if (!underWinX || Math.abs(this.x - slotX) > 105) {
        const dx = slotX - this.x;
        this.frogFace = dx >= 0 ? 1 : -1;
        this.mode = 'glide'; this.perch = null; this.heaveWinId = lowWin.id;
        this.vx = clamp(dx * 1.65, -520, 520);
        this.vy = -rand(460, 580);
      } else {
        this.frogFace = slotX >= this.x ? 1 : -1;
        this.mode = 'glide'; this.perch = null; this.heaveWinId = lowWin.id;
        this.vx = clamp((slotX - this.x) * 1.8, -140, 140);
        this.vy = -rand(720, 880);
        frogs.forEach((ally, idx) => {
          if (ally !== this && ally.mode === 'perch' && Math.abs(ally.x - lowWin.x - lowWin.w * 0.5) < lowWin.w * 0.55) {
            ally.frogJumpAt = Math.min(ally.frogJumpAt, now + 0.08 + idx * 0.06);
          }
        });
      }
      this.ang = Math.atan2(this.vy, this.vx);
      this.lastKey = '';
      this.notifyFrogLeap();
      return;
    }
    this.heaveWinId = null;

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
    const dx = targetX - this.x;
    this.frogFace = dx >= 0 ? 1 : -1;
    this.mode = 'glide';
    this.perch = null;
    this.vx = clamp(dx * 1.45, -520, 520);
    if (Math.abs(this.vx) < 130) this.vx = this.frogFace * rand(180, 280);
    this.vy = -clamp(Math.max(460, Math.abs(targetY - this.y) * 2.2 + 320), 460, 820);
    this.ang = Math.atan2(this.vy, this.vx);
    this.lastKey = '';
    this.notifyFrogLeap();
  }

  rocketFirework() {
    if (formPref() === 'rocket') {
      showTip(this.x, this.y - 26, L('高空折纸礼花绽放！稍等折出下一枚火箭…', 'Origami firework! Folding next rocket…'), 2.1);
      this.destroyAndRespawn('firework', L('礼花!', 'BOOM!'), 2.6, 3.6);
    } else {
      spawnBurst('firework', this.x, this.y, { stamp: isComic() ? L('礼花!', 'BOOM!') : '' });
      this.morphTo(this.revertForm || 'plane', { vx: rand(-320, 320), vy: -140, silent: true });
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
      if (panelOpen) {
        cancelAimHold(this, false);
        return motionMs();
      }
      if (d.kind === 'frog_press') {
        const ch = frogPressCharge(this);
        this.frogFace = ch.dir;
        drawFrogCharge(this);
        this.draw(true);
      } else if (d.kind === 'spin_charge') {
        const pct = clamp((now - d.startT) / 0.95, 0.08, 1);
        this.shurikenSpin = 420 + pct * 2100;
        drawShurikenCharge(this);
        this.draw(true);
      } else if (d.kind === 'rocket_charge') {
        const pct = clamp((now - d.startT) / 0.95, 0.08, 1);
        this.ang = d.aimAng ?? (-Math.PI / 2);
        if (pct > 0.72) this.onFire = true;
        drawRocketCharge(this);
        this.draw(true);
      } else if (d.kind === 'glove_carry') {
        clearAimLayer(this.slot);
        d.swingDeg = (d.swingDeg || 0) * Math.exp(-dt * 10);
        if (this.form === 'dragon') this.updateDragonSpine(dt);
        this.draw(this.form === 'dragon' || Math.abs(d.swingDeg) > 0.8);
      } else if (d.kind === 'plane' && d.slingshot) {
        drawAim(this);
      }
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

    // 混编模式下定时自然重折变换（仅在未互动、非戴帽的平稳巡航/停栖态触发）
    if (formPref() === 'party' && isAutoMorph() && now >= this.nextAutoMorphAt && this.mode !== 'ball' && this.mode !== 'loop' && this.perch?.kind !== 'capy' && this.perch?.kind !== 'capy_nose' && !(this.curT > 0 && now - this.curT < 2.2)) {
      this.nextAutoMorphAt = now + rand(32, 52);
      const used = new Set(planes.map(o => o.form));
      const grounded = this.mode === 'perch' || this.mode === 'sail' || this.mode === 'walk';
      const pool = grounded
        ? ['frog', 'boat', 'crab', 'plane', 'dragon', 'butterfly', 'crane']
        : ['plane', 'dragon', 'butterfly', 'crane', 'shuriken', 'rocket', 'frog'];
      const cands = pool.filter(f => f !== this.form && !used.has(f));
      const nextF = cands.length ? any(cands) : any(pool.filter(f => f !== this.form));
      const keepSpot = grounded && this.perch && (nextF === 'boat' || nextF === 'crab') ? { ...this.perch } : null;
      this.morphTo(nextF, { onSpot: keepSpot });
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

    // 折纸风帆船巡航态（支持点击拍水浪涌推进 + 船身阻尼纵摇 + 遇升起 Dock 乘浪登板）
    if (this.mode === 'sail' && this.form === 'boat') {
      const p = this.perch;
      let curL = half, curR = space.w - half, curY = floor - this.size * 0.26;
      if (p?.kind === 'dock') {
        if (!space.dock || space.dock.pos !== 0) {
          this.takeoff(this.boatDir * 190, -110);
          return motionMs();
        }
        curL = space.dock.x + half; curR = space.dock.x + space.dock.w - half; curY = space.dock.y - this.size * 0.24;
      } else if (p?.kind === 'win') {
        const entry = winField.byId.get(p.id);
        const wn = entry?.w ?? null;
        const wb = wn ? winPerchSpotAt(wn, entry.idx, half, this.x) : null;
        if (!wn || !wb) {
          this.passThroughUntil = now + 0.9;
          this.takeoff(this.boatDir * 220, 140);
          return motionMs(false);
        }
        curL = wb.l; curR = wb.r; curY = wn.y - this.size * 0.22;
      }
      const boosted = now < this.boatBoostUntil;
      const targetSpd = boosted ? 185 : 74;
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
      const totalVx = this.boatDir * this.boatSpd + this.boatWaveVel;
      if (Math.abs(totalVx) > 20) this.boatDir = totalVx >= 0 ? 1 : -1;
      this.x += totalVx * dt;
      this.y = curY;
      this.vx = totalVx; this.vy = 0;
      stats.distM += (Math.abs(totalVx) * dt) / 140;

      // 在屏幕底边航行时撞上已升起的底部 Dock 侧边 -> 乘浪跃上 Dock 甲板顶面巡航！
      if ((!p || p.kind === 'floor') && space.dock && space.dock.pos === 0 && this.x >= space.dock.x - 14 && this.x <= space.dock.x + space.dock.w + 14) {
        this.perch = { kind: 'dock', l: space.dock.x + half, r: space.dock.x + space.dock.w - half, y: space.dock.y - this.size * 0.24 };
        this.x = clamp(this.x, this.perch.l, this.perch.r);
        this.y = this.perch.y;
        this.boatRockAmp = Math.max(this.boatRockAmp, 12);
        spawnBurst('water_wave', this.x, space.dock.y, { dir: this.boatDir });
      }

      if (this.x <= curL || this.x >= curR) {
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
      this.draw(false);
      return motionMs(Math.abs(this.boatWaveVel) > 60 || this.boatRockAmp > 2);
    }

    // 折纸螃蟹横行巡逻态（支持左右戳击极速横冲 + 遇升起 Dock 登板 + 破坏模式咔嚓剪窗！）
    if (this.mode === 'walk' && this.form === 'crab') {
      const p = this.perch;
      let curL = half, curR = space.w - half, curY = floor - this.size * 0.28;
      if (p?.kind === 'dock') {
        if (!space.dock || space.dock.pos !== 0) {
          this.takeoff(this.crabDir * 160, -140);
          return motionMs();
        }
        curL = space.dock.x + half; curR = space.dock.x + space.dock.w - half; curY = space.dock.y - this.size * 0.24;
      } else if (p?.kind === 'win') {
        const entry = winField.byId.get(p.id);
        const wn = entry?.w ?? null;
        const wb = wn ? winPerchSpotAt(wn, entry.idx, half, this.x) : null;
        if (!wn || !wb) {
          this.passThroughUntil = now + 0.9;
          this.takeoff(this.crabDir * 200, 160);
          return motionMs(false);
        }
        curL = wb.l; curR = wb.r; curY = wn.y - this.size * 0.24;
        if (isChaos() && now >= this.crabSnipAt && now >= this.chaosHitCd) {
          this.crabSnipAt = now + rand(3.2, 5.5);
          this.chaosHitCd = now + 0.9;
          this.crabSnapUntil = now + 0.65;
          addScar(wn.id, this.x, wn.y + 4, 0.55, false, 'bite');
          if (isHeavyChaos()) hitAppWindow(wn.id, 'squeeze', this.crabDir * 44, 28);
          spawnBurst('confetti', this.x, wn.y);
        }
      }
      const snapping = now < this.crabSnapUntil;
      const dodging = now < this.crabDodgeUntil;
      if (Math.abs(this.crabBurstVel) > 6) this.crabBurstVel *= Math.exp(-dt * 2.8);
      else this.crabBurstVel = 0;
      const baseSpd = dodging ? 215 : (snapping ? 48 : 96);
      const totalVx = this.crabDir * baseSpd + this.crabBurstVel;
      this.x += totalVx * dt;
      this.y = curY;
      this.vx = totalVx; this.vy = 0;
      stats.distM += (Math.abs(totalVx) * dt) / 140;

      if ((!p || p.kind === 'floor') && space.dock && space.dock.pos === 0 && this.x >= space.dock.x - 10 && this.x <= space.dock.x + space.dock.w + 10) {
        this.perch = { kind: 'dock', l: space.dock.x + half, r: space.dock.x + space.dock.w - half, y: space.dock.y - this.size * 0.24 };
        this.x = clamp(this.x, this.perch.l, this.perch.r);
        this.y = this.perch.y;
        this.crabSnapUntil = now + 0.65;
      }

      if (isHeavyChaos() && (!p || p.kind !== 'win') && now >= this.crabSnipAt && now >= this.chaosHitCd) {
        for (const entry of winField.entries) {
          const wn = entry.w;
          if (!isFloatingAppWin(wn) || wn.y + wn.h < this.y - 75 || wn.y > this.y + 30) continue;
          const probeY = clamp(this.y - 16, wn.y + 14, wn.y + wn.h - 14);
          const nearL = Math.abs(this.x - wn.x) < 42 && this.crabDir > 0 && !!segContains(entry.visLeftSegs, probeY, 18);
          const nearR = Math.abs(this.x - (wn.x + wn.w)) < 42 && this.crabDir < 0 && !!segContains(entry.visRightSegs, probeY, 18);
          if (nearL || nearR) {
            this.crabSnipAt = now + rand(2.4, 3.8);
            this.chaosHitCd = now + 0.9;
            this.crabSnapUntil = now + 0.7;
            hitAppWindow(wn.id, 'shove', this.crabDir * 56, -18);
            addScar(wn.id, nearL ? wn.x + 8 : wn.x + wn.w - 8, Math.min(wn.y + wn.h - 14, this.y), 0.5, false, 'bite');
            spawnBurst('stars', this.x, this.y - 10);
            break;
          }
        }
      }

      if (this.x <= curL || this.x >= curR) {
        this.x = clamp(this.x, curL, curR);
        this.crabDir *= -1;
        this.crabBurstVel = -this.crabBurstVel * 0.4;
        if (Math.random() < 0.22 && p?.kind !== 'win') {
          this.takeoff(this.crabDir * rand(180, 280), -rand(440, 580));
          return motionMs();
        }
      }
      this.tryProps(dt);
      this.tryCapybaraLink(dt);
      this.draw(false);
      return motionMs(Math.abs(this.crabBurstVel) > 40);
    }

    // 停栖态（普通飞机 / 千纸鹤 / 跳跳蛙 / 折纸蝴蝶 / 将军帽）
    if (this.mode === 'perch') {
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
        if (this.frogChainJumps > 0 && now >= this.frogJumpAt) {
          this.frogChainJumps--;
          this.frogLeapNow(this.frogFace * rand(210, 340), -rand(620, 820));
          spawnBurst('stars', this.x, this.y);
          return motionMs(true);
        }
        if (now >= this.frogJumpAt) { this.frogLeapNow(); return motionMs(); }
        this.draw(false);
        return (this.frogJumpAt - now < 0.45) ? 60 : 320;
      }
      if (isRampage() && this.perch?.kind !== 'capy' && this.perch?.kind !== 'capy_nose' && now > this.perchUntil - 4) {
        this.takeoff(rand(-320, 320), -rand(260, 380));
        return motionMs();
      }
      if (now >= this.perchUntil) {
        this.takeoff((Math.random() < 0.5 ? 1 : -1) * rand(210, 360), -rand(180, 310));
        return motionMs();
      }
      this.draw(false);
      return this.perch?.kind === 'capy_nose' ? 220 : 680;
    }

    if (this.mode === 'ball') {
      if (now >= this.ballUntil) { this.unfoldFromBall(); return motionMs(); }
      this.vy += 1420 * dt;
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
            if (isHeavyChaos()) safeShakeWindow(w.id, this.vx, 220, 0.65);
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

    if (this.form === 'dragon') {
      // 折纸游龙「盘龙特技」或「舞龙戏珠」物理：大弧度惯性转向 + 点击安全半径盘龙绕珠 + 绝不吹风！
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
        const cross = this.vx * dy - this.vy * dx;
        if (Math.abs(cross) > 900) this.orbitSign = cross >= 0 ? 1 : -1;

        // 围绕鼠标保持 R_orb = 62px 盘旋（既像真实盘龙绕珠，又不会停在指针正下方挡住点击！）
        const R_orb = 62;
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

        const targetSpd = clamp(285 + d * 0.66 + cSpd * 0.34, 275, 760);
        let curSpd = Math.hypot(this.vx, this.vy) || 260;
        curSpd += (targetSpd - curSpd) * Math.min(1, dt * 4.4);
        this.vx = Math.cos(vAng) * curSpd;
        this.vy = Math.sin(vAng) * curSpd;

        if (cSpd > 1150 && d < 175 && now >= this.dragonPearlAt) {
          this.dragonPearlAt = now + 2.6;
          spawnBurst('stars', this.x + Math.cos(this.ang) * 24, this.y + Math.sin(this.ang) * 24);
        }
      } else {
        const targetSpd = 305;
        let spd = Math.hypot(this.vx, this.vy) || 1;
        const ux = this.vx / spd, uy = this.vy / spd;
        this.vx += ux * (targetSpd - spd) * 1.8 * dt;
        this.vy += uy * (targetSpd - spd) * 1.8 * dt;
        const wave = Math.sin(now * 5.0 + this.idx * 2.1) * 240;
        this.vx += (-uy * wave) * dt;
        this.vy += (ux * wave) * dt;
        const midY = top + (floor - top) * 0.50;
        this.vy += (midY - this.y) * 0.45 * dt;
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
            const dir = this.vx >= 0 ? 1 : -1;
            hitAppWindow(hitW.id, isFloatingAppWin(hitW) ? 'shove' : 'unmax', dir * 78, rand(-22, 22));
            addScar(hitW.id, clamp(this.x, hitW.x + 20, hitW.x + hitW.w - 20), clamp(this.y, hitW.y + 16, hitW.y + hitW.h - 16), 0.72, false, 'tape');
            spawnBurst('impact', this.x, this.y, { ammo: 'slash' });
          }
        }
      }
    } else if (this.form === 'butterfly') {
      // 折纸蝴蝶：点击安全偏置弹簧伴飞 + 轻盈扑翼浮沉（绝不吹粗暴风带）
      if (this.bfTarget && now - this.bfTarget.t < 1.1) {
        const tx = clamp(this.bfTarget.x + this.bfTarget.side * 46, 40, space.w - 40);
        const ty = clamp(this.bfTarget.y - 38, top + 40, floor - 40);
        const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
        this.vx += (dx * 4.2 - this.vx * 3.0) * dt;
        this.vy += (dy * 4.2 - this.vy * 3.0 + Math.sin(now * 8.5 + this.idx) * 48) * dt;
        if (d < 16) { this.vx *= 0.88; this.vy *= 0.88; }
      } else {
        this.bfTarget = null;
        const targetSpd = 155;
        let spd = Math.hypot(this.vx, this.vy) || 1;
        this.vx += ((this.vx / spd) * (targetSpd - spd) * 1.6 + Math.cos(now * 2.3 + this.idx) * 120) * dt;
        this.vy += ((this.vy / spd) * (targetSpd - spd) * 1.6 + Math.sin(now * 5.6 + this.idx) * 210 - (this.y - (top + (floor - top) * 0.50)) * 0.48) * dt;
      }
    } else if (this.form === 'crab') {
      // 折纸螃蟹腾空态：干脆落向最近桌面/Dock/窗口顶开始横行巡逻
      this.vy += 1180 * dt;
      this.vx *= Math.max(0.5, 1 - 0.3 * dt);
    } else if (this.form === 'crane') {
      const targetSpd = 215;
      let spd = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / spd, uy = this.vy / spd;
      this.vx += (ux * (targetSpd - spd) * 1.4) * dt;
      this.vy += (uy * (targetSpd - spd) * 1.4 + Math.sin(now * 3.8 + this.idx) * 165 - (this.y - (top + (floor - top) * 0.50)) * 0.55) * dt;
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
    } else if (this.form === 'shuriken') {
      this.vy += (this.ricochetsLeft > 0 ? 45 : 220) * dt;
      const dragK = this.ricochetsLeft > 0 ? 0.08 : 0.45;
      this.vx *= Math.max(0.5, 1 - dragK * dt);
      this.vy *= Math.max(0.5, 1 - dragK * dt);
      if (this.ricochetsLeft <= 0 && Math.hypot(this.vx, this.vy) < 340) {
        this.ricochetsLeft = 2;
        this.vx = (this.vx >= 0 ? 1 : -1) * 560;
        this.vy = -180;
      }
    } else if (this.form === 'boat') {
      this.vy += 760 * dt;
      this.vx *= Math.max(0.6, 1 - 0.35 * dt);
    } else if (this.form === 'rocket') {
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
      if (spd < spec.cruise && !this.onFire) {
        this.vx += ux * 140 * dt;
        this.vy += (uy * 60 - 12 * (1 - altT)) * dt;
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
                if (isHeavyChaos()) {
                  hitAppWindow(wid, Math.random() < 0.55 ? 'shove' : 'squeeze', rand(-64, 64), rand(24, 52));
                }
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
            addScar(wid, hx, hy, 0.55, false);
            if (isHeavyChaos()) safeShakeWindow(wid, 80, 180, 0.8);
            spawnBurst('impact', hx, hy);
          },
        });
      }
    }

    let spd = Math.hypot(this.vx, this.vy);
    const maxV = this.form === 'shuriken' ? 2850 : spec.maxV;
    if (spd > maxV) { this.vx = (this.vx / spd) * maxV; this.vy = (this.vy / spd) * maxV; spd = maxV; }
    if (spd > stats.maxSpd) { stats.maxSpd = spd; markStats(); }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    stats.distM += Math.hypot(this.x - prevX, this.y - prevY) / 140;
    if (Math.random() < 0.04) markStats();

    const targetAng = Math.atan2(this.vy, this.vx);
    let diff = wrapPi(targetAng - this.ang);
    this.ang = wrapPi(this.ang + diff * Math.min(1, dt * 15));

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

    this.tryProps(dt);
    if (this.tryCapybaraLink(dt)) return motionMs();

    // 四壁、顶栏、Dock、窗口边界碰撞与平台落脚
    if (this.x < half) { this.x = half; this.handleEdgeImpact('wall', 'screen', 6, this.y, 1, 0); }
    else if (this.x > space.w - half) { this.x = space.w - half; this.handleEdgeImpact('wall', 'screen', space.w - 6, this.y, -1, 0); }
    if (this.y < top + half) {
      const res = this.handleEdgeImpact('bar', 'screen', this.x, Math.max(6, top), 0, 1);
      if (res === 'pierce') this.y = top + half + 6;
      else if (res !== 'stuck') this.y = top + half;
      if (this.mode === 'glide') {
        this.vy = Math.max(this.vy, 175);
        if (Math.abs(this.vx) < 170) this.vx = (this.vx >= 0 ? 1 : -1) * 230;
        this.ang = Math.atan2(this.vy, this.vx);
      }
    } else if (this.y > floor - half && this.vy >= 0) {
      const wantLand = this.form === 'frog' || this.form === 'boat' || this.form === 'crab' || (spd < 420 && !this.onFire && !isRampage() && this.form !== 'shuriken' && this.form !== 'dragon' && Math.random() < 0.34);
      if (wantLand) {
        if (this.form === 'frog' && isChaos() && this.vy > 680) addScar('screen', this.x, floor - 8, 0.45, false);
        this.landOn({ kind: 'floor', x: this.x, y: floor - this.size * 0.26, l: half, r: space.w - half }, this.x);
        return (this.form === 'boat' || this.form === 'crab') ? motionMs() : 320;
      }
      this.y = floor - half;
      this.handleEdgeImpact('floor', 'screen', this.x, floor - 6, 0, -1);
    }

    if (this.mode === 'glide' && now >= this.passThroughUntil) {
      if (space.dock && space.dock.pos === 0 && this.x > space.dock.x + 12 && this.x < space.dock.x + space.dock.w - 12 && this.vy > 0 && prevY <= space.dock.y + 8 && this.y + half * 0.6 >= space.dock.y) {
        const wantLand = this.form === 'frog' || this.form === 'boat' || this.form === 'crab' || (spd < 440 && !this.onFire && !isRampage() && this.form !== 'shuriken' && this.form !== 'dragon' && Math.random() < 0.45);
        if (wantLand) {
          if (this.form === 'boat') spawnBurst('water_wave', this.x, space.dock.y, { dir: this.boatDir });
          this.landOn({ kind: 'dock', x: this.x, y: space.dock.y - this.size * 0.24, l: space.dock.x + half, r: space.dock.x + space.dock.w - half }, this.x);
          if (this.form === 'frog' && this.frogChainJumps > 0) this.frogJumpAt = now + 0.16;
          return (this.form === 'boat' || this.form === 'crab') ? motionMs() : 320;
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

      if (this.form === 'frog' && this.vy < -90 && isHeavyChaos() && now >= this.chaosHitCd) {
        const heaveEntry = this.heaveWinId ? winField.byId.get(this.heaveWinId) : null;
        const targetW = (heaveEntry && isFloatingAppWin(heaveEntry.w) && heaveEntry.visBotSegs.length ? heaveEntry.w : null) || findLowPushableWindow();
        const tEntry = targetW ? winField.byId.get(targetW.id) : null;
        if (targetW && tEntry && targetW.y > top + 96) {
          const winBot = clamp(targetW.y + targetW.h, top + 120, floor - 14);
          const hitX = !!segContains(tEntry.visBotSegs, this.x, 12);
          const hitBotEdge = prevY >= winBot - 18 && (this.y - half * 0.45) <= winBot + 24;
          const flushBottomHit = (targetW.y + targetW.h >= floor - 24) && this.y <= floor - 64 && this.y >= targetW.y + targetW.h * 0.45;
          if (hitX && (hitBotEdge || flushBottomHit)) {
            const allies = planes.filter(o => o.form === 'frog' && o.mode !== 'respawn' && Math.abs(o.x - this.x) < 360).length;
            const pushUp = clamp(34 + allies * 18, 48, 88);
            this.chaosHitCd = now + 0.72;
            this.heaveWinId = targetW.id;
            this.vy = Math.abs(this.vy) * 0.42 + 95;
            hitAppWindow(targetW.id, 'shove', rand(-6, 6), -pushUp);
            addScar(targetW.id, this.x, Math.min(targetW.y + targetW.h - 8, winBot), 0.52, false);
            if (now >= this.impactFxCd) {
              this.impactFxCd = now + 0.40;
              spawnBurst('stars', this.x, Math.min(targetW.y + targetW.h - 4, winBot));
            }
          }
        }
      }

      const minSideGap = Math.max(190, this.size * 2.2);
      const flyPerchMinY = top + (floor - top) * 0.42;
      const bounceTopMinY = top + Math.max(265, (floor - top) * 0.26);
      for (const entry of winField.entries) {
        const w = entry.w;
        if (this.ignoreWinId === w.id && now < this.ignoreWinUntil) continue;
        if (this.vy > 0 && prevY <= w.y + 8 && this.y + half * 0.6 >= w.y) {
          const wb = winPerchSpotAt(w, entry.idx, half, this.x);
          if (wb) {
            const groundKind = this.form === 'frog' || this.form === 'crab' || (this.form === 'boat' && w.w >= 300);
            const flyCanLand = !groundKind && this.form !== 'shuriken' && this.form !== 'dragon' && spd < 420 && !this.onFire && !isRampage() && w.y >= flyPerchMinY && now >= this.perchCd && Math.random() < 0.15;
            if (groundKind || flyCanLand) {
              if (this.form === 'frog' && isChaos() && this.vy > 640 && now >= this.chaosHitCd) {
                this.chaosHitCd = now + 0.85;
                addScar(w.id, this.x, w.y, 0.5, false);
                if (isHeavyChaos()) safeShakeWindow(w.id, 0, 220, 0.9, 'shove');
                if (now >= this.impactFxCd) { this.impactFxCd = now + 0.45; spawnBurst('impact', this.x, w.y, { ammo: ammoMode() }); }
              }
              this.landOn({ kind: 'win', id: w.id, x: this.x, y: w.y - this.size * 0.22, l: wb.l, r: wb.r }, this.x);
              return (this.form === 'boat' || this.form === 'crab') ? motionMs(false) : 360;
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
    return motionMs(dragonActive || spd > 460 || this.onFire || this.form === 'rocket' || this.form === 'shuriken');
  }

  updateDragonSpine(dt) {
    const sz = this.size;
    // 防断头/瞬移护栏：任何时候第 1 节龙身距龙头过远立即沿龙头朝向无痕重排！
    const detached = this.dragonSpine.length !== 4
      || Math.hypot(this.dragonSpine[0].x - this.x, this.dragonSpine[0].y - this.y) > sz * 1.25;
    if (detached) {
      this.dragonSpine = [];
      for (let k = 0; k < 4; k++) {
        const d = (k + 1) * (sz * 0.27);
        this.dragonSpine.push({
          x: this.x - Math.cos(this.ang) * d,
          y: this.y - Math.sin(this.ang) * d,
          ang: this.ang,
        });
      }
      return;
    }
    let px = this.x, py = this.y, pAng = this.ang;
    const spdK = clamp(Math.hypot(this.vx, this.vy) / 330, 0.55, 1.45);
    for (let k = 0; k < 4; k++) {
      const L = sz * (k === 3 ? 0.25 : 0.27);
      const j = this.dragonSpine[k];
      const perp = pAng + Math.PI * 0.5;
      const wave = Math.sin(now * 7.5 - (k + 1) * 0.95) * (sz * 0.085 * spdK) * dt * 6.5;
      j.x += Math.cos(perp) * wave;
      j.y += Math.sin(perp) * wave;

      let lAng = Math.atan2(j.y - py, j.x - px);
      const backAng = wrapPi(pAng + Math.PI);
      const rel = clamp(wrapPi(lAng - backAng), -0.68, 0.68);
      lAng = wrapPi(backAng + rel);
      j.x = px + Math.cos(lAng) * L;
      j.y = py + Math.sin(lAng) * L;
      j.ang = wrapPi(lAng + Math.PI);
      px = j.x; py = j.y; pAng = j.ang;
    }
  }

  pushTrail() {
    if (!isFxOn()) { this.trail.length = 0; return; }
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(this.x - last.x, this.y - last.y) >= 8) {
      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > 7) this.trail.shift();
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
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw: [`sprite 6 6 ${sz} ${sz} 8 6 ${MORPH.KABUTO} ${mf} 0`] });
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
        const fFile = isFrog || this.form === 'boat' || this.form === 'shuriken' ? mf : sheetFile();
        const fRows = fFile === mf ? 6 : 4;
        const fCell = isFrog ? MORPH.FROG_CROUCH : (this.form === 'boat' ? MORPH.BOAT_CALM : (this.form === 'shuriken' ? MORPH.SHURIKEN[0] : modelFrame(this.model, 'glide')));
        draw.push(`sprite ${n1(cw / 2 - pw / 2)} ${n1(ch / 2 + sz * 0.30 - ph * 0.85)} ${n1(pw)} ${n1(ph)} 8 ${fRows} ${fCell} ${fFile} 0`);
      }
      this.lastKey = key; this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: 0, draw });
      return;
    }

    // 特态 2：折纸游龙（单图层 5 节物理脊柱 IK 舞龙！宽画布不裁尾，位移跟满高刷，重绘节流 24ms 防断头）
    if (this.form === 'dragon' && this.mode !== 'ball' && !(this.mode === 'aim' && this.drag?.crumpledInHand)) {
      const sz = this.size;
      const cw = Math.min(320, Math.round(sz * 3.05)), ch = cw;
      const lx = +clamp(this.x - cw / 2, -sz * 0.9, space.w - cw + sz * 0.9).toFixed(1);
      const ly = +clamp(this.y - ch / 2, -sz * 0.9, space.h - ch + sz * 0.9).toFixed(1);
      const posStr = `${lx},${ly}`;
      const nearR = formNearRadius('dragon', this.mode, this.perch);
      if (this.dragonSpine.length !== 4 || Math.hypot(this.dragonSpine[0].x - this.x, this.dragonSpine[0].y - this.y) > sz * 1.25) {
        this.updateDragonSpine(0.016);
      }
      if (!force && now - this.dragonDrawAt < 0.024 && this.lastKey.startsWith(`dragon|${mf}|${sz}|${nearR}`)) {
        if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
        return;
      }
      this.dragonDrawAt = now;
      const headDeg = Math.round(degNorm((this.ang * 180) / Math.PI) / 4) * 4;
      const flipH = headDeg > 90 && headDeg < 270;
      const drawHeadDeg = flipH ? degNorm(headDeg - 180) : headDeg;
      const draw = [];
      const cx = this.x - lx, cy = this.y - ly;

      // 从龙尾 (k=3) 到龙身 (k=2,1,0) 再到龙头依次叠加
      const scales = [0.84, 0.76, 0.68, 0.62];
      for (let k = 3; k >= 0; k--) {
        const j = this.dragonSpine[k];
        const px = clamp(j.x - lx, 20, cw - 20);
        const py = clamp(j.y - ly, 20, ch - 20);
        const sd = degNorm((j.ang * 180) / Math.PI);
        const sFlip = sd > 90 && sd < 270;
        const sRot = sFlip ? degNorm(sd - 180) : sd;
        const sSz = Math.round(sz * scales[k]);
        const cell = k === 3 ? MORPH.DRAGON_TAIL : MORPH.DRAGON_BODY;
        draw.push(`sprite ${n1(px - sSz / 2)} ${n1(py - sSz / 2)} ${n1(sFlip ? -sSz : sSz)} ${n1(sSz)} 8 6 ${cell} ${mf} ${n1(sRot)}`);
      }
      const hSz = Math.round(sz * 0.94);
      draw.push(`sprite ${n1(cx - hSz / 2)} ${n1(cy - hSz / 2)} ${n1(flipH ? -hSz : hSz)} ${n1(hSz)} 8 6 ${MORPH.DRAGON_HEAD} ${mf} ${n1(drawHeadDeg)}`);
      const inGlove = this.mode === 'aim' && this.drag?.kind === 'glove_carry';
      if (inGlove) {
        const gCell = (now - this.drag.startT < 0.075) ? FX.GLOVE_OPEN : FX.GLOVE_PINCH;
        const gRot = Math.round(clamp((this.drag.swingDeg || 0) * 0.5, -14, 14));
        draw.push(`sprite ${n1(cx - 29)} ${n1(cy - hSz * 0.14 - 52)} 64 64 8 4 ${gCell} ${FX_FILE} ${n1(degNorm(gRot))}`);
      }
      this.lastKey = `dragon|${mf}|${sz}|${nearR}|${headDeg}|${inGlove ? 1 : 0}`;
      this.lastPos = posStr;
      setLayer(this.slot, { x: lx, y: ly, w: cw, h: ch, hit: true, near: nearR, draw });
      return;
    }

    const sz = this.size;
    const inGlove = this.mode === 'aim' && this.drag?.kind === 'glove_carry';
    const pad = Math.round(sz * 0.42) + (inGlove ? 26 : 0);
    const isBoatSail = this.form === 'boat' && this.mode === 'sail';
    const isCrabWalk = this.form === 'crab' && this.mode === 'walk';
    const cw = isBoatSail ? Math.round(sz * 3.2) : (isCrabWalk ? Math.round(sz * 2.4) : Math.round(sz + pad * 2));
    const ch = Math.round(sz + pad * 2);
    const lx = +clamp(this.x - cw / 2, -pad, space.w - cw + pad).toFixed(1);
    const ly = +clamp(this.y - ch / 2, -pad, space.h - ch + pad).toFixed(1);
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
      file = mf; rows = 6;
      if (this.mode === 'perch') {
        idx = MORPH.BUTTERFLY_PERCH;
        flip = this.vx < 0;
        drawDeg = Math.round(Math.sin(now * 4.5 + this.idx) * 4);
      } else {
        idx = Math.floor(now * 8 + this.idx) % 2 ? MORPH.BUTTERFLY_OPEN : MORPH.BUTTERFLY_MID;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vx * 0.08, -22, 22));
      }
    } else if (this.form === 'crab') {
      file = mf; rows = 6;
      if (now < this.crabSnapUntil) {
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
      file = mf; rows = 6;
      if (this.mode === 'perch') {
        idx = MORPH.CRANE_PERCH;
        flip = Math.abs(this.ang) > Math.PI / 2;
      } else {
        const seq = [MORPH.CRANE_UP, MORPH.CRANE_MID, MORPH.CRANE_DOWN, MORPH.CRANE_MID];
        idx = seq[Math.floor(now * 7 + this.idx) % 4];
        deg = this.mode === 'aim' ? Math.round(degNorm((this.ang * 180) / Math.PI)) : Math.round(degNorm((this.ang * 180) / Math.PI) / 4) * 4;
        flip = !inGlove && deg > 90 && deg < 270;
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
      }
    } else if (this.form === 'frog') {
      file = mf; rows = 6;
      if (this.mode === 'aim' && this.drag?.kind === 'frog_press') {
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
        drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(clamp(this.vy * 0.03 * (flip ? -1 : 1), -20, 20));
      }
    } else if (this.form === 'shuriken') {
      file = mf; rows = 6;
      idx = MORPH.SHURIKEN[Math.floor(now * 10 + this.idx) % 2];
      const spinRate = (this.mode === 'aim' && this.drag?.kind === 'spin_charge') ? this.shurikenSpin : 720;
      drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : Math.round(degNorm(now * spinRate * (this.vx >= 0 ? 1 : -1)) / 12) * 12;
    } else if (this.form === 'boat') {
      file = mf; rows = 6;
      if (this.boatHasOrange) idx = MORPH.BOAT_ORANGE;
      else if (now < this.boatBoostUntil || Math.abs(this.boatWaveVel) > 60 || this.mode === 'glide') idx = MORPH.BOAT_SAIL;
      else idx = MORPH.BOAT_CALM;
      flip = (this.mode === 'sail' ? this.boatDir : this.vx) < 0;
      const waveTilt = this.boatRockAmp > 0.4 ? Math.sin(this.boatRockPhase) * this.boatRockAmp : Math.sin(now * 3.0 + this.idx) * 4;
      drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (this.mode === 'sail' ? Math.round(waveTilt) : 0);
    } else if (this.form === 'rocket') {
      file = mf; rows = 6;
      idx = (this.mode === 'glide' || this.onFire || (this.mode === 'aim' && this.drag?.kind === 'rocket_charge')) ? MORPH.ROCKET_BOOST : MORPH.ROCKET_CRUISE;
      deg = this.mode === 'aim' ? Math.round(degNorm((this.ang * 180) / Math.PI)) : Math.round(degNorm((this.ang * 180) / Math.PI) / 4) * 4;
      flip = !inGlove && deg > 90 && deg < 270;
      drawDeg = inGlove ? Math.round(this.drag.swingDeg || 0) : (flip ? degNorm(deg - 180) : deg);
    } else {
      file = sheetFile(); rows = 4;
      if (this.mode === 'stuck') {
        idx = modelFrame(this.model, 'stuck');
        const vib = Math.sin(now * 60) * 8 * Math.max(0, (this.stuckUntil - now) / 1.35);
        deg = Math.round(degNorm((this.stuckBaseAng * 180) / Math.PI + vib));
      } else if (this.mode === 'perch') {
        const flutter = Math.sin(now * 2.2 + this.idx * 1.7) > 0.74;
        idx = modelFrame(this.model, flutter ? 'flutter' : 'perch');
        deg = Math.abs(this.ang) > Math.PI / 2 ? 180 : 0;
      } else if (this.mode === 'aim') {
        const sling = this.drag?.kind === 'plane' && this.drag.slingshot;
        const pct = sling ? Math.round(clamp(Math.hypot(this.drag.anchorX - this.x, (this.drag.anchorY - 20) - this.y) / 195, 0, 1) * 20) / 20 : 0;
        idx = modelFrame(this.model, pct > 0.30 ? 'roll' : 'glide');
        deg = Math.round(degNorm((this.ang * 180) / Math.PI));
      } else if (this.mode === 'hover') {
        idx = modelFrame(this.model, Math.sin(now * 10) > 0 ? 'flutter' : 'glide');
        deg = Math.round(degNorm((this.ang * 180) / Math.PI) / 5) * 5;
      } else {
        let pose = 'glide';
        if (now < this.crumpleUntil) pose = 'crumple';
        else if (this.mode === 'loop') pose = 'roll';
        else if (this.vy < -210) pose = 'bankL';
        else if (this.vy > 240) pose = 'bankR';
        idx = modelFrame(this.model, pose);
        deg = Math.round(degNorm((this.ang * 180) / Math.PI) / 5) * 5;
      }
      flip = deg > 90 && deg < 270;
      drawDeg = flip ? degNorm(deg - 180) : deg;
    }

    const fxOn = isFxOn();
    const fireTick = (fxOn && this.onFire) ? Math.floor(now * 12) % 3 : 0;
    const hasTrail = fxOn && this.trail.length >= 2 && (this.onFire || this.mode === 'loop' || this.form === 'rocket' || Math.hypot(this.vx, this.vy) > 920);
    const trailSig = hasTrail ? Math.floor(now * 20) : 0;
    const waveSig = (fxOn && isBoatSail) ? Math.floor(now * 5) % 3 : 0;
    const bh = fxOn && isBoatSail && this.boatHover && (now - this.boatHover.t < 0.85) ? this.boatHover : null;
    const chv = fxOn && isCrabWalk && this.crabHover && (now - this.crabHover.t < 0.85) ? this.crabHover : null;
    const hoverSig = bh ? `b${Math.round((bh.x - lx) / 8)},${Math.round((bh.y - ly) / 8)}` : (chv ? `c${Math.round((chv.x - lx) / 8)},${Math.round((chv.y - ly) / 8)}` : '');
    const nearR = formNearRadius(this.form, this.mode, this.perch);
    const gloveSig = inGlove ? `g${now - this.drag.startT < 0.075 ? 0 : 1}_${Math.round(this.drag.swingDeg || 0)}` : '';
    const key = `${file}|${idx}|${flip ? 1 : 0}|${drawDeg}|${sz}|${cw}|${offY}|${gloveSig}|${fxOn ? 1 : 0}|${fireTick}|${hasTrail ? (now - this.trailDrawAt > 0.042 ? trailSig : 1) : 0}|${waveSig}|${hoverSig}|${nearR}`;

    if (!force && key === this.lastKey) {
      if (posStr !== this.lastPos) { this.lastPos = posStr; setLayer(this.slot, { x: lx, y: ly }); }
      return;
    }

    const draw = [];
    const cx = this.x - lx, cy = this.y - ly;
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

    const drawW = flip ? -sz : sz;
    draw.push(`sprite ${n1(cx - sz / 2)} ${n1(cy - sz / 2 + offY)} ${n1(drawW)} ${n1(sz)} 8 ${rows} ${idx} ${file} ${n1(degNorm(drawDeg))}`);

    if (fxOn && this.onFire && this.form !== 'rocket') {
      draw.push(`sprite ${n1(cx - Math.cos(this.ang) * (sz * 0.34) - 12)} ${n1(cy - Math.sin(this.ang) * (sz * 0.34) - 12)} 24 24 8 4 ${FX.FLAME} ${FX_FILE} ${n1(degNorm(deg + 90))}`);
    }
    if (inGlove) {
      const gCell = (now - this.drag.startT < 0.075) ? FX.GLOVE_OPEN : FX.GLOVE_PINCH;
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

// ---------- 机群与编队特技动作 ----------
function syncFleet(syncForm = false) {
  const n = planeCount();
  while (planes.length > n) planes.pop().gone();
  while (planes.length < n) {
    const p = new Plane(planes.length);
    if (space) {
      p.x = clamp(space.w * (0.26 + planes.length * 0.16), 90, space.w - 90);
      p.y = barTop(space) + 125 + planes.length * 42;
    }
    planes.push(p);
  }
  for (const p of planes) p.syncAppearance(syncForm);
}

function blowCrossWind() {
  if (!space || space.full) return;
  const dir = Math.random() < 0.5 ? 1 : -1;
  spawnBurst('wind', space.w * 0.34, space.h * 0.40, { dir });
  spawnBurst('wind', space.w * 0.66, space.h * 0.55, { dir });
  for (const p of planes) {
    if (p.mode === 'respawn' || p.mode === 'aim') continue;
    if (p.mode === 'flat') { p.unfoldFromFlatPaper(); continue; }
    if (p.form === 'dragon') {
      // 游龙逆风昂首腾云，绝不被狼狈吹飞！
      p.takeoff(-dir * 340, -260);
      p.dragonStuntUntil = now + 1.4;
      p.dragonStuntCenter = { x: clamp(p.x, 180, space.w - 180), y: clamp(p.y - 80, barTop(space) + 160, floorY(space) - 180) };
      p.dragonStuntDir = dir;
    } else if (p.form === 'boat' && p.mode === 'sail') {
      p.boatDir = dir; p.boatBoostUntil = now + 2.8; p.boatWaveVel = dir * 420; p.boatRockAmp = 12;
      spawnBurst('water_wave', p.x - dir * 32, p.y + p.size * 0.24, { dir });
    } else if (p.form === 'crab' && p.mode === 'walk') {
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
    const dir = i % 2 ? -1 : 1;
    // 不跨屏瞬移宠物，各形态从当前位置就地施展招牌特技（彻底杜绝舞龙断头鬼畜！）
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
    } else {
      p.ang = dir > 0 ? 0 : Math.PI;
      p.startLoop(dir, false);
    }
  });
  wake();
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
  for (const pr of props) {
    drawProp(pr, false);
    if (pr.kind === 'fan') propWait = Math.min(propWait, 95);
    else if (pr.kind === 'portal') {
      propWait = Math.min(propWait, 92);
      // 重度应用破坏下：折纸漩涡周期性产生引力牵引附近真正可见的浮动窗口！
      if (isHeavyChaos() && now >= (pr.pullCd || 0) && winField.entries.length) {
        pr.pullCd = now + 0.95;
        let best = null, bestD = 380;
        for (const entry of winField.entries) {
          const w = entry.w;
          if (!isFloatingAppWin(w)) continue;
          const cx = w.x + w.w * 0.5, cy = w.y + w.h * 0.5;
          if (frontWinAt(cx, cy)?.id !== w.id && !entry.visTopSegs.length) continue;
          const d = Math.hypot(pr.x - cx, pr.y - cy);
          if (d > 44 && d < bestD) { bestD = d; best = { id: w.id, dx: pr.x - cx, dy: pr.y - cy, d }; }
        }
        if (best) hitAppWindow(best.id, 'pull', (best.dx / best.d) * 24, (best.dy / best.d) * 18);
      }
    }
    else if (pr.kind === 'balloon') propWait = Math.min(propWait, now < pr.respawnAt ? 140 : 48);
    else if (now - pr.lastHit < 0.60) propWait = Math.min(propWait, 80);
  }

  let minWait = 900;
  let highAct = fxBursts.length > 0;
  for (const p of planes) {
    if (p.mode === 'aim' || p.mode === 'loop' || p.onFire || p.form === 'rocket' || p.form === 'shuriken' || (p.form === 'dragon' && p.curT > 0 && now - p.curT < 0.55)) highAct = true;
    minWait = Math.min(minWait, p.tick(dt));
  }
  const fxWait = stepFx(dt);
  const wait = clamp(Math.min(minWait, fxWait, propWait, scarWait), motionMs(highAct), 1000);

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
  clearTimeout(menuResetTimer);
  menuResetTimer = setTimeout(() => {
    if (menuCtx.slot === fromSlot) {
      menuCtx = { kind: 'bar', slot: '' };
      refreshMenu();
    }
  }, 260);
}

// ---------- 图层鼠标事件（小部件滚轮秒切 + 免点击滑流/旋风/指针互动 + 1:1 挥甩 + 折纸弹弓） ----------
desk.on('layer', e => {
  if (!space || space.full) return;
  now = time();

  // 1. 折纸桌面小部件交互（风车/跳板直接滚滚轮或单击速切，免右键！）
  const pr = props.find(k => k.slot === e.name);
  if (pr) {
    if (e.type === 'enter' || (e.type === 'down' && e.button === 1)) {
      setMenuContext('prop', pr.slot);
      if (e.button === 1) return;
    } else if (e.type === 'leave') {
      scheduleMenuReset(pr.slot);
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
      pr.drag = { dx: pr.x - e.x, dy: pr.y - e.y, sx: e.x, sy: e.y, moved: false };
    } else if (e.type === 'move' && pr.drag) {
      if (Math.hypot(e.x - pr.drag.sx, e.y - pr.drag.sy) > 6) pr.drag.moved = true;
      pr.x = clamp(e.x + pr.drag.dx, 54, space.w - 54);
      pr.y = clamp(e.y + pr.drag.dy, barTop(space) + 54, floorY(space) - 54);
      pr.baseY = pr.y;
      drawProp(pr, true);
    } else if (e.type === 'up') {
      const wasClick = pr.drag && !pr.drag.moved;
      const wasMoved = pr.drag && pr.drag.moved;
      pr.drag = null;
      if (wasClick && pr.kind === 'fan') {
        stepFanDir(pr, 1);
      } else if (wasClick && pr.kind === 'trampoline') {
        pr.power = pr.power > 1.1 ? 1.0 : 1.48;
        pr.lastKey = ''; drawProp(pr, true);
        showTip(pr.x, pr.y - 48, pr.power > 1.1 ? L('跳板切换为：超级冲天弹力！', 'Trampoline: SUPER bounce!') : L('跳板切换为：标准柔和弹力', 'Trampoline: Standard bounce'), 1.6);
        refreshMenu();
      } else if (wasMoved && pr.kind === 'fan') {
        notifyCapyFan();
      }
    }
    return;
  }

  // 2. 九大折纸宠物交互
  const p = planes.find(k => k.slot === e.name);
  if (!p || p.mode === 'respawn') return;

  if (e.type === 'down' && e.button === 1) {
    cancelAllAimHolds(false);
    setMenuContext('pet', p.slot);
    return;
  }

  // 宿主仅在 !l.down 时才发送 enter，因此 aim 态收到 enter 表明鼠标捕获已丢失 -> 立刻自愈收弓（不销毁图层）
  if (e.type === 'enter') {
    if (p.mode === 'aim') cancelAimHold(p, false);
    setMenuContext('pet', p.slot);
    if (mousePlayMode() === 'lively' && p.mode !== 'aim' && p.perch?.kind !== 'capy' && now > p.enterCd) {
      p.enterCd = now + 2.8;
      if (p.form === 'frog') {
        p.frogFace = (e.x >= p.x ? -1 : 1);
        p.takeoff(p.frogFace * rand(200, 320), -rand(480, 620));
        spawnBurst('stars', e.x, e.y);
        wake();
      } else if (p.form === 'crab') {
        p.crabSnapUntil = now + 0.85;
        p.crabDir = e.x >= p.x ? -1 : 1;
        p.draw(true); wake();
      }
    }
    return;
  }
  if (e.type === 'leave') {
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
    p.morphTo(nextForm, { keepHold: wasHolding, holdX: e.x ?? p.x, holdY: e.y ?? p.y });
    wake(); return;
  }

  // 按九大折纸形态物理特性定制的免点击鼠标互动（游龙舞龙戏珠绝不吹风；蝴蝶弹簧伴飞；青蛙蓄力蹲伏；螃蟹横行急闪；手里剑弹反加速；帆船顺风鼓帆；纸飞机气动滑流/热气流旋风）
  if (e.type === 'near') {
    if (p.mode === 'aim') {
      if (p.drag && now - p.drag.startT > 0.45) cancelAimHold(p, false);
      return;
    }
    const mMode = mousePlayMode();
    if (mMode === 'off') return;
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

    // 1) 折纸游龙：纯物理「舞龙戏珠 / 盘龙绕珠」，绝不触发吹风或旋风吹飞！
    if (p.form === 'dragon') {
      wake();
      return;
    }

    // 2) 折纸蝴蝶：轻盈偏置弹簧伴飞，快扫时轻盈上浮扬星（绝不吹粗暴风带）
    if (p.form === 'butterfly') {
      if (p.mode === 'glide' && distToPet < (lively ? 175 : 130)) {
        p.bfTarget = { x: e.x, y: e.y, t: now, side: p.x >= e.x ? 1 : -1 };
        if (mSpd > 1150 && distToPet < 95 && now > p.windCd) {
          p.windCd = now + 2.2;
          p.vy -= 230;
          p.vx += clamp(p.curVx * 0.18, -220, 220);
          spawnBurst('stars', p.x, p.y);
        }
        wake();
      }
      return;
    }

    // 3) 蓄力跳跳蛙：靠近压低身体蓄力蹲伏，贴身轻戳或快扫才借力起跳（绝不吹风）
    if (p.form === 'frog') {
      if (p.mode === 'perch' && distToPet < (lively ? 96 : 76)) {
        p.frogCrouchUntil = now + 0.55;
        p.frogFace = e.x >= p.x ? -1 : 1;
        p.draw(false);
        if ((distToPet < 44 || mSpd > (lively ? 950 : 1280)) && now > p.windCd) {
          p.windCd = now + 1.8;
          p.takeoff(p.frogFace * rand(220, 340), -rand(500, 660));
          spawnBurst('stars', p.x, p.y);
          wake();
        }
      }
      return;
    }

    // 4) 折纸螃蟹：靠近记录左右侧地面感应点并举钳警觉，不吹上天
    if (p.form === 'crab') {
      if (p.mode === 'walk') {
        const sideDist = Math.abs(e.x - p.x);
        if (sideDist >= 16 && sideDist < p.size * 1.15 && Math.abs(e.y - p.y) < p.size * 0.65) {
          p.crabHover = { x: e.x, y: e.y, t: now };
          p.draw(false);
        } else if (p.crabHover) {
          p.crabHover = null;
          p.draw(false);
        }
        if (distToPet < (lively ? 92 : 68) && mSpd > 620) {
          p.crabSnapUntil = now + 0.7;
          p.crabDodgeUntil = now + 0.85;
          p.crabDir = e.x >= p.x ? -1 : 1;
          wake();
        }
      }
      return;
    }

    // 5) 旋风手里剑：贴身快划可「弹反偏转加速」刷新弹射次数（绝不吹风）
    if (p.form === 'shuriken') {
      if (mSpd > (lively ? 980 : 1280) && distToPet < 96 && now > p.windCd) {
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

    // 6) 风帆船：悬停船左侧或右侧水面时显示柔和涟漪感应圈（点击即可拍浪推船！），快划水面同步造浪推进
    if (p.form === 'boat') {
      if (p.mode === 'sail') {
        const sideDist = Math.abs(e.x - p.x);
        if (sideDist >= 18 && sideDist < p.size * 1.52 && Math.abs(e.y - p.y) < p.size * 0.68) {
          p.boatHover = { x: e.x, y: e.y, t: now };
          p.draw(false);
        } else if (p.boatHover) {
          p.boatHover = null;
          p.draw(false);
        }
        if (Math.abs(p.curVx) > (lively ? 720 : 1040) && distToPet < 120 && now > p.windCd) {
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

    // 7) 穿云纸火箭：微调推力矢向跟随快移指针，不吹风
    if (p.form === 'rocket') {
      if (p.mode === 'glide' && mSpd > 650 && distToPet < 120) {
        p.vx += clamp(p.curVx * 0.12, -180, 180);
        wake();
      }
      return;
    }

    // 8) 纸飞机 & 千纸鹤：气动尾流推力与刻意绕圈热气流旋风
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
    // 点击被踩扁的薄纸片 -> 立刻触发折纸动作弹起复原！
    if (p.mode === 'flat') {
      p.flatUntil = Math.min(p.flatUntil, now + 0.95);
      wake(); return;
    }
    // 小船巡航态：点击小船左侧或右侧水面（距离船心 > 18px）直接拍水荡起大水波推船冲浪！
    if (p.form === 'boat' && p.mode === 'sail' && Math.abs(e.x - p.x) > 18) {
      p.splashBoatWave(e.x, e.y);
      wake(); return;
    }
    // 螃蟹行走态：点击螃蟹左侧或右侧（距离 > 20px）直接惊吓亮钳反向极速横冲！
    if (p.form === 'crab' && p.mode === 'walk' && Math.abs(e.x - p.x) > 20) {
      p.pokeCrabSide(e.x);
      wake(); return;
    }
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
    if (Math.abs(stepX) > 4) {
      if (d.lastDx && Math.sign(stepX) !== Math.sign(d.lastDx)) d.reversals++;
      d.lastDx = stepX;
    }
    d.path.push({ x: e.x, y: e.y, t: now });
    if (d.path.length > 14) d.path.shift();

    // 在手里来回快搓 -> 揉成弹力纸团彩蛋
    if (!d.crumpledInHand && d.kind !== 'frog_press' && d.reversals >= 2 && d.travel >= 95 && Math.hypot(e.x - d.startX, e.y - d.startY) < 82) {
      d.crumpledInHand = true;
      d.slingshot = false;
      clearAimLayer(p.slot);
      spawnBurst('confetti', e.x, e.y, { stamp: isComic() ? L('揉团!', 'BALL!') : '' });
    }
    if (d.crumpledInHand) {
      p.x = e.x; p.y = e.y;
      p.draw(true);
      return;
    }

    // 1) 青蛙原地按压蓄力跳：微移调整朝向/跳距，拖离 >= 48px 无缝切 QQ 农场同层白手套拎走！
    if (d.kind === 'frog_press') {
      if (Math.hypot(e.x - d.startX, e.y - d.startY) >= 48) {
        d.kind = 'glove_carry';
        clearAimLayer(p.slot);
        p.x = e.x; p.y = e.y;
        p.draw(true);
        return;
      }
      const ch = frogPressCharge(p);
      p.frogFace = ch.dir;
      drawFrogCharge(p);
      p.draw(true);
      return;
    }

    // 2) 小船 / 螃蟹按住身体拖动 >= 8px -> QQ 农场同层白手套捏起移位！
    if (d.kind === 'boat_or_crab_wait') {
      if (Math.hypot(e.x - d.startX, e.y - d.startY) >= 8) {
        d.kind = 'glove_carry';
        clearAimLayer(p.slot);
        p.x = e.x; p.y = e.y;
        p.draw(true);
      }
      return;
    }

    // 3) 旋风手里剑指尖蓄转 / 纸火箭点火蓄压：原地微移瞄准，拖离 >= 48px 切 QQ 农场同层白手套拎换发射点！
    if (d.kind === 'spin_charge' || d.kind === 'rocket_charge') {
      const dist0 = Math.hypot(e.x - d.startX, e.y - d.startY);
      if (dist0 >= 48) {
        d.kind = 'glove_carry';
        clearAimLayer(p.slot);
        p.onFire = false;
        p.x = e.x; p.y = e.y;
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

    // 4) QQ 农场白色小手套同层零延迟捏住任意非弹弓模型拖放至任意位置！
    if (d.kind === 'glove_carry') {
      clearAimLayer(p.slot);
      p.x = clamp(e.x, 28, space.w - 28);
      p.y = clamp(e.y, barTop(space) + 28, floorY(space) - 20);
      if (stepD >= 3 && p.form === 'dragon') {
        p.ang = wrapPi(p.ang + wrapPi(Math.atan2(stepY, stepX) - p.ang) * 0.45);
        p.updateDragonSpine(stepDt);
      }
      if (p.form === 'crab') p.crabSnapUntil = now + 0.35;
      p.draw(true);
      return;
    }

    // 5) 经典纸飞机：唯一使用「愤怒的小鸟同款木质弹弓」或顺手挥甩！
    const tm = throwMode();
    if (tm === 'hybrid' && !d.slingshot) {
      const pullD = Math.hypot(d.anchorX - e.x, (d.anchorY - 20) - e.y);
      const recentV = stepD / stepDt;
      if (pullD >= 30 && (now - d.startT >= 0.20 || recentV < 260)) d.slingshot = true;
    }
    if (d.slingshot) {
      const forkY = d.anchorY - 20;
      const rx = e.x - d.anchorX, ry = e.y - forkY, r = Math.hypot(rx, ry);
      const cl = Math.min(r, 195);
      p.x = r > 1 ? d.anchorX + (rx / r) * cl : e.x;
      p.y = r > 1 ? forkY + (ry / r) * cl : e.y;
      if (cl >= 12) p.ang = Math.atan2(forkY - p.y, d.anchorX - p.x);
      p.draw(true);
      drawAim(p);
    } else {
      p.x = e.x; p.y = e.y;
      if (stepD >= 3) p.ang = Math.atan2(stepY, stepX);
      p.draw(true);
    }
    return;
  }

  // 系统打断/截图抢占捕获（cancel）：安静收起弹弓/手套，绝不误发射也不卡死！
  if (e.type === 'cancel') {
    cancelAimHold(p, false);
    wake(); return;
  }

  if (e.type === 'up') {
    const d = p.drag;
    p.drag = null;
    clearAimLayer(p.slot);
    if (!d || p.mode !== 'aim') return;

    const held = now - d.startT;
    const endX = Number.isFinite(e.x) ? e.x : p.x;
    const endY = Number.isFinite(e.y) ? e.y : p.y;
    const netDist = Math.hypot(endX - d.startX, endY - d.startY);
    const spec = MODEL_SPEC[p.model];

    if (d.crumpledInHand) {
      if (netDist < 12 && held < 0.28) { p.unfoldFromBall(); wake(); return; }
      const fv = calcFlickVel(d.path, endX, endY, 1.15, 2200);
      const spd = Math.hypot(fv.vx, fv.vy);
      p.crumpleToBall(spd > 140 ? fv.vx : rand(-260, 260), spd > 140 ? fv.vy : -300);
      wake(); return;
    }

    // 1) 青蛙按压松手弹跳：速度随按压时长平滑递增（420 -> 1380 px/s）！
    if (d.kind === 'frog_press') {
      const ch = frogPressCharge(p, d);
      p.frogLeapNow(ch.vx, ch.vy);
      spawnBurst('stars', p.x, p.y + p.size * 0.22);
      stats.maxSpd = Math.max(stats.maxSpd, Math.hypot(ch.vx, ch.vy));
      markStats();
      wake(); return;
    }

    // 2) 小船 / 螃蟹未拖离（即原地轻点）-> 拍水波 / 侧戳横冲！
    if (d.kind === 'boat_or_crab_wait') {
      if (p.form === 'boat') {
        p.mode = 'sail';
        p.perch = d.prevPerch || { kind: 'floor', l: p.size * 0.36, r: space.w - p.size * 0.36, y: floorY(space) - p.size * 0.26 };
        p.splashBoatWave(endX, endY);
      } else {
        p.mode = 'walk';
        p.perch = d.prevPerch || { kind: 'floor', l: p.size * 0.36, r: space.w - p.size * 0.36, y: floorY(space) - p.size * 0.28 };
        p.pokeCrabSide(endX);
      }
      wake(); return;
    }

    // 3) 旋风手里剑蓄转松手激射
    if (d.kind === 'spin_charge') {
      const pct = clamp(held / 0.95, 0.12, 1);
      const fv = calcFlickVel(d.path, endX, endY, 1.35, 2850);
      const fSpd = Math.hypot(fv.vx, fv.vy);
      const ang = fSpd > 180 ? Math.atan2(fv.vy, fv.vx) : (d.aimAng ?? p.ang);
      const spd = clamp(Math.max(fSpd, 960 + pct * 1890), 960, 2850);
      p.ricochetsLeft = pct > 0.65 ? 5 : 4;
      p.takeoff(Math.cos(ang) * spd, Math.sin(ang) * spd);
      spawnBurst('stars', p.x, p.y);
      stats.maxSpd = Math.max(stats.maxSpd, spd);
      markStats(); wake(); return;
    }

    // 4) 折纸火箭点火蓄压松手升空
    if (d.kind === 'rocket_charge') {
      const pct = clamp(held / 0.95, 0.12, 1);
      const ang = d.aimAng ?? (-Math.PI / 2);
      const spd = 620 + pct * 1030;
      p.rocketEnd = now + (1.6 + pct * 1.4);
      p.takeoff(Math.cos(ang) * spd, Math.sin(ang) * spd);
      spawnBurst(pct > 0.7 ? 'firework' : 'stars', p.x, p.y + 18);
      wake(); return;
    }

    // 5) QQ 农场白手套松手安置（千纸鹤原地轻点顺手治愈裂纹撒爱心，拖拽则精准放至目标位！）
    if (d.kind === 'glove_carry') {
      if (p.form === 'crane' && netDist < 10 && held < 0.24) {
        const healed = healScarNear(p.x, p.y, 200);
        spawnBurst('hearts', healed ? healed.x : p.x, healed ? healed.y : p.y);
        p.takeoff((p.vx >= 0 ? 1 : -1) * 240, -280);
        wake(); return;
      }
      const fv = calcFlickVel(d.path, endX, endY, 0.95, 1650);
      placeGloveDrop(p, endX, endY, fv);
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
      const forkY = d.anchorY - 20;
      const dx = d.anchorX - p.x, dy = forkY - p.y, pull = Math.hypot(dx, dy);
      if (pull < 24) {
        p.mode = 'hover'; p.hoverUntil = now + 1.4;
        p.onFire = false;
        p.draw(true); wake(); return;
      }
      const power = clamp(pull * (11.4 * spec.launch), 420, spec.maxV);
      const vx = (dx / pull) * power, vy = (dy / pull) * power;
      p.takeoff(vx, vy);
      if (p.model === 'boomerang') { p.homeX = d.anchorX; p.homeY = forkY; p.returnActive = true; }
      if (isChaos() && pull >= 56) {
        p.bombTarget = { x: d.reticleX, y: d.reticleY, winId: findWinAt(d.reticleX, d.reticleY), tMax: now + 1.25 };
      }
      stats.maxSpd = Math.max(stats.maxSpd, power);
      markStats(); wake(); return;
    }

    if (flickSpd >= 220) {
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
      p.takeoff(Math.cos(p.ang) * 320, Math.sin(p.ang) * 320 - 80);
    }
    wake();
  }
});

// 按九大形态初始化左键按住态（仅 plane 用愤怒的小鸟弹弓；舞龙/蝴蝶/千纸鹤直接用 QQ 农场同层白手套；青蛙/手里剑/火箭蓄力，拖离即切白手套）
function beginFormHold(p, x, y, prevMode) {
  const prevPerch = p.perch ? { ...p.perch } : null;
  p.mode = 'aim';
  p.perch = null; p.stuckWinId = null; p.bombTarget = null;
  p.overloadAt = 0; p.vx = 0; p.vy = 0;
  p.boatHover = null; p.crabHover = null;
  const base = {
    startX: x, startY: y, curX: x, curY: y, baseX: p.x, baseY: p.y, startT: now,
    lastMoveT: now, winSig: spaceWinSig, swingDeg: 0,
    prevMode, prevPerch, moveVx: 0,
    anchorX: clamp(x, 145, Math.max(145, space.w - 145)),
    anchorY: clamp(y + 20, barTop(space) + 140, Math.max(barTop(space) + 140, floorY(space) - 100)),
    path: [{ x, y, t: now }],
    travel: 0, reversals: 0, lastDx: 0,
    slingshot: false,
    crumpledInHand: prevMode === 'ball',
    reticleX: x, reticleY: y,
    kind: 'plane',
    aimAng: p.ang,
  };

  if (base.crumpledInHand) {
    p.x = x; p.y = y;
    p.drag = base;
    p.draw(true);
    return;
  }

  if (p.form === 'frog') {
    base.kind = 'frog_press';
    p.drag = base;
    drawFrogCharge(p);
  } else if (p.form === 'boat' || p.form === 'crab') {
    base.kind = 'boat_or_crab_wait';
    p.drag = base;
  } else if (p.form === 'shuriken') {
    base.kind = 'spin_charge';
    base.aimAng = p.ang;
    p.x = x; p.y = y;
    p.drag = base;
    drawShurikenCharge(p);
  } else if (p.form === 'rocket') {
    base.kind = 'rocket_charge';
    base.aimAng = -Math.PI / 2;
    p.ang = base.aimAng;
    p.drag = base;
    drawRocketCharge(p);
  } else if (p.form === 'dragon' || p.form === 'butterfly' || p.form === 'crane') {
    base.kind = 'glove_carry';
    clearAimLayer(p.slot);
    p.x = x; p.y = y;
    p.drag = base;
    if (p.form === 'dragon') p.updateDragonSpine(0.016);
  } else {
    base.kind = 'plane';
    base.slingshot = throwMode() === 'slingshot';
    p.x = x; p.y = y;
    p.drag = base;
    if (base.slingshot) drawAim(p);
  }
  p.draw(true);
}

// QQ 农场小手套松手安置逻辑：智能贴靠卡皮巴拉头顶/鼻尖、Dock 顶、窗口顶或原地自然放飞
function placeGloveDrop(p, endX, endY, fv) {
  const fSpd = Math.hypot(fv.vx, fv.vy);
  const half = p.size * 0.36;
  const floor = floorY(space);

  // 1) 温柔放到卡皮巴拉或第三方桌宠头顶 / 鼻尖
  if (fSpd < 280 && on('capy', '1') && (capyPeers.length || otherPeers.length)) {
    const hitCapy = capyPeers.find(c => c.isTop && Math.abs(endX - c.cx) < c.w * 0.52 && Math.abs(endY - c.headY) < c.h * 0.52)
      ?? otherPeers.find(o => o.isTop && Math.abs(endX - o.cx) < o.w * 0.52 && Math.abs(endY - o.headY) < o.h * 0.52);
    if (hitCapy) {
      if (p.form === 'butterfly') { p.landButterflyOnCapy(hitCapy); return; }
      if (p.form === 'plane') { p.landAsHat(hitCapy); return; }
    }
  }

  // 2) 温柔放置在底部 Dock 顶面、窗口顶面或屏幕底边
  if (fSpd < 340 && ['frog', 'boat', 'crab', 'butterfly', 'crane'].includes(p.form)) {
    if (space.dock && space.dock.pos === 0 && endX >= space.dock.x && endX <= space.dock.x + space.dock.w && Math.abs(endY - space.dock.y) < 75) {
      p.landOn({ kind: 'dock', x: endX, y: space.dock.y - p.size * 0.24, l: space.dock.x + half, r: space.dock.x + space.dock.w - half }, endX);
      if (p.form === 'boat') spawnBurst('water_wave', p.x, space.dock.y, { dir: 0 });
      return;
    }
    for (const entry of winField.entries) {
      const w = entry.w;
      const wb = winPerchSpotAt(w, entry.idx, half, endX);
      if (wb && Math.abs(endY - w.y) < 58) {
        p.landOn({ kind: 'win', id: w.id, x: endX, y: w.y - p.size * 0.22, l: wb.l, r: wb.r }, endX);
        if (p.form === 'boat') spawnBurst('water_wave', p.x, w.y, { dir: 0 });
        return;
      }
    }
    if (endY >= floor - 72) {
      p.landOn({ kind: 'floor', x: endX, y: floor - p.size * 0.26, l: half, r: space.w - half }, endX);
      if (p.form === 'boat') spawnBurst('water_wave', p.x, floor - 8, { dir: 0 });
      return;
    }
  }

  // 3) 空中松手：舞龙/蝴蝶/千纸鹤顺手势温和巡游，青蛙/小船/螃蟹自然下落，手里剑/火箭顺势发射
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
  } else if (p.form === 'frog' || p.form === 'boat' || p.form === 'crab') {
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
  desk.control({
    text: L('百变折纸 · 破坏', 'Origami Pets'),
    sub: chaos
      ? (isHeavyChaos() ? L(`应用破坏 · 已砸 ${stats.hits} 处`, `App Chaos · ${stats.hits}`) : L(`火力全开 · 已砸 ${stats.hits} 处`, `Chaos ON · ${stats.hits}`))
      : L(`九大折纸 · ${targetFpsLabel()}`, `9-Form · ${targetFpsLabel()}`),
    icon: 'E724',
    check: chaos,
    act: 'toggle_chaos',
  });
}

// 对象感知极简右键菜单（不含重复「插件设置…」，仅展示和当前对象直接相关的操作）
function refreshMenu() {
  let items = [];
  if (menuCtx.kind === 'pet') {
    const p = planes.find(k => k.slot === menuCtx.slot);
    if (p) {
      // 展示下一形态速切 + 精选 5 个代表性形态（悬停滚轮可顺滑循环全部 9 种）
      const nextF = FORMS[(FORMS.indexOf(p.form) + 1) % FORMS.length];
      items.push({ text: L(`下一形态：${FORM_LABEL[nextF]()}（滚轮可循环）`, `Next: ${FORM_LABEL[nextF]()} (scroll)`), act: `pet_morph:${p.slot}:${nextF}` });
      for (const f of ['plane', 'dragon', 'butterfly', 'crab', 'boat', 'shuriken']) {
        if (f === p.form || f === nextF) continue;
        items.push({ text: L(`折成${FORM_LABEL[f]()}`, `Fold: ${FORM_LABEL[f]()}`), act: `pet_morph:${p.slot}:${f}` });
      }
      items.push({ sep: true });
      if (p.mode === 'ball') items.push({ text: L('展开弹力纸团', 'Unfold paper ball'), act: `pet_unball:${p.slot}` });
      else if (p.mode === 'perch' && (p.perch?.kind === 'capy' || p.perch?.kind === 'capy_nose')) items.push({ text: L('展开起飞', 'Take off'), act: `pet_fly:${p.slot}` });
      else items.push({ text: L('揉成弹力纸团', 'Crumple into ball'), act: `pet_ball:${p.slot}` });
    }
  } else if (menuCtx.kind === 'prop') {
    const pr = props.find(k => k.slot === menuCtx.slot);
    if (pr) {
      if (pr.kind === 'fan') {
        items.push({ text: L(`切风向（${FAN_DIR_LABEL[pr.dir]()} · 滚轮/单击更快）`, `Breeze (${FAN_DIR_LABEL[pr.dir]()})`), act: `prop_action:${pr.slot}` });
      } else if (pr.kind === 'trampoline') {
        items.push({ text: pr.power > 1.1 ? L('切回标准弹力', 'Standard bounce') : L('切为超级冲天弹力', 'Super bounce'), act: `prop_action:${pr.slot}` });
      } else if (pr.kind === 'portal') {
        items.push({ text: L('唤一只折纸钻入跃迁', 'Summon pet to warp'), act: `prop_action:${pr.slot}` });
      } else {
        items.push({ text: L(`清零靶标计分（当前 ${pr.combo}）`, `Reset score (${pr.combo})`), act: `prop_action:${pr.slot}` });
      }
      items.push({ text: L('换成下一个折纸部件', 'Swap origami widget'), act: `prop_cycle:${pr.slot}` });
      items.push({ text: L(`收起${PROP_LABEL[pr.kind]()}`, `Hide ${PROP_LABEL[pr.kind]()}`), act: `prop_hide:${pr.slot}` });
    }
  }

  if (!items.length) {
    const chaos = isChaos();
    const sc = totalScars();
    items = [
      { text: chaos ? L('关闭破坏模式（复原窗口/桌面）', 'Turn off Chaos (Restore all)') : L('开启破坏模式', 'Enable Destruction Mode'), icon: 'E724', act: 'toggle_chaos' },
      ...(sc > 0 || isHeavyChaos() ? [{ text: isHeavyChaos() ? L(`创可贴修复桌面与窗口（${sc} 处）`, `Repair desktop & windows (${sc})`) : L(`创可贴修复裂纹（${sc} 处）`, `Patch cracks (${sc})`), act: 'wipe' }] : []),
      { text: L('吹一阵穿堂风', 'Blow cross-wind'), act: 'gust' },
      props.length
        ? { text: L('收起全部折纸部件', 'Hide origami widgets'), act: 'props_clear' }
        : { text: L('摆放弹簧跳板', 'Spawn Trampoline'), act: 'prop:trampoline' },
    ];
  }

  const sig = JSON.stringify(items);
  if (sig === lastMenuSig) return;
  lastMenuSig = sig;
  desk.menu(items);
}

// 单屏极简快捷面板（总高 ~490–595px，展开重度破坏亦一屏尽显无需滚动；无纸条输入框，零 IME 开销）
function drawPanel() {
  const chaos = isChaos(), heavy = isHeavyChaos(), fxOn = isFxOn();
  const ammoMap = [['mix', L('混合', 'Mix')], ['glass', L('碎玻璃', 'Glass')], ['rip', L('次元洞', 'Rip')], ['scorch', L('焦黑坑', 'Burn')], ['ink', L('彩墨', 'Ink')]];
  const formRow1 = [
    ['party', L('混编', 'Mix')], ['plane', L('飞机', 'Plane')], ['dragon', L('游龙', 'Dragon')],
    ['butterfly', L('蝴蝶', 'Bfly')], ['crane', L('纸鹤', 'Crane')],
  ];
  const formRow2 = [
    ['frog', L('青蛙', 'Frog')], ['boat', L('帆船', 'Boat')], ['crab', L('螃蟹', 'Crab')],
    ['shuriken', L('飞镖', 'Star')], ['rocket', L('火箭', 'Rkt')],
  ];
  const curForm = formPref();
  const curFormLabel = [...formRow1, ...formRow2].find(([k]) => k === curForm)?.[1] ?? formRow1[0][1];
  const styleOpts = [L('立体折纸', '3D Origami'), L('动漫涂鸦', 'Anime Sketch')];
  const capyCount = capyPeers.length;
  const peerTotal = capyCount + otherPeers.length;
  const linkCapy = on('capy', '1');

  const ui = [
    // 区块 1：形态、画风、视觉特效开关与快捷动作（同一卡内并排按钮，零双层灰框膨胀）
    { tag: 'title', text: L('百变折纸', 'Origami Pets'), right: chaos ? L(`${heavy ? '拆窗' : '破坏'} · ${totalScars()} 痕`, `${heavy ? 'WinHit' : 'Chaos'} · ${totalScars()}`) : L(`${planes.length} 只 · ${targetFpsLabel()}`, `${planes.length} · ${targetFpsLabel()}`) },
    { tag: 'select', options: formRow1.map(x => x[1]), value: curFormLabel, act: 'form' },
    { tag: 'select', options: formRow2.map(x => x[1]), value: curFormLabel, act: 'form' },
    { tag: 'select', options: styleOpts, value: isComic() ? styleOpts[1] : styleOpts[0], act: 'style' },
    { tag: 'switch', text: L('视觉特效', 'Visual effects'), check: fxOn, act: 'toggle_fx' },
    { tag: 'button', text: L('百变特技', 'Stunt Show'), act: 'airshow' },
    { tag: 'button', text: L('穿堂风', 'Cross-wind'), act: 'gust' },
    { tag: 'button', text: L('揉纸团', 'Paper Ball'), act: 'ball_all' },

    // 区块 2：桌面折纸小部件（3+2 统一单卡，细线分隔）
    { tag: 'title', text: L('桌面小部件', 'Origami Widgets'), right: props.length ? `${props.length}/2` : L('滚轮调向', 'Scroll') },
    { tag: 'button', text: findProp('fan') ? L('✓ 风车', '✓ Pinwheel') : L('风车', 'Pinwheel'), act: 'prop:fan', check: !!findProp('fan') },
    { tag: 'button', text: findProp('trampoline') ? L('✓ 跳板', '✓ Spring') : L('跳板', 'Spring'), act: 'prop:trampoline', check: !!findProp('trampoline') },
    { tag: 'button', text: findProp('ring') ? L('✓ 花环靶', '✓ Hoop') : L('花环靶', 'Hoop'), act: 'prop:ring', check: !!findProp('ring') },
    { tag: 'line' },
    { tag: 'button', text: findProp('portal') ? L('✓ 折纸漩涡', '✓ Vortex') : L('折纸漩涡', 'Vortex'), act: 'prop:portal', check: !!findProp('portal') },
    { tag: 'button', text: findProp('balloon') ? L('✓ 热气球靶', '✓ Balloon') : L('热气球靶', 'Balloon'), act: 'prop:balloon', check: !!findProp('balloon') },
    ...(props.length ? [{ tag: 'button', text: L('收起', 'Clear'), act: 'props_clear' }] : []),

    // 区块 3：破坏模式（默认 3 秒自动愈合）与跨插件桌宠联动
    { tag: 'title', text: L('破坏与联动', 'Chaos & Link'), right: peerTotal ? L(`已连 ${peerTotal} 只`, `${peerTotal} peers`) : '' },
    { tag: 'switch', text: L('破坏模式（默认 3 秒愈合）', 'Chaos mode (3s auto-heal)'), check: chaos, act: 'toggle_chaos', color: chaos ? '#FF6B35' : '' },
  ];
  if (chaos) {
    ui.push({ tag: 'switch', text: L('重度应用破坏（青蛙顶窗/撞窗）', 'App window chaos (frog heave)'), check: heavy, act: 'toggle_heavy', color: heavy ? '#EF4444' : '' });
    ui.push({ tag: 'select', options: ammoMap.map(x => x[1]), value: ammoMap.find(([k]) => k === ammoMode())?.[1] ?? ammoMap[0][1], act: 'ammo' });
    ui.push({ tag: 'button', text: L('地毯轰炸', 'Carpet Bomb'), act: 'carpet' });
    ui.push({ tag: 'button', text: heavy ? L('创可贴复原', 'Restore Win') : L('创可贴修复', 'Patch Up'), act: 'wipe' });
  }
  if (linkCapy) {
    if (chaos) ui.push({ tag: 'line' });
    ui.push({ tag: 'button', text: L('空投橘子', 'Drop Orange'), act: 'airdrop' });
    ui.push({ tag: 'button', text: peerTotal ? L(`戴折纸帽(${peerTotal})`, `Hat (${peerTotal})`) : L('找卡皮巴拉', 'Find Capy'), act: 'wear_hat' });
  }
  // 极简底栏：里程/战绩 + 一键进入完整设置
  ui.push({ tag: 'line' });
  ui.push({
    tag: 'row',
    text: L(`里程 ${Math.round(stats.distM)}m · ${chaos ? '破坏 ' + stats.hits : '打靶 x' + stats.bestCombo}`, `Dist ${Math.round(stats.distM)}m · ${chaos ? 'Hits ' + stats.hits : 'Combo x' + stats.bestCombo}`),
    right: L(`${targetFpsLabel()} · 设置`, `${targetFpsLabel()} · More`),
    icon: 'E713',
    act: 'settings',
  });
  desk.panel(ui);
}

// ---------- 事件监听 ----------
desk.on('act', ({ act, text }) => {
  now = time();

  if (act.startsWith('pet_morph:')) {
    const [, slot, form] = act.split(':');
    const p = planes.find(k => k.slot === slot);
    if (p) { p.morphTo(form); wake(); }
    return;
  }
  if (act.startsWith('pet_ball:')) {
    const p = planes.find(k => k.slot === act.slice(9));
    if (p) { p.crumpleToBall(rand(-420, 420), -rand(280, 420), L('揉成弹力纸团！', 'Crumpled into ball!')); wake(); }
    return;
  }
  if (act.startsWith('pet_unball:')) {
    const p = planes.find(k => k.slot === act.slice(11));
    if (p) { p.unfoldFromBall(); wake(); }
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
  if (act.startsWith('prop_cycle:')) {
    const pr = props.find(k => k.slot === act.slice(11));
    if (pr) cyclePropKind(pr);
    return;
  }
  if (act.startsWith('prop_hide:')) {
    const pr = props.find(k => k.slot === act.slice(10));
    if (pr) removeProp(pr);
    return;
  }
  if (act === 'props_clear') {
    while (props.length) setLayer(props.pop().slot, null);
    menuCtx = { kind: 'bar', slot: '' };
    refreshMenu(); drawPanel(); return;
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
    if (!next) clearAllScars(true);
    else if (planes[0]) showTip(planes[0].x, planes[0].y - 26, L('破坏模式开启！瞄准红框指哪炸哪！', 'Chaos ON! Aim crosshair & smash!'), 2.2);
    refreshChrome(); drawPanel(); wake(); return;
  }
  if (act === 'toggle_heavy') {
    const next = !isHeavyChaos();
    setOpt('chaos_tier', next ? 'heavy' : 'normal');
    if (!next) restoreAppWindows();
    refreshChrome(); drawPanel(); wake(); return;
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
    const map = {
      [L('混编', 'Mix')]: 'party', [L('混编', 'Party')]: 'party',
      [L('飞机', 'Plane')]: 'plane', [L('游龙', 'Dragon')]: 'dragon',
      [L('蝴蝶', 'Bfly')]: 'butterfly', [L('螃蟹', 'Crab')]: 'crab', [L('纸鹤', 'Crane')]: 'crane',
      [L('青蛙', 'Frog')]: 'frog', [L('纸蛙', 'Frog')]: 'frog',
      [L('飞镖', 'Star')]: 'shuriken', [L('帆船', 'Boat')]: 'boat', [L('火箭', 'Rkt')]: 'rocket',
    };
    const chosen = map[text];
    if (chosen) {
      if (INI_FORMS.has(chosen)) {
        extraFormPref = '';
        desk.storage.set('extraForm', '');
        setOpt('form', chosen);
      } else {
        extraFormPref = chosen;
        desk.storage.set('extraForm', chosen);
      }
      for (const p of planes) {
        if (p.mode === 'respawn') p.finishRespawn();
        p.morphTo(p.pickForm(), { silent: p.idx > 0 });
      }
      drawPanel(); wake();
    }
    return;
  }
  if (act === 'wipe') { clearAllScars(true); return; }
  if (act === 'gust') { blowCrossWind(); return; }
  if (act === 'airshow') { startAirshow(); return; }
  if (act === 'carpet') { startCarpetBombing(); return; }
  if (act.startsWith('prop:')) { toggleProp(act.slice(5)); return; }
  if (act === 'airdrop') { commandAirdropOrange(); return; }
  if (act === 'wear_hat') { commandWearHat(); return; }
  if (act === 'ball_all') {
    for (const p of planes) {
      if (p.mode === 'respawn') p.finishRespawn();
      p.crumpleToBall(rand(-440, 440), -rand(280, 440));
    }
    wake(); return;
  }
  if (act === 'settings') { desk.open(':settings:paper-plane'); return; }
});

desk.on('set', (changed = {}) => {
  let formChanged = false, skinOrStyleChanged = false;
  for (const [k, v] of Object.entries(changed)) {
    const p = pendingSets.get(k);
    if (p) {
      if (p.sent.has(String(v))) { p.sent.delete(String(v)); if (!p.sent.size) pendingSets.delete(k); }
      else if (String(v) === p.before) { desk.settings[k] = lastSettings[k]; continue; }
      else pendingSets.delete(k);
    }
    if (k === 'form' && String(v) !== String(lastSettings.form)) {
      formChanged = true;
      extraFormPref = '';
      desk.storage.set('extraForm', '');
    }
    if ((k === 'skin' || k === 'style') && String(v) !== String(lastSettings[k])) skinOrStyleChanged = true;
    delete quick[k];
  }
  lastSettings = { ...desk.settings };
  if (!isFxOn()) {
    clearAllFx();
    for (const p of planes) { p.trail.length = 0; p.lastKey = ''; p.draw(true); }
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
  }
  if (!isChaos()) clearAllScars(false);
  else if (!isHeavyChaos()) restoreAppWindows();
  syncFleet(formChanged);
  if (skinOrStyleChanged) {
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
    for (const cl of scarClusters) redrawScarCluster(cl);
  }
  refreshChrome();
  if (panelOpen) drawPanel();
  wake();
});

desk.on('theme', () => { if (panelOpen) drawPanel(); });
desk.on('show', () => { panelOpen = true; cancelAllAimHolds(false); pollCapyPeers(); drawPanel(); });
desk.on('hide', () => { panelOpen = false; flushStats(true); });

desk.on('space', s => {
  if (!s || !Number.isFinite(s.w) || !Number.isFinite(s.h) || s.w <= 0 || s.h <= 0) return;
  const first = !space;
  const geomChanged = first || space.w !== s.w || space.h !== s.h || space.scale !== s.scale;
  const oldDock = prevDock;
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
  }
  syncScarsWithSpace();
  // 关键性能优化：仅在首次或屏幕几何/缩放变化时才重绘小部件，不在每 60ms space 事件里冗余重绘！
  if (geomChanged) {
    for (const pr of props) { pr.lastKey = ''; drawProp(pr, true); }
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
refreshChrome();
syncFleet(true);
drawPanel();
sendPeer('capybara', { t: 'hello' });
pollCapyPeers();
