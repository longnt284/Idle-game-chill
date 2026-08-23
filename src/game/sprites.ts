// ============ SPRITE RENDERER — PIXEL-ART 2D (kiểu Stardew Valley) ============
//
// Toàn bộ nhân vật được dựng bằng ô pixel trên một lưới cố định thay vì khối
// trụ có gradient như bản 2.5D cũ. Ba thay đổi lớn về mặt hình:
//
//  1. NHÌN THẲNG VỀ PHÍA NGƯỜI CHƠI. Trước đây mọi người đứng nghiêng nên
//     hàng sau bị hàng trước che mất mặt; nay cả đội quay mặt ra, xếp ba hàng
//     đều nhau thì nhìn một cái là đếm được cả đội hình.
//  2. Chỉ ba tông màu cho mỗi chất liệu (đậm – gốc – sáng) và một viền tối.
//     Đây là thứ tạo ra "chất pixel"; thêm tông thứ tư là hình bắt đầu nhoè.
//  3. Mọi toạ độ tính bằng Ô, không phải pixel màn hình. Renderer nhân lưới
//     lên `ART` lần rồi mới vẽ, nên phóng to bao nhiêu ô vẫn vuông vức.
//
// Mọi tư thế vẫn là hàm thuần của AnimState như bản cũ, nên hoạt ảnh tất định
// và có thể lấy mẫu ngược thời gian (dùng cho vệt lưu ảnh).

import type { AnimState, ChibiLook, WeaponKind } from './types';
import { alpha, darken, lighten, mix } from './color';
import { ART, OUTLINE, box, diamond, dither, pxGlow, pxRing, r, ramp, roundBox } from './pixel';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---------- easing ----------
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeOutQuint = (t: number): number => 1 - Math.pow(1 - t, 5);
const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeInQuad = (t: number): number => t * t;

// ============================================================================
// TỈ LỆ CƠ THỂ (đơn vị: Ô. Gốc toạ độ đặt ở CHÂN, trục y hướng lên là âm)
// ============================================================================
// Tỉ lệ chibi kiểu Stardew: đầu chiếm gần một phần ba chiều cao, thân ngắn,
// chân mập. Nhờ đầu to nên ở hàng sau (thu nhỏ 0.75) vẫn đọc được mặt.
const BODY = {
  legTop: -12, legW: 3,
  torsoX: -5, torsoY: -23, torsoW: 10, torsoH: 11,
  shoulderY: -22, armW: 3, armLen: 9,
  neckY: -25,
  headX: -6, headY: -35, headW: 12, headH: 10,
} as const;
/** Chiều cao tổng (ô) — dùng để quy đổi sang pixel màn hình. */
export const HERO_CELLS = 36;

export interface Pose {
  /** Lệch thân theo ô. */
  ox: number; oy: number;
  /** Ngả người (radian). */
  lean: number;
  /** Gật/ngẩng đầu. */
  head: number;
  /** Góc hai tay: 0 = buông thẳng xuống, âm = giơ lên trước. */
  armB: number; armF: number;
  /** Độ xoay thêm của cổ tay cầm vũ khí. */
  wrist: number;
  /** Nhấc chân trái/phải (ô) — bước đi khi nhìn thẳng là NHẤC, không phải sải. */
  legB: number; legF: number;
  squash: number;
  fade: number;
  /** 0..1 — cường độ phát sáng ở tay khi niệm phép. */
  charge: number;
}

const IDLE_ARM = 0.1;

function basePose(): Pose {
  return {
    ox: 0, oy: 0, lean: 0, head: 0,
    armB: IDLE_ARM, armF: IDLE_ARM, wrist: 0,
    legB: 0, legF: 0, squash: 1, fade: 1, charge: 0,
  };
}

// ---------- bộ giải tư thế ----------
interface ActKey {
  ox: number; oy: number; lean: number; head: number;
  armF: number; armB: number;
  wrist: number; squash: number; charge: number;
  legB: number; legF: number;
}

const K = (o: Partial<ActKey>): ActKey => ({
  ox: 0, oy: 0, lean: 0, head: 0,
  armF: IDLE_ARM, armB: IDLE_ARM,
  wrist: 0, squash: 1, charge: 0, legB: 0, legF: 0,
  ...o,
});

type Track = { keys: Array<[number, ActKey]>; eases: Array<(t: number) => number> };

/**
 * Chém (nhìn thẳng): lấy đà ngược ra sau → bổ chéo xuống trước → theo đà → nghỉ.
 * Nhân vật nhích sang phải đúng lúc chạm (0.44) vì engine ghi nhận sát thương ở
 * `actionT` 0.42 — đòn đánh và con số bay lên phải trùng nhịp thì mới "đã".
 */
const MELEE_TRACK: Track = {
  keys: [
    [0.00, K({})],
    [0.15, K({ ox: -1, lean: -0.06, head: -0.04, armF: -0.85, wrist: -0.5, squash: 0.98, armB: 0.3 })],
    [0.32, K({ ox: -2, lean: -0.16, head: -0.1, armF: -2.35, wrist: -1.15, squash: 0.94, armB: 0.55, legB: 0.6 })],
    [0.44, K({ ox: 4, lean: 0.2, head: 0.1, armF: 0.95, wrist: 1.0, squash: 1.07, armB: -0.5, legF: 0.9 })],
    [0.62, K({ ox: 2.4, lean: 0.1, head: 0.04, armF: 0.72, wrist: 0.78, squash: 1, armB: -0.2, legF: 0.4 })],
    [0.82, K({ ox: 0.6, lean: -0.03, armF: 0.2, wrist: 0.16, squash: 0.99, armB: 0.06 })],
    [1.00, K({})],
  ],
  eases: [easeInQuad, easeInOutCubic, easeOutQuint, easeOutCubic, easeInOutCubic, easeInOutCubic],
};

/** Niệm phép: hai tay nâng lên tụ lực trước ngực → đẩy ra → thu về. */
const CAST_TRACK: Track = {
  keys: [
    [0.00, K({})],
    [0.42, K({ oy: -0.8, lean: -0.05, head: -0.14, armF: -1.75, armB: -1.6, squash: 0.97, charge: 1 })],
    [0.58, K({ oy: 0.4, head: -0.04, armF: -1.05, armB: -0.95, squash: 1.05, charge: 0.3 })],
    [0.74, K({ armF: -0.6, armB: -0.5, squash: 1 })],
    [1.00, K({})],
  ],
  eases: [easeOutCubic, easeOutQuint, easeOutCubic, easeInOutCubic],
};

function sampleTrack(tr: Track, q: number): ActKey {
  const { keys, eases } = tr;
  let i = 0;
  while (i < keys.length - 2 && q >= keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const raw = t1 > t0 ? (q - t0) / (t1 - t0) : 1;
  const k = eases[i](clamp(raw, 0, 1));
  const L = (x: number, y: number): number => x + (y - x) * k;
  return {
    ox: L(a.ox, b.ox), oy: L(a.oy, b.oy), lean: L(a.lean, b.lean), head: L(a.head, b.head),
    armF: L(a.armF, b.armF), armB: L(a.armB, b.armB),
    wrist: L(a.wrist, b.wrist), squash: L(a.squash, b.squash), charge: L(a.charge, b.charge),
    legB: L(a.legB, b.legB), legF: L(a.legF, b.legF),
  };
}

function applyKey(p: Pose, k: ActKey): void {
  p.ox += k.ox; p.oy += k.oy;
  p.lean += k.lean; p.head += k.head;
  p.armF = k.armF; p.armB = k.armB;
  p.wrist += k.wrist;
  p.squash *= k.squash;
  p.charge = k.charge;
  p.legB += k.legB; p.legF += k.legF;
}

export function solvePose(a: AnimState): Pose {
  const p = basePose();
  const t = a.t + a.seed * 1.7;

  // Nền: nhịp thở 2 khung. Pixel-art không nhấp nhô liên tục mà NHẢY giữa hai
  // vị trí — đó là lý do sprite kiểu Stardew nhìn "sống" dù chỉ có hai khung.
  const breath = Math.sin(t * 1.5) > 0 ? 0 : -1;
  p.oy = breath * 0.5;
  p.head = Math.sin(t * 1.5 + 0.6) * 0.03;
  p.armB = IDLE_ARM + Math.sin(t * 1.5) * 0.06;
  p.armF = IDLE_ARM + Math.sin(t * 1.5 + 0.9) * 0.06;

  // ---- di chuyển: chu kỳ nhấc chân ----
  const speed = Math.abs(a.vx);
  if (speed > 4 || a.action === 'walk') {
    const amp = clamp(speed / 150, 0.4, 1.2);
    const th = a.gait * TAU;
    p.legB = Math.max(0, Math.sin(th)) * 2.2 * amp;
    p.legF = Math.max(0, Math.sin(th + Math.PI)) * 2.2 * amp;
    p.oy = -(Math.abs(Math.sin(th)) > 0.5 ? 1 : 0) * amp;
    p.lean = clamp(a.vx * 0.0009, -0.1, 0.1);
    p.armB = IDLE_ARM - Math.sin(th) * 0.5 * amp;
    p.armF = IDLE_ARM + Math.sin(th) * 0.5 * amp;
  }

  const q = clamp(a.actionT, 0, 1);
  if (a.action === 'attack') {
    applyKey(p, sampleTrack(MELEE_TRACK, q));
  } else if (a.action === 'cast') {
    applyKey(p, sampleTrack(CAST_TRACK, q));
  } else if (a.action === 'hurt') {
    const k = 1 - easeOutCubic(q);
    p.ox -= 2.4 * k;
    p.lean -= 0.16 * k;
    p.head -= 0.24 * k;
    p.armF += 0.5 * k;
    p.squash = 1 - 0.06 * k;
  } else if (a.action === 'dead') {
    const k = easeOutCubic(q);
    p.lean = -1.4 * k;
    p.oy = -Math.sin(q * Math.PI) * 4;
    p.ox = -3.5 * k;
    p.head = 0.4 * k;
    p.armB = -0.9 * k; p.armF = 1 * k;
    p.fade = 1 - k * 0.62;
  } else if (a.action === 'spawn') {
    const k = easeOutCubic(q);
    p.squash = lerp(1.4, 1, k);
    p.oy -= (1 - k) * 8;
    p.fade = Math.min(1, q * 2.4);
  }

  return p;
}

// ============================================================================
// VŨ KHÍ — bảng chất liệu theo bậc rèn
// ============================================================================
/** Chiều dài lưỡi (ô) của từng loại. */
const WEAPON_LEN: Record<WeaponKind, number> = {
  sword: 14, spear: 19, daggers: 7, staff: 16, bow: 0, orb: 0, shield: 0,
  greatsword: 18, scythe: 17, twinblade: 11, hammer: 14, none: 0,
};
/** Góc nghỉ: loại nặng hoặc lưỡi dài thì chúc xuống nhiều hơn. */
const WEAPON_REST: Record<WeaponKind, number> = {
  sword: 0.35, spear: 0.1, greatsword: 0.5, scythe: 0.45, hammer: 0.42,
  twinblade: 0.3, daggers: 0.25, staff: 0, bow: 0, orb: 0, shield: 0, none: 0,
};
const WEAPON_TRAIL = new Set<WeaponKind>(['sword', 'spear', 'daggers', 'greatsword', 'scythe', 'twinblade', 'hammer']);

/**
 * Mỗi bậc rèn bật thêm đúng MỘT lớp mới thay vì đổi hẳn cách vẽ, nên nhìn hai
 * bậc liền nhau là thấy ngay cái gì vừa được thêm vào.
 * Thứ tự bật: quầng → ấn văn → tia lửa → dải năng lượng → vành ấn → lõi nứt.
 */
interface WeaponSkin {
  edge: string; core: string;
  glowR: number;
  runes: boolean;
  sparks: boolean;
  ribbon: boolean;
  halo: boolean;
  fracture: boolean;
}
const WEAPON_TIER_LOOK: WeaponSkin[] = [
  { edge: '#93a2b5', core: '#e2e8f0', glowR: 0, runes: false, sparks: false, ribbon: false, halo: false, fracture: false },
  { edge: '#7fc6e8', core: '#e8f6ff', glowR: 3, runes: false, sparks: false, ribbon: false, halo: false, fracture: false },
  { edge: '#eab04f', core: '#fff2d4', glowR: 4, runes: false, sparks: false, ribbon: false, halo: false, fracture: false },
  { edge: '#e668c8', core: '#ffe0f7', glowR: 6, runes: true, sparks: false, ribbon: false, halo: false, fracture: false },
  { edge: '#88e864', core: '#ecffe2', glowR: 8, runes: true, sparks: true, ribbon: false, halo: false, fracture: false },
  { edge: '#ffd75c', core: '#fff8dc', glowR: 10, runes: true, sparks: true, ribbon: true, halo: false, fracture: false },
  { edge: '#5ef7ff', core: '#eaffff', glowR: 12, runes: true, sparks: true, ribbon: true, halo: false, fracture: false },
  { edge: '#bb60ff', core: '#f5e8ff', glowR: 14, runes: true, sparks: true, ribbon: true, halo: true, fracture: false },
  { edge: '#ff7a3c', core: '#ffe9d6', glowR: 16, runes: true, sparks: true, ribbon: true, halo: true, fracture: false },
  { edge: '#fff4fc', core: '#ffffff', glowR: 19, runes: true, sparks: true, ribbon: true, halo: true, fracture: true },
];

/** Bảng màu của skin vũ khí mua ở Cửa Hàng — chỉ phủ màu, không đổi lớp nào. */
const WSKIN_PALETTE: Record<string, { edge: string; core: string; element: string }> = {
  ws_ember: { edge: '#ff7a3c', core: '#ffe6c0', element: 'ember' },
  ws_frost: { edge: '#5ac8ff', core: '#e8faff', element: 'frost' },
  ws_storm: { edge: '#b9a8ff', core: '#fbf4ff', element: 'storm' },
  ws_chaos: { edge: '#ff4fd8', core: '#fff0fb', element: 'chaos' },
  ws_trial: { edge: '#dfeaff', core: '#ffffff', element: 'chaos' },
};

/**
 * Chất liệu lưỡi = bậc rèn (quyết định CÓ những lớp nào) phủ lên bảng màu của
 * skin (quyết định những lớp đó MÀU GÌ). Tách hai trục nên một bộ skin mua một
 * lần dùng được với mọi bậc, và bậc cao vẫn nhìn ra là bậc cao dù khoác skin nào.
 */
function skinOf(look: ChibiLook, a?: AnimState): WeaponSkin {
  const base = WEAPON_TIER_LOOK[clamp(look.weaponTier ?? 0, 0, WEAPON_TIER_LOOK.length - 1)];
  const pal = look.weaponSkin ? WSKIN_PALETTE[look.weaponSkin] : undefined;
  const live = base.fracture && a
    ? { ...base, edge: mix('#ff4fd8', '#58f5ff', (Math.sin(a.t * 0.9) + 1) / 2) }
    : base;
  if (!pal) return live;
  const fx = look.weaponFx ?? 0;
  return {
    ...live,
    edge: pal.edge,
    core: pal.core,
    glowR: Math.max(base.glowR, 3 + fx * 3),
    runes: base.runes || fx >= 2,
    sparks: base.sparks || fx >= 2,
    ribbon: base.ribbon || fx >= 3,
    halo: base.halo || fx >= 4,
  };
}
const elementOf = (look: ChibiLook): string =>
  (look.weaponSkin ? WSKIN_PALETTE[look.weaponSkin]?.element : undefined) ?? 'none';

// ============================================================================
// ANH HÙNG
// ============================================================================

/** Vị trí bàn tay cầm vũ khí ứng với một tư thế (đơn vị ô). */
function handOf(p: Pose, side: 1 | -1): { x: number; y: number } {
  const ang = side > 0 ? p.armF : p.armB;
  const sx = side * (BODY.torsoW / 2 + BODY.armW / 2 - 0.5);
  const sy = BODY.shoulderY + 1;
  return {
    x: sx + Math.sin(ang * side) * side * (BODY.armLen - 1),
    y: sy + Math.cos(ang) * (BODY.armLen - 1),
  };
}

type BuildKind = 'light' | 'heavy' | 'robe' | 'ranger';

export function drawHero(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState): void {
  const p = solvePose(a);
  const s = a.scale;
  const sfx = clamp(look.skinFx ?? 0, 0, 5);
  const evo = look.evoTier ?? 0;

  ctx.save();
  // ---- bóng đổ: khối pixel dẹt, co lại khi nhân vật nhấc lên ----
  const lift = clamp(-p.oy / 4, 0, 1);
  ctx.globalAlpha = (0.34 - lift * 0.12) * p.fade;
  const shW = 24 * s * (1 - lift * 0.2);
  ctx.fillStyle = '#1b1426';
  ctx.fillRect(-shW / 2, -1.5 * s, shW, 4 * s);
  ctx.fillRect(-shW / 2 + 3 * s, -3.5 * s, shW - 6 * s, 7 * s);
  ctx.globalAlpha = 1;

  // Từ đây trở đi mọi toạ độ tính bằng Ô.
  ctx.save();
  ctx.scale(ART * s * a.facing, ART * s);
  ctx.globalAlpha = p.fade;

  // ---- trận đồ dưới chân (trang phục Cửa Hàng) — nằm sát mặt đất ----
  if (sfx >= 1) drawGroundSigil(ctx, look, a, sfx, p.fade);
  // ---- lưu ảnh khi ra đòn (trang phục bậc 3+) ----
  if (sfx >= 3 && (a.action === 'attack' || a.action === 'cast')) drawAfterimage(ctx, look, a, sfx);

  // ---- hào quang nền ----
  const pulse = 0.24 + 0.1 * (Math.sin(a.t * 3.4 + a.seed) > 0 ? 1 : 0.4);
  pxGlow(ctx, 0, -18, 22, look.aura, pulse * p.fade * 1.4);

  // Trúng đòn: loé đỏ PHÍA SAU nhân vật — phủ lên trên là mất hình.
  if (a.hurt > 0) pxGlow(ctx, 0, -20, 20, '#ff8494', a.hurt * 2);

  // gốc: lệch + ngả + squash
  ctx.translate(p.ox, p.oy);
  ctx.translate(0, BODY.torsoY);
  ctx.rotate(p.lean * 0.5);
  ctx.scale(1 / p.squash, p.squash);
  ctx.translate(0, -BODY.torsoY);

  if (evo >= 4) drawEvoWings(ctx, look.aura, a, evo);
  if (look.cape) drawCape(ctx, look.cape, a, p);

  // Dáng người suy ra từ vũ khí: pháp sư áo choàng dài, thuẫn thủ vai to,
  // cung thủ đeo ống tên. Cùng bộ khung nhưng bóng dáng khác hẳn nhau.
  const build: BuildKind = look.weapon === 'staff' || look.weapon === 'orb' ? 'robe'
    : look.weapon === 'shield' ? 'heavy'
      : look.weapon === 'bow' ? 'ranger' : 'light';

  if (build === 'ranger') drawQuiver(ctx, look);

  drawLegs(ctx, look, p, build);
  drawTorso(ctx, look, p, build);

  // tay sau (trái màn hình) — cầm khiên / đoản đao phụ
  const handB = drawArm(ctx, -1, p.armB, look, p);
  if (look.weapon === 'shield') drawShield(ctx, handB, look);
  if (look.weapon === 'daggers') drawDagger(ctx, handB, look, a, -1, 0.85);

  drawHead(ctx, look, a, p);

  // tay trước (phải màn hình) — cầm vũ khí chính
  const handF = drawArm(ctx, 1, p.armF, look, p);
  drawWeapon(ctx, look, a, p, handF);

  if (evo >= 2) drawEvoRunes(ctx, look.aura, a, evo);
  if (evo >= 6) drawEvoHalo(ctx, look.aura, a, evo);
  if (sfx >= 1) drawSkinMotes(ctx, look, a, sfx);

  // ---- lớp phủ băng / choáng ----
  if (a.frozen > 0) {
    ctx.globalAlpha = 0.36 * p.fade;
    ctx.fillStyle = '#96d7ff';
    ctx.fillRect(-8, -36, 16, 36);
    ctx.fillStyle = '#d8f2ff';
    ctx.fillRect(-8, -36, 1, 36);
    ctx.fillRect(7, -36, 1, 36);
    ctx.globalAlpha = p.fade;
  }
  ctx.restore();

  if (a.action === 'spawn') {
    ctx.globalAlpha = (1 - a.actionT) * 0.7;
    ctx.fillStyle = look.aura;
    ctx.fillRect(-9 * s, -132 * s, 18 * s, 132 * s);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------- chân ----------
function drawLegs(ctx: CanvasRenderingContext2D, look: ChibiLook, p: Pose, build: BuildKind): void {
  const pants = ramp(look.outfit2);
  const boot = ramp(darken(look.outfit2, 0.35));
  const legs: Array<[number, number]> = [[-4, p.legB], [1, p.legF]];
  for (const [x, lift] of legs) {
    const top = BODY.legTop;
    const bot = -Math.round(lift);
    if (bot - top <= 0) continue;
    box(ctx, x, top, BODY.legW, bot - top, pants);
    // ủng: ba ô cuối luôn tối hơn, giúp chân "chạm đất" rõ ràng
    box(ctx, x, bot - 3, BODY.legW, 3, boot);
  }
  // áo choàng dài của pháp sư trùm gần hết chân
  if (build === 'robe') {
    const rb = ramp(look.outfit);
    box(ctx, -6, -14, 12, 11, rb);
    r(ctx, -6, -4, 12, 1, rb.dark);
    dither(ctx, -5, -12, 10, 8, rb.lite, 0.25, 1);
  }
}

// ---------- thân ----------
function drawTorso(
  ctx: CanvasRenderingContext2D, look: ChibiLook, p: Pose, build: BuildKind,
): void {
  const { torsoX, torsoY, torsoW, torsoH } = BODY;
  const out = ramp(look.outfit);
  const wide = build === 'heavy' ? 1 : 0;
  box(ctx, torsoX - wide, torsoY, torsoW + wide * 2, torsoH, out);

  // thắt lưng + khoá — chi tiết nhỏ nhưng cắt thân làm hai, sprite hết "hộp"
  const belt = ramp(darken(look.outfit2, 0.15));
  box(ctx, torsoX - wide, torsoY + torsoH - 3, torsoW + wide * 2, 2, belt);
  r(ctx, -1, torsoY + torsoH - 3, 2, 2, lighten(look.aura, 0.25));

  // cổ áo
  box(ctx, torsoX + 2, torsoY, torsoW - 4, 2, ramp(look.outfit2));

  if (build === 'heavy') {
    const pl = ramp(lighten(look.outfit2, 0.12));
    box(ctx, torsoX - wide - 2, torsoY, 3, 4, pl);
    box(ctx, torsoX + torsoW + wide - 1, torsoY, 3, 4, pl);
  }
  // huy hiệu ngực lấy màu hào quang — nhận diện độ hiếm từ xa
  r(ctx, -1, torsoY + 3, 2, 2, look.aura);
  r(ctx, -1, torsoY + 3, 1, 1, lighten(look.aura, 0.4));

  if (p.charge > 0.02) pxGlow(ctx, 0, torsoY + 4, 10 * p.charge, look.aura, p.charge * 2.2);
}

// ---------- tay ----------
function drawArm(
  ctx: CanvasRenderingContext2D, side: 1 | -1, ang: number, look: ChibiLook, p: Pose,
): { x: number; y: number } {
  const sleeve = ramp(look.outfit);
  const skin = ramp(look.skin);
  const sx = side * (BODY.torsoW / 2 + BODY.armW / 2 - 0.5);
  ctx.save();
  ctx.translate(sx, BODY.shoulderY + 1);
  ctx.rotate(-ang * side);
  box(ctx, -1.5, 0, BODY.armW, BODY.armLen - 3, sleeve);
  box(ctx, -1.5, BODY.armLen - 4, BODY.armW, 3, skin);
  ctx.restore();
  return handOf(p, side);
}

// ---------- đầu ----------
function drawHead(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, p: Pose): void {
  const { headX, headY, headW, headH, neckY } = BODY;
  const skin = ramp(look.skin);

  ctx.save();
  ctx.translate(0, neckY);
  ctx.rotate(p.head * 0.6);
  ctx.translate(0, -neckY);

  // cổ
  box(ctx, -2, neckY - 1, 4, 2, ramp(darken(look.skin, 0.18)));

  drawHairBack(ctx, look, a);
  roundBox(ctx, headX, headY, headW, headH, skin);

  // ---- mặt ----
  const blink = Math.sin(a.t * 0.9 + a.seed * 3) > 0.965;
  const dark = mix(darken(look.eyes, 0.5), OUTLINE, 0.4);
  for (const sd of [-1, 1] as const) {
    const ex = sd < 0 ? -4 : 1;
    if (blink) {
      r(ctx, ex, headY + 5, 3, 1, dark);
    } else {
      r(ctx, ex, headY + 4, 3, 3, '#fdfaf4');
      r(ctx, ex + (sd < 0 ? 1 : 0), headY + 4, 2, 3, look.eyes);
      r(ctx, ex + (sd < 0 ? 1 : 0), headY + 4, 1, 1, lighten(look.eyes, 0.55));
      r(ctx, ex, headY + 3, 3, 1, dark);
    }
  }
  // miệng + má ửng — hai chi tiết này là toàn bộ "sự dễ thương" của kiểu Stardew
  r(ctx, -1, headY + 8, 2, 1, mix(darken(look.skin, 0.45), '#7a3b3b', 0.5));
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * 0.5;
  r(ctx, -5, headY + 7, 2, 1, '#ff9a9a');
  r(ctx, 3, headY + 7, 2, 1, '#ff9a9a');
  ctx.globalAlpha = a0;

  drawHairFront(ctx, look, a);
  drawAccessory(ctx, look, a);
  ctx.restore();
}

// ---------- tóc ----------
const hairSway = (a: AnimState, k = 1): number =>
  Math.round(Math.sin(a.t * 1.6 + a.seed) * k);

function drawHairBack(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState): void {
  const st = look.hairStyle;
  if (st === 'none') return;
  const h = ramp(look.hair);
  const { headX, headY, headW } = BODY;
  const sw = hairSway(a);
  if (st === 'long') {
    box(ctx, headX - 1, headY + 1, headW + 2, 16, h);
    r(ctx, headX + sw, headY + 15, headW, 2, h.dark);
  } else if (st === 'pony') {
    box(ctx, headX + headW - 1, headY + 2, 3, 12 + sw, h);
    r(ctx, headX + headW + 1, headY + 13 + sw, 2, 3, h.dark);
  } else if (st === 'twin') {
    box(ctx, headX - 3, headY + 3, 3, 10 + sw, h);
    box(ctx, headX + headW, headY + 3, 3, 10 - sw, h);
  } else if (st === 'wild') {
    box(ctx, headX - 2, headY, headW + 4, 9, h);
    for (let i = 0; i < 4; i++) r(ctx, headX - 3 + i * 5, headY + 6 + (i % 2), 3, 5, h.dark);
  } else if (st === 'hood') {
    box(ctx, headX - 2, headY - 1, headW + 4, 13, ramp(look.outfit2));
  } else if (st === 'bun') {
    box(ctx, headX - 1, headY + 1, headW + 2, 8, h);
  }
}

function drawHairFront(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState): void {
  const st = look.hairStyle;
  if (st === 'none') return;
  const h = ramp(look.hair);
  const { headX, headY, headW } = BODY;
  const sw = hairSway(a);

  if (st === 'hood') {
    const c = ramp(look.outfit2);
    // mũ trùm: che trán và hai bên, chừa đúng khoảng mắt
    box(ctx, headX - 1, headY - 2, headW + 2, 5, c);
    box(ctx, headX - 2, headY + 1, 3, 7, c);
    box(ctx, headX + headW - 1, headY + 1, 3, 7, c);
    r(ctx, headX, headY + 3, headW, 1, alpha('#000000', 0.28));
    return;
  }

  // phần mái chung cho mọi kiểu
  box(ctx, headX, headY - 1, headW, 4, h);
  r(ctx, headX + 1, headY - 1, headW - 3, 1, h.hi);

  if (st === 'spiky') {
    for (let i = 0; i < 4; i++) box(ctx, headX + 1 + i * 3, headY - 3 - (i % 2), 2, 3 + (i % 2), h);
  } else if (st === 'mohawk') {
    box(ctx, -2, headY - 6, 4, 7, h);
    r(ctx, -1, headY - 6, 2, 2, h.hi);
  } else if (st === 'bun') {
    box(ctx, -3 + sw, headY - 5, 6, 4, h);
    r(ctx, -2 + sw, headY - 5, 3, 1, h.hi);
  } else if (st === 'long') {
    box(ctx, headX - 1, headY + 2, 2, 9, h);
    box(ctx, headX + headW - 1, headY + 2, 2, 9, h);
  } else if (st === 'twin') {
    box(ctx, headX - 1, headY + 1, 2, 4, h);
    box(ctx, headX + headW - 1, headY + 1, 2, 4, h);
  } else if (st === 'wild') {
    for (let i = 0; i < 5; i++) box(ctx, headX - 1 + i * 3, headY - 4 + (i % 2) * 2, 2, 4, h);
  } else if (st === 'pony') {
    box(ctx, headX, headY - 2, headW - 2, 3, h);
  }
  // đường rẽ ngôi
  r(ctx, headX + 3, headY - 1, 1, 3, h.dark);
}

// ---------- phụ kiện ----------
function drawAccessory(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState): void {
  const { headX, headY, headW } = BODY;
  const acc = look.accessory;
  if (acc === 'none') return;
  if (acc === 'halo') {
    const y = headY - 6 + (Math.sin(a.t * 1.8) > 0 ? 0 : -1);
    pxGlow(ctx, 0, y, 7, '#ffe98a', 1.1);
    pxRing(ctx, 0, y, 6, 0.42, '#ffe98a', 18);
    pxRing(ctx, 0, y, 5, 0.42, '#fff6cf', 18);
  } else if (acc === 'horns') {
    const c = ramp('#e8dcc4');
    for (const sd of [-1, 1] as const) {
      const x = sd < 0 ? headX : headX + headW - 2;
      box(ctx, x, headY - 2, 2, 3, c);
      box(ctx, x + sd, headY - 5, 2, 3, c);
    }
  } else if (acc === 'crown') {
    const c = ramp('#ffd23c');
    box(ctx, headX + 1, headY - 4, headW - 2, 3, c);
    for (let i = 0; i < 3; i++) box(ctx, headX + 2 + i * 4, headY - 6, 2, 2, c);
    r(ctx, -1, headY - 3, 2, 2, '#ff4fd8');
  } else if (acc === 'mask') {
    box(ctx, headX, headY + 6, headW, 4, ramp(darken(look.outfit2, 0.25)));
    r(ctx, headX + 1, headY + 7, headW - 2, 1, alpha('#ffffff', 0.14));
  } else if (acc === 'ears') {
    const c = ramp(look.hair);
    box(ctx, headX + 1, headY - 4, 3, 4, c);
    box(ctx, headX + headW - 4, headY - 4, 3, 4, c);
    r(ctx, headX + 2, headY - 3, 1, 2, mix(look.hair, '#ff9a9a', 0.6));
    r(ctx, headX + headW - 3, headY - 3, 1, 2, mix(look.hair, '#ff9a9a', 0.6));
  } else if (acc === 'headband') {
    const c = ramp(look.aura);
    box(ctx, headX, headY + 2, headW, 2, c);
    r(ctx, headX + headW, headY + 2, 3, 1 + (Math.sin(a.t * 3) > 0 ? 1 : 0), c.base);
  }
}

// ---------- áo choàng ----------
function drawCape(ctx: CanvasRenderingContext2D, cape: string, a: AnimState, p: Pose): void {
  const c = ramp(cape);
  const sw = Math.round(Math.sin(a.t * 1.9 + a.seed)) + Math.round(p.lean * 6);
  box(ctx, -8, BODY.torsoY - 1, 16, 4, c);
  box(ctx, -7 + sw, BODY.torsoY + 3, 14, 12, c);
  // gấu áo lượn sóng — ba ô so le đủ để mắt đọc ra chuyển động
  r(ctx, -7 + sw, BODY.torsoY + 15, 4, 2, c.dark);
  r(ctx, -1 + sw, BODY.torsoY + 15, 4, 3, c.dark);
  r(ctx, 4 + sw, BODY.torsoY + 15, 3, 2, c.dark);
  dither(ctx, -6 + sw, BODY.torsoY + 4, 12, 10, c.lite, 0.2, 1);
}

// ---------- ống tên ----------
function drawQuiver(ctx: CanvasRenderingContext2D, look: ChibiLook): void {
  box(ctx, 5, BODY.torsoY + 1, 4, 10, ramp(darken(look.outfit2, 0.2)));
  for (let i = 0; i < 3; i++) {
    r(ctx, 5 + i, BODY.torsoY - 3, 1, 4, '#d8c8a8');
    r(ctx, 5 + i, BODY.torsoY - 4, 1, 1, '#ff5a4a');
  }
}

// ============================================================================
// VŨ KHÍ
// ============================================================================
function drawWeapon(
  ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, p: Pose,
  hand: { x: number; y: number },
): void {
  const kind = look.weapon;
  if (kind === 'none' || kind === 'shield') return;
  const sk = skinOf(look, a);
  const element = elementOf(look);

  if (kind === 'bow') { drawBow(ctx, hand, look, a, sk); return; }
  if (kind === 'orb') { drawOrb(ctx, hand, look, a, sk); return; }

  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(WEAPON_REST[kind] + p.wrist);

  const len = WEAPON_LEN[kind];
  if (kind === 'staff') drawStaff(ctx, look, a, sk);
  else if (kind === 'daggers') drawDaggerBlade(ctx, sk, a, element);
  else if (kind === 'spear') drawSpear(ctx, sk, a, len, element);
  else if (kind === 'scythe') drawScythe(ctx, sk, a, len, element);
  else if (kind === 'hammer') drawHammer(ctx, sk, a, len, element);
  else if (kind === 'twinblade') drawTwinblade(ctx, sk, a, len, element);
  else drawBlade(ctx, sk, a, len, kind === 'greatsword' ? 4 : 3, element);

  ctx.restore();

  if (a.action === 'attack' && WEAPON_TRAIL.has(kind)) drawSlashTrail(ctx, look, a, sk);
}

/** Chuôi + hộ thủ dùng chung cho mọi loại có cán. */
function drawGrip(ctx: CanvasRenderingContext2D, w: number, sk: WeaponSkin): void {
  box(ctx, -1, 0, 2, 4, ramp('#6a4530'));
  box(ctx, -w, -1, w * 2, 2, ramp(mix('#c8b078', sk.edge, 0.4)));
}

/** Lưỡi thẳng: kiếm và đại đao. */
function drawBlade(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, w: number, element: string,
): void {
  bladeAura(ctx, sk, a, len, w, element);
  const st = ramp(sk.edge);
  const half = Math.floor(w / 2);
  box(ctx, -half, -len, w, len, st);
  // sống lưỡi sáng chạy giữa — dấu hiệu "kim loại" của pixel-art
  r(ctx, 0, -len + 1, 1, len - 2, sk.core);
  r(ctx, -half, -len, w, 1, sk.core);
  drawGrip(ctx, half + 1, sk);
}

function drawSpear(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, element: string,
): void {
  bladeAura(ctx, sk, a, len, 2, element);
  box(ctx, -1, -len + 6, 2, len - 4, ramp('#7a5636'));
  const st = ramp(sk.edge);
  box(ctx, -1, -len, 2, 6, st);
  r(ctx, 0, -len + 1, 1, 5, sk.core);
  r(ctx, -2, -len + 5, 4, 1, st.dark);
}

function drawScythe(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, element: string,
): void {
  bladeAura(ctx, sk, a, len, 3, element);
  box(ctx, -1, -len, 2, len, ramp('#5e4630'));
  const st = ramp(sk.edge);
  // lưỡi hái: năm ô bậc thang cong ra phía trước
  for (let i = 0; i < 5; i++) box(ctx, 1 + i, -len + (i < 3 ? 0 : i - 2), 2, 2, st);
  r(ctx, 2, -len + 1, 4, 1, sk.core);
}

function drawHammer(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, element: string,
): void {
  bladeAura(ctx, sk, a, len, 4, element);
  box(ctx, -1, -len + 6, 2, len - 5, ramp('#6a4530'));
  const st = ramp(sk.edge);
  box(ctx, -4, -len, 8, 6, st);
  r(ctx, -3, -len + 1, 6, 1, sk.core);
  r(ctx, -4, -len + 5, 8, 1, st.dark);
}

function drawTwinblade(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, element: string,
): void {
  bladeAura(ctx, sk, a, len, 3, element);
  const st = ramp(sk.edge);
  box(ctx, -1, -len, 2, len - 2, st);
  box(ctx, -1, 2, 2, len - 6, st);
  r(ctx, 0, -len + 1, 1, len - 4, sk.core);
  box(ctx, -1, -2, 2, 4, ramp('#6a4530'));
}

function drawDaggerBlade(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, element: string,
): void {
  bladeAura(ctx, sk, a, 7, 2, element);
  const st = ramp(sk.edge);
  box(ctx, -1, -7, 2, 7, st);
  r(ctx, 0, -6, 1, 5, sk.core);
  drawGrip(ctx, 2, sk);
}

/** Đoản đao ở tay phụ — nhỏ và mờ hơn để không tranh chấp với tay chính. */
function drawDagger(
  ctx: CanvasRenderingContext2D, at: { x: number; y: number }, look: ChibiLook, a: AnimState,
  side: 1 | -1, alphaMul: number,
): void {
  const sk = skinOf(look, a);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = a0 * alphaMul;
  ctx.translate(at.x, at.y);
  ctx.rotate(side * 0.4);
  drawDaggerBlade(ctx, sk, a, elementOf(look));
  ctx.restore();
  ctx.globalAlpha = a0;
}

function drawStaff(ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, sk: WeaponSkin): void {
  const shaft = ramp('#6d4c2f');
  box(ctx, -1, -16, 2, 18, shaft);
  const glowCol = sk.glowR > 0 ? sk.edge : look.aura;
  const beat = Math.sin(a.t * 2.4 + a.seed) > 0 ? 1 : 0.7;
  pxGlow(ctx, 0, -16, 6 * beat, glowCol, 1.4);
  diamond(ctx, 0, -16, 3, glowCol);
  diamond(ctx, 0, -16, 2, sk.core);
  // gọng ôm ngọc
  r(ctx, -3, -17, 1, 4, shaft.dark);
  r(ctx, 2, -17, 1, 4, shaft.dark);
}

function drawOrb(
  ctx: CanvasRenderingContext2D, hand: { x: number; y: number }, look: ChibiLook,
  a: AnimState, sk: WeaponSkin,
): void {
  const col = sk.glowR > 0 ? sk.edge : look.aura;
  const y = hand.y - 3 + (Math.sin(a.t * 2 + a.seed) > 0 ? 0 : -1);
  pxGlow(ctx, hand.x, y, 7, col, 1.6);
  roundBox(ctx, hand.x - 3, y - 3, 6, 6, ramp(col));
  r(ctx, hand.x - 2, y - 2, 2, 2, lighten(col, 0.55));
  for (let i = 0; i < 3; i++) {
    const ang = a.t * 1.6 + (i * TAU) / 3;
    r(ctx, hand.x + Math.round(Math.cos(ang) * 6), y + Math.round(Math.sin(ang) * 3), 1, 1, sk.core);
  }
}

function drawBow(
  ctx: CanvasRenderingContext2D, hand: { x: number; y: number }, look: ChibiLook,
  a: AnimState, sk: WeaponSkin,
): void {
  const wood = ramp('#8a6236');
  const draw = a.action === 'attack' ? Math.sin(clamp(a.actionT, 0, 1) * Math.PI) : 0;
  ctx.save();
  ctx.translate(hand.x, hand.y - 4);
  // cánh cung: năm khối bậc thang
  for (let i = 0; i < 5; i++) {
    const d = Math.abs(i - 2);
    box(ctx, d === 2 ? 0 : d === 1 ? 1 : 2, -8 + i * 4, 2, 4, wood);
  }
  // dây cung kéo về sau khi bắn
  ctx.strokeStyle = '#e6dcc4';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(-1 - draw * 4, 0);
  ctx.lineTo(0, 9);
  ctx.stroke();
  if (draw > 0.15) {
    r(ctx, -1 - draw * 4, -0.5, 9, 1, sk.core);
    pxGlow(ctx, 2, 0, 4 * draw, look.aura, 1.4);
  }
  ctx.restore();
}

function drawShield(
  ctx: CanvasRenderingContext2D, at: { x: number; y: number }, look: ChibiLook,
): void {
  const p = ramp(lighten(look.outfit2, 0.1));
  ctx.save();
  ctx.translate(at.x, at.y - 4);
  box(ctx, -4, -6, 8, 10, p);
  r(ctx, -3, 4, 6, 2, p.dark);
  r(ctx, -1, -5, 2, 8, look.aura);
  r(ctx, -3, -1, 6, 2, look.aura);
  ctx.restore();
}

/**
 * Quầng, ấn văn và hạt nguyên tố phủ lên lưỡi.
 * Vẽ TRƯỚC thân lưỡi để phần kim loại luôn nằm trên và giữ được nét sắc.
 */
function bladeAura(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState, len: number, w: number,
  element = 'none',
): void {
  if (sk.glowR <= 0) return;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Quầng: hai chữ nhật lồng nhau bám sát lưỡi. Cái phải lớn lên theo bậc là
  // ĐỘ SÁNG chứ không phải bề ngang — nở tự do thì mất hẳn hình lưỡi kiếm.
  const pulse = Math.sin(a.t * 4 + a.seed) > 0 ? 1 : 0.75;
  ctx.globalAlpha = a0 * 0.16 * pulse;
  ctx.fillStyle = sk.edge;
  ctx.fillRect(-w / 2 - 2 - sk.glowR * 0.08, -len - 2, w + 4 + sk.glowR * 0.16, len + 4);
  ctx.globalAlpha = a0 * (0.16 + sk.glowR * 0.008) * pulse;
  ctx.fillStyle = sk.core;
  ctx.fillRect(-w / 2 - 1, -len - 1, w + 2, len + 2);
  ctx.restore();
  ctx.globalAlpha = a0;

  if (sk.runes) {
    ctx.save();
    ctx.globalAlpha = a0 * (0.5 + 0.3 * (Math.sin(a.t * 5 + a.seed * 2) > 0 ? 1 : 0));
    ctx.fillStyle = sk.core;
    for (let i = 1; i <= 3; i++) ctx.fillRect(-1, -len * (i / 4), 2, 1);
    ctx.restore();
  }

  // Dải năng lượng trượt từ chuôi ra mũi rồi lặp — chi tiết khiến vũ khí bậc
  // cao "sống" cả khi đứng yên.
  if (sk.ribbon) {
    const ph = (a.t * 0.7 + a.seed * 0.3) % 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a0 * 0.7;
    ctx.fillStyle = sk.core;
    ctx.fillRect(-w / 2, -len * ph - 1, w, 2);
    ctx.restore();
  }

  if (sk.sparks) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = sk.fracture ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const ph = (a.t * 0.9 + i / n) % 1;
      ctx.globalAlpha = a0 * 0.7 * (1 - ph);
      ctx.fillStyle = sk.core;
      ctx.fillRect(Math.round(Math.sin(i * 2.3 + a.t) * (w / 2 + 1)), -len * ph, 1, 1);
    }
    ctx.restore();
  }

  // Vành ấn quanh chuôi — chỉ bậc rất cao mới có, đọc được từ xa.
  if (sk.halo) {
    ctx.save();
    ctx.globalAlpha = a0 * 0.55;
    pxRing(ctx, 0, -2, 5, 0.4, sk.core, 12);
    pxRing(ctx, 0, -2, 7, 0.3, sk.edge, 14);
    ctx.restore();
  }

  // Lõi nứt: đường gãy khúc chạy dọc lưỡi.
  if (sk.fracture) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a0 * 0.8;
    ctx.fillStyle = sk.edge;
    for (let i = 0; i < 6; i++) {
      const k = i / 6;
      ctx.fillRect(Math.round(Math.sin(k * 7 + a.t * 3) * (w / 2)), -len * (0.08 + k * 0.84), 1, 1);
    }
    ctx.restore();
  }

  drawBladeElement(ctx, sk, a, len, w, element);
  ctx.globalAlpha = a0;
}

/**
 * Hạt nguyên tố của skin vũ khí. Bốn kiểu chuyển động khác hẳn nhau — tro bay
 * LÊN, băng rơi XUỐNG, sét nháy tại chỗ, hỗn mang xoáy quanh — nên phân biệt
 * được bốn bộ chỉ bằng chuyển động, không cần đọc màu.
 */
function drawBladeElement(
  ctx: CanvasRenderingContext2D, sk: WeaponSkin, a: AnimState,
  len: number, w: number, element: string,
): void {
  if (element === 'none') return;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (element === 'ember') {
    for (let i = 0; i < 5; i++) {
      const ph = (a.t * 0.85 + i * 0.2 + a.seed * 0.1) % 1;
      ctx.globalAlpha = a0 * 0.8 * (1 - ph);
      ctx.fillStyle = mix(sk.core, '#ff5a1e', ph);
      ctx.fillRect(Math.round(Math.sin(i * 2.7 + a.t * 2.2) * (w / 2 + 2)), -len * (0.15 + ph * 0.95), 1, 1);
    }
  } else if (element === 'frost') {
    for (let i = 0; i < 5; i++) {
      const ph = (a.t * 0.5 + i * 0.2) % 1;
      ctx.globalAlpha = a0 * 0.75 * Math.sin(ph * Math.PI);
      ctx.fillStyle = sk.core;
      const x = Math.round(Math.cos(i * 1.9) * (w / 2 + 2));
      const y = -len * (0.95 - ph * 0.85);
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(x - 1, y - 1, 1, 1);
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  } else if (element === 'storm') {
    ctx.globalAlpha = a0 * (Math.sin(a.t * 17 + a.seed) > 0.35 ? 0.9 : 0.25);
    ctx.fillStyle = sk.core;
    for (const sd of [-1, 1]) {
      for (let i = 1; i <= 5; i++) {
        const k = i / 5;
        const j = Math.round(Math.sin(i * 9.7 + Math.floor(a.t * 14)) * w);
        ctx.fillRect(sd * (w / 2) + j, -len * (0.1 + k * 0.85), 1, 1);
      }
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const ph = (a.t * 0.6 + i / 7) % 1;
      const sd = i % 2 === 0 ? 1 : -1;
      ctx.globalAlpha = a0 * 0.7 * Math.sin(ph * Math.PI);
      ctx.fillStyle = i % 3 === 0 ? '#58f5ff' : sk.core;
      const ang = ph * TAU * sd + i;
      ctx.fillRect(Math.round(Math.cos(ang) * (w / 2 + 3)), -len * ph, 1, 1);
    }
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/**
 * Vệt chém: một cung ô pixel quét trước mặt nhân vật.
 * Cung được suy ra từ chính nhịp của MELEE_TRACK nên vệt luôn khớp với đường
 * đi của lưỡi thay vì trôi lệch.
 */
function drawSlashTrail(
  ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, sk: WeaponSkin,
): void {
  const q = clamp(a.actionT, 0, 1);
  if (q < 0.3 || q > 0.72) return;
  const k = (q - 0.3) / 0.42;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const len = WEAPON_LEN[look.weapon] || 12;
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const ang = lerp(-2.3, 1.0, k) + t * 0.9 - 0.45;
    const rad = len * (0.75 + t * 0.15);
    ctx.globalAlpha = a0 * (1 - k) * 0.85 * (1 - Math.abs(t - 0.5));
    ctx.fillStyle = i % 3 === 0 ? sk.core : sk.edge;
    ctx.fillRect(
      Math.round(6 + Math.sin(ang) * rad),
      Math.round(BODY.shoulderY + 4 + Math.cos(ang) * rad),
      2, 2,
    );
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

// ============================================================================
// LỚP HIỆU ỨNG TRANG PHỤC / TIẾN HOÁ
// ============================================================================

/** Trận đồ dưới chân — lớp đầu tiên mà trang phục Cửa Hàng mở ra. */
function drawGroundSigil(
  ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, fx: number, fade: number,
): void {
  const rings = Math.min(4, fx);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < rings; i++) {
    const rad = 9 + i * 3;
    ctx.globalAlpha = a0 * (0.5 - i * 0.09) * fade;
    pxRing(ctx, 0, -1, rad, 0.34, look.aura, 14 + i * 4);
    // vạch khắc quay quanh vành
    const ticks = 4 + i * 2;
    const spin = a.t * (i % 2 === 0 ? 0.55 : -0.4) + i;
    ctx.fillStyle = lighten(look.aura, 0.3);
    for (let k = 0; k < ticks; k++) {
      const ang = spin + (k * TAU) / ticks;
      ctx.fillRect(
        Math.round(Math.cos(ang) * (rad + 1)),
        Math.round(-1 + Math.sin(ang) * (rad + 1) * 0.34),
        1, 1,
      );
    }
  }
  if (fx >= 4) {
    const ph = (a.t * 0.55) % 1;
    ctx.globalAlpha = a0 * 0.5 * (1 - ph) * fade;
    pxRing(ctx, 0, -1, 8 + ph * 14, 0.34, '#ffffff', 18);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/** Hạt xoay quanh thân — bậc càng cao càng nhiều hạt và quỹ đạo càng cao. */
function drawSkinMotes(
  ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, fx: number,
): void {
  const n = 3 + fx * 2;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const ang = a.t * (0.8 + (i % 3) * 0.22) + (i * TAU) / n;
    const rad = 8 + (i % 4) * 2;
    const rise = (a.t * 0.35 + i / n) % 1;
    const depth = 0.4 + 0.6 * ((Math.sin(ang) + 1) / 2);
    ctx.globalAlpha = a0 * 0.75 * depth * Math.sin(rise * Math.PI);
    ctx.fillStyle = i % 4 === 0 ? '#ffffff' : look.aura;
    const sz = fx >= 4 && i % 3 === 0 ? 2 : 1;
    ctx.fillRect(Math.round(Math.cos(ang) * rad), Math.round(-3 - rise * (28 + fx * 3)), sz, sz);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/**
 * Lưu ảnh khi ra đòn — hai đến bốn bóng của tư thế ở các thời điểm trước.
 * Cố ý chỉ vẽ khối thân + đầu + chân chứ không dựng lại toàn bộ nhân vật: rẻ
 * hơn nhiều lần mà mắt vẫn đọc ra đúng chuyển động, và vì lấy mẫu cùng một hàm
 * tư thế nên bóng luôn khớp tuyệt đối với thân thật.
 */
function drawAfterimage(
  ctx: CanvasRenderingContext2D, look: ChibiLook, a: AnimState, fx: number,
): void {
  const n = fx >= 5 ? 4 : fx >= 4 ? 3 : 2;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= n; i++) {
    const tt = a.actionT - i * 0.055;
    if (tt < 0) break;
    const pp = solvePose({ ...a, actionT: tt });
    ctx.globalAlpha = a0 * (0.26 - i * 0.055) * pp.fade;
    ctx.fillStyle = look.aura;
    ctx.fillRect(pp.ox + BODY.torsoX, pp.oy + BODY.torsoY, BODY.torsoW, BODY.torsoH);
    ctx.fillRect(pp.ox + BODY.headX + 1, pp.oy + BODY.headY, BODY.headW - 2, BODY.headH);
    ctx.fillRect(pp.ox - 4, pp.oy + BODY.legTop, 8, 12);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/** Cánh linh hồn — mở từ bậc Tiến Hoá 4, sải cánh rộng dần theo bậc. */
function drawEvoWings(ctx: CanvasRenderingContext2D, aura: string, a: AnimState, tier: number): void {
  const beat = Math.sin(a.t * 2.1 + a.seed) > 0 ? 0 : 1;
  const span = 7 + (tier - 4) * 2;
  const rows = 3 + (tier - 4);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sd of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const k = i / Math.max(1, rows - 1);
      ctx.globalAlpha = a0 * (0.42 - k * 0.08);
      ctx.fillStyle = i % 2 === 0 ? aura : lighten(aura, 0.35);
      const len = span * (1 - k * 0.3);
      for (let j = 0; j < len; j++) {
        ctx.fillRect(sd * (5 + j), BODY.shoulderY - 2 + i * 3 + Math.round(j * 0.5) - beat, 2, 2);
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/** Ấn ký bay quanh — mở từ bậc Tiến Hoá 2. */
function drawEvoRunes(ctx: CanvasRenderingContext2D, aura: string, a: AnimState, tier: number): void {
  const n = Math.min(6, tier);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const ang = a.t * 0.9 + (i * TAU) / n;
    const x = Math.round(Math.cos(ang) * 12);
    const y = Math.round(BODY.torsoY + 4 + Math.sin(ang * 1.3) * 8);
    ctx.globalAlpha = a0 * (0.4 + 0.35 * Math.sin(ang));
    ctx.fillStyle = i % 2 === 0 ? aura : '#ffffff';
    ctx.fillRect(x, y, 2, 2);
    ctx.fillRect(x - 1, y + 1, 1, 1);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/** Vòng hào quang sau đầu — bậc Tiến Hoá 6 trở lên. */
function drawEvoHalo(ctx: CanvasRenderingContext2D, aura: string, a: AnimState, tier: number): void {
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a0 * 0.6;
  pxRing(ctx, 0, BODY.headY + 4, 10 + (tier - 6) * 2, 1, aura, 22);
  ctx.globalAlpha = a0 * 0.35;
  pxRing(ctx, 0, BODY.headY + 4, 12 + (tier - 6) * 2, 1, lighten(aura, 0.4), 26);
  ctx.restore();
  ctx.globalAlpha = a0;
  void a;
}

// ============================================================================
// QUÁI VẬT — nhìn nghiêng, luôn quay mặt sang TRÁI (về phía đội hình)
// ============================================================================

export interface MonsterStyle { tint: string; eye: string; boss: boolean }

interface MPose { bob: number; lean: number; ox: number; squash: number; fade: number; arm: number }

function solveMonsterPose(kind: string, a: AnimState): MPose {
  const t = a.t + a.seed * 2.1;
  const p: MPose = { bob: 0, lean: 0, ox: 0, squash: 1, fade: 1, arm: 0 };
  const step = Math.sin(t * 2.4) > 0 ? 0 : -1;
  p.bob = kind === 'bat' || kind === 'wraith' || kind === 'lich'
    ? Math.round(Math.sin(t * 2.2) * 2)
    : Math.abs(a.vx) > 4 ? step : Math.round(Math.sin(t * 1.4) * 0.5);

  const q = clamp(a.actionT, 0, 1);
  if (a.action === 'attack') {
    const k = Math.sin(q * Math.PI);
    p.ox = -6 * k;
    p.lean = -0.2 * k;
    p.arm = k;
    p.squash = 1 + 0.07 * k;
  } else if (a.action === 'hurt') {
    const k = 1 - easeOutCubic(q);
    p.ox = 4 * k;
    p.lean = 0.2 * k;
    p.squash = 1 - 0.08 * k;
  } else if (a.action === 'dead') {
    const k = easeOutCubic(q);
    p.lean = 1.4 * k;
    p.ox = 6 * k;
    p.fade = 1 - k;
    p.squash = 1 - 0.3 * k;
  } else if (a.action === 'spawn') {
    const k = easeOutCubic(q);
    p.fade = Math.min(1, q * 2.5);
    p.squash = lerp(1.35, 1, k);
  }
  return p;
}

export function drawMonster(
  ctx: CanvasRenderingContext2D, kind: string, st: MonsterStyle, a: AnimState,
): void {
  const p = solveMonsterPose(kind, a);
  const s = a.scale;

  ctx.save();
  // bóng
  ctx.globalAlpha = 0.32 * p.fade;
  ctx.fillStyle = '#1b1426';
  const shW = (st.boss ? 34 : 22) * s;
  ctx.fillRect(-shW / 2, -1.5 * s, shW, 4 * s);
  ctx.globalAlpha = 1;

  // Lật sang trái: quái luôn nhìn về phía đội hình, bất kể `facing`.
  ctx.scale(ART * s * -1, ART * s);
  ctx.globalAlpha = p.fade;
  ctx.translate(p.ox, p.bob);
  ctx.rotate(p.lean * 0.4);
  ctx.scale(1 / p.squash, p.squash);

  if (st.boss) pxGlow(ctx, 0, -16, 20, st.eye, 1.1);

  switch (kind) {
    case 'slime': drawSlime(ctx, st, a, p); break;
    case 'bat': drawBat(ctx, st, a, p); break;
    case 'skeleton': drawSkeleton(ctx, st, a, p); break;
    case 'imp': drawImp(ctx, st, a, p); break;
    case 'wraith': drawWraith(ctx, st, a, p); break;
    case 'ogre': drawOgre(ctx, st, a, p); break;
    case 'knight': drawKnight(ctx, st, a, p); break;
    case 'demon': drawDemon(ctx, st, a, p); break;
    case 'queen': drawQueen(ctx, st, a, p); break;
    case 'lich': drawLich(ctx, st, a, p); break;
    default: drawSkeleton(ctx, st, a, p);
  }

  if (a.hurt > 0) {
    ctx.globalAlpha = a.hurt * 0.5;
    ctx.fillStyle = '#ffd8d8';
    ctx.fillRect(-12, -36, 24, 36);
  }
  if (a.frozen > 0) {
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#96d7ff';
    ctx.fillRect(-11, -34, 22, 34);
  }
  ctx.restore();
}

/** Cặp mắt phát sáng — thứ đọc được đầu tiên ở mọi con quái. */
function eyes(ctx: CanvasRenderingContext2D, st: MonsterStyle, y: number, gap = 3, w = 2): void {
  pxGlow(ctx, 0, y, 5, st.eye, 0.9);
  r(ctx, -gap - w + 1, y, w, 2, st.eye);
  r(ctx, gap - 1, y, w, 2, st.eye);
  r(ctx, -gap - w + 1, y, 1, 1, '#ffffff');
}

function drawSlime(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const wob = Math.sin(a.t * 3 + a.seed) > 0 ? 1 : 0;
  roundBox(ctx, -9, -13 - wob, 18, 13 + wob, c);
  dither(ctx, -7, -12 - wob, 14, 5, c.lite, 0.35, 1);
  r(ctx, -6, -11 - wob, 3, 2, lighten(st.tint, 0.55));
  eyes(ctx, st, -8, 3);
  r(ctx, -2, -4, 4, 1, c.dark);
  void p;
}

function drawBat(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const flap = Math.sin(a.t * 9 + a.seed) > 0 ? 0 : 3;
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      box(ctx, sd * (5 + i * 3) - (sd < 0 ? 3 : 0), -18 - flap + i * 2, 3, 4 - Math.floor(i / 2), c);
    }
  }
  roundBox(ctx, -5, -20, 10, 9, c);
  box(ctx, -4, -24, 2, 4, c);
  box(ctx, 2, -24, 2, 4, c);
  eyes(ctx, st, -17, 2);
  r(ctx, -1, -13, 2, 1, '#ffffff');
  void p;
}

function drawSkeleton(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const bone = ramp(st.tint);
  box(ctx, -4, -12, 3, 12, bone);
  box(ctx, 1, -12, 3, 12, bone);
  // lồng ngực có xương sườn
  box(ctx, -5, -23, 10, 11, bone);
  for (let i = 0; i < 3; i++) r(ctx, -4, -21 + i * 3, 8, 1, bone.dark);
  // tay trước vung khi đánh
  ctx.save();
  ctx.translate(-6, -22);
  ctx.rotate(-p.arm * 1.5);
  box(ctx, -1, 0, 2, 9, bone);
  ctx.restore();
  box(ctx, 5, -22, 2, 9, bone);
  roundBox(ctx, -5, -32, 10, 9, bone);
  r(ctx, -4, -25, 8, 1, bone.dark);
  r(ctx, -2, -25, 1, 2, bone.dark);
  r(ctx, 1, -25, 1, 2, bone.dark);
  eyes(ctx, st, -30, 3);
  void a;
}

function drawImp(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  box(ctx, -4, -9, 3, 9, c);
  box(ctx, 1, -9, 3, 9, c);
  box(ctx, -5, -19, 10, 10, c);
  // đuôi ngoe nguẩy
  const tw = Math.round(Math.sin(a.t * 4 + a.seed) * 2);
  r(ctx, 5, -14, 3, 2, c.dark);
  r(ctx, 8, -14 + tw, 2, 2, c.dark);
  ctx.save();
  ctx.translate(-6, -18);
  ctx.rotate(-p.arm * 1.6);
  box(ctx, -1, 0, 2, 7, c);
  ctx.restore();
  box(ctx, 5, -18, 2, 7, c);
  roundBox(ctx, -5, -28, 10, 9, c);
  box(ctx, -5, -31, 2, 3, ramp('#e8dcc4'));
  box(ctx, 3, -31, 2, 3, ramp('#e8dcc4'));
  eyes(ctx, st, -26, 3);
  r(ctx, -2, -21, 4, 1, '#ffffff');
}

function drawWraith(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const a0 = ctx.globalAlpha;
  // đuôi khói tan dần: mỗi tầng dưới lại mờ và hẹp hơn
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = a0 * (0.75 - i * 0.13);
    const w = 12 - i * 2;
    const off = Math.round(Math.sin(a.t * 2 + i * 0.7 + a.seed) * 2);
    r(ctx, -w / 2 + off, -10 + i * 2, w, 2, i % 2 === 0 ? c.base : c.dark);
  }
  ctx.globalAlpha = a0;
  box(ctx, -7, -24, 14, 14, c);
  box(ctx, -8, -32, 16, 9, ramp(darken(st.tint, 0.35)));
  r(ctx, -6, -26, 12, 2, alpha('#000000', 0.35));
  eyes(ctx, st, -28, 3);
  ctx.save();
  ctx.translate(-8, -22);
  ctx.rotate(-p.arm * 1.4);
  box(ctx, -1, 0, 2, 8, c);
  ctx.restore();
}

function drawOgre(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  box(ctx, -7, -13, 6, 13, c);
  box(ctx, 1, -13, 6, 13, c);
  box(ctx, -10, -30, 20, 17, c);
  dither(ctx, -7, -22, 14, 8, c.lite, 0.3, 2);
  ctx.save();
  ctx.translate(-11, -28);
  ctx.rotate(-p.arm * 1.3);
  box(ctx, -2, 0, 5, 13, c);
  ctx.restore();
  box(ctx, 9, -28, 5, 13, c);
  roundBox(ctx, -7, -40, 14, 11, c);
  // răng nanh
  r(ctx, -3, -31, 2, 3, '#f0e8d0');
  r(ctx, 2, -31, 2, 3, '#f0e8d0');
  eyes(ctx, st, -37, 3);
  void a;
}

function drawKnight(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const trim = ramp(mix(st.tint, st.eye, 0.35));
  box(ctx, -5, -13, 4, 13, c);
  box(ctx, 1, -13, 4, 13, c);
  box(ctx, -8, -28, 16, 15, c);
  r(ctx, -8, -22, 16, 2, trim.base);
  box(ctx, -11, -28, 4, 6, trim);
  box(ctx, 8, -28, 4, 6, trim);
  // kiếm vung
  ctx.save();
  ctx.translate(-11, -26);
  ctx.rotate(-p.arm * 1.7 - 0.3);
  box(ctx, -1, 0, 2, 8, c);
  box(ctx, -1.5, -14, 3, 15, ramp('#c8d0dc'));
  r(ctx, 0, -13, 1, 13, '#f0f4fa');
  ctx.restore();
  // mũ trụ có khe nhìn
  roundBox(ctx, -6, -38, 12, 10, c);
  r(ctx, -5, -34, 10, 3, '#100c16');
  eyes(ctx, st, -34, 3);
  for (let i = 0; i < 4; i++) r(ctx, -1, -42 + i, 2, 1, st.eye);
  void a;
}

function drawDemon(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const wing = ramp(darken(st.tint, 0.3));
  const a0 = ctx.globalAlpha;
  const flap = Math.sin(a.t * 2.6 + a.seed) > 0 ? 0 : 2;
  ctx.globalAlpha = a0 * 0.92;
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      box(ctx, sd * (9 + i * 4) - (sd < 0 ? 4 : 0), -34 - flap + i * 4, 4, 8 - i, wing);
    }
  }
  ctx.globalAlpha = a0;
  box(ctx, -6, -14, 5, 14, c);
  box(ctx, 1, -14, 5, 14, c);
  box(ctx, -9, -32, 18, 18, c);
  dither(ctx, -6, -28, 12, 10, c.dark, 0.3, 2);
  ctx.save();
  ctx.translate(-11, -30);
  ctx.rotate(-p.arm * 1.5);
  box(ctx, -2, 0, 4, 14, c);
  ctx.restore();
  box(ctx, 9, -30, 4, 14, c);
  roundBox(ctx, -7, -43, 14, 11, c);
  // sừng cong
  for (const sd of [-1, 1]) {
    box(ctx, sd * 6 - (sd < 0 ? 2 : 0), -46, 3, 4, ramp('#3a2430'));
    box(ctx, sd * 9 - (sd < 0 ? 2 : 0), -50, 3, 5, ramp('#3a2430'));
  }
  eyes(ctx, st, -39, 3, 3);
  r(ctx, -3, -35, 6, 1, '#ffe0d0');
}

function drawQueen(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const c = ramp(st.tint);
  const gown = ramp(darken(st.tint, 0.25));
  const hair = ramp(darken(st.tint, 0.45));
  // váy loe
  for (let i = 0; i < 5; i++) box(ctx, -6 - i, -16 + i * 3, 12 + i * 2, 4, gown);
  box(ctx, -6, -30, 12, 14, c);
  ctx.save();
  ctx.translate(-8, -28);
  ctx.rotate(-p.arm * 1.4);
  box(ctx, -1, 0, 3, 11, c);
  ctx.restore();
  box(ctx, 6, -28, 3, 11, c);
  roundBox(ctx, -5, -40, 10, 10, ramp(lighten(st.tint, 0.3)));
  box(ctx, -7, -38, 2, 16, hair);
  box(ctx, 5, -38, 2, 16, hair);
  const cr = ramp('#ffd23c');
  box(ctx, -5, -44, 10, 3, cr);
  for (let i = 0; i < 3; i++) box(ctx, -4 + i * 4, -46, 2, 2, cr);
  eyes(ctx, st, -36, 3);
  const orbY = -30 + (Math.sin(a.t * 2) > 0 ? 0 : -1);
  pxGlow(ctx, 10, orbY, 6, st.eye, 1.3);
  diamond(ctx, 10, orbY, 3, st.eye);
}

function drawLich(ctx: CanvasRenderingContext2D, st: MonsterStyle, a: AnimState, p: MPose): void {
  const robe = ramp(st.tint);
  const a0 = ctx.globalAlpha;
  // thân áo choàng lơ lửng, gấu áo tan thành khói
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = a0 * (0.8 - i * 0.18);
    const w = 14 - i * 3;
    r(ctx, -w / 2, -12 + i * 3, w, 3, i % 2 === 0 ? robe.base : robe.dark);
  }
  ctx.globalAlpha = a0;
  box(ctx, -7, -28, 14, 16, robe);
  r(ctx, -7, -22, 14, 2, lighten(st.tint, 0.25));
  ctx.save();
  ctx.translate(-9, -26);
  ctx.rotate(-p.arm * 1.5);
  box(ctx, -1, 0, 2, 9, robe);
  box(ctx, -2, -12, 2, 14, ramp('#4a3a55'));
  diamond(ctx, -1, -13, 3, st.eye);
  ctx.restore();
  roundBox(ctx, -6, -40, 12, 12, ramp(darken(st.tint, 0.3)));
  r(ctx, -4, -34, 8, 4, '#0e0a16');
  eyes(ctx, st, -34, 3);
  // linh hồn quay quanh
  ctx.globalAlpha = a0 * 0.55;
  for (let i = 0; i < 4; i++) {
    const ang = a.t * 1.1 + (i * TAU) / 4;
    r(ctx, Math.round(Math.cos(ang) * 12), Math.round(-20 + Math.sin(ang * 1.3) * 6), 2, 2, st.eye);
  }
  ctx.globalAlpha = a0;
  void p;
}

// ============================================================================
// CHÂN DUNG (dùng cho giao diện)
// ============================================================================
export function renderPortrait(
  canvas: HTMLCanvasElement, look: ChibiLook, t: number, action: AnimState['action'] = 'idle',
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;

  // Nền dạng thẻ bài pixel: các dải ngang so le thay cho gradient mượt.
  const cell = Math.max(2, Math.round(H / 26));
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = look.aura;
  for (let i = 0; i < 26; i++) {
    const w = Math.round((Math.sin(i * 0.42) * 0.5 + 0.5) * W * 0.8);
    ctx.fillRect((W - w) / 2, i * cell, w, cell);
  }
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU + t * 0.25;
    ctx.fillRect(
      W / 2 + Math.cos(ang) * W * 0.42 - cell / 2,
      H * 0.5 + Math.sin(ang) * H * 0.4 - cell / 2,
      cell, cell,
    );
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(W / 2, H * 0.97);
  drawHero(ctx, look, {
    t, gait: 0, action, actionT: (t * 0.55) % 1, facing: 1,
    scale: (H * 0.9) / (HERO_CELLS * ART), hurt: 0, frozen: 0, vx: 0,
    seed: (look.hair.charCodeAt(1) % 7) * 0.7,
  });
  ctx.restore();
}
