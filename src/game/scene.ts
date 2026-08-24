// ============ SCENE / ENVIRONMENT RENDERER — PIXEL-ART 2D ============
//
// Bối cảnh dựng hoàn toàn bằng thủ tục (không tải ảnh) nhưng theo ngôn ngữ
// hình của Stardew Valley: mọi thứ là Ô VUÔNG trên một lưới cố định, chuyển
// sắc bằng dệt nhiễu (dither) chứ không bằng gradient, và bảng màu ấm hơn hẳn
// bản dungeon cũ.
//
// Bảy lớp, từ xa tới gần: trời → mây/trần hang → dãy xa → tán giữa → dải sương
// → vật thể gần (cây, cột, đuốc) → nền đất lát ô. Mỗi lớp trôi với tốc độ
// riêng nên vẫn giữ được chiều sâu như bản parallax cũ.

import { alpha, darken, lighten, mix } from './color';
import { dither, hash } from './pixel';

const TAU = Math.PI * 2;
/** Cạnh một ô nền (pixel màn hình). Toàn cảnh bám bội số của nó. */
const CELL = 4;
/** Cỡ một viên gạch/thảm cỏ dưới đất. */
const TILE = 24;
/** Làm tròn về lưới ô — thứ giữ cho cảnh luôn "vuông" khi cuộn. */
const snap = (v: number): number => Math.round(v / CELL) * CELL;

export interface ZoneTheme {
  name: string;
  /** Ba dải trời từ trên xuống. */
  sky: [string, string, string];
  fog: string;
  far: string;
  mid: string;
  near: string;
  ground: string;
  groundLine: string;
  accent: string;
  torch: string;
  eye: string;
  /** Hạt môi trường đặc trưng của vùng. */
  weather: 'ember' | 'ash' | 'snow' | 'spore' | 'rain' | 'dust' | 'blood';
  /** 0 = không có mặt trăng/mặt trời, 1 = đĩa lớn. */
  moon: number;
  moonColor: string;
  /**
   * Ngoài trời thì vẽ mây, đồi và cây; trong hang thì vẽ trần đá, thạch nhũ và
   * cột. Đây là công tắc lớn nhất quyết định "cảm giác nơi chốn" của một vùng.
   */
  outdoor: boolean;
  /** Màu tán lá / rêu — dùng cho cây, bụi và thảm cỏ trên nền. */
  foliage: string;
  /** Màu thân gỗ, hàng rào, giàn đỡ. */
  wood: string;
}

/**
 * 10 vùng, xoay vòng suốt 200 tầng — cứ 10 tầng đổi cảnh một lần.
 *
 * Tên vùng giữ nguyên theo cốt truyện, nhưng bảng màu được kéo sáng lên rõ
 * rệt: kiểu Stardew vẫn có hang tối, chỉ là tối theo hướng tím-lam ấm chứ
 * không phải đen kịt, và luôn có một màu nhấn rực để mắt bám vào.
 */
export const ZONES: ZoneTheme[] = [
  {
    name: 'Vực Xương Trắng', sky: ['#2b2140', '#3d2c4f', '#5a4066'], fog: '#6d5178',
    far: '#3a2c50', mid: '#4a3a5e', near: '#2e2340', ground: '#5a4a3c', groundLine: '#8a6e52',
    accent: '#ffb35c', torch: '#ff9a3c', eye: '#ffd23c', weather: 'ember', moon: 0.9, moonColor: '#ffd0a0',
    outdoor: false, foliage: '#6a8a4a', wood: '#7a5636',
  },
  {
    name: 'Hầm Máu', sky: ['#2e1420', '#4a1c2a', '#6b2a34'], fog: '#7d3a44',
    far: '#3e1a26', mid: '#54222e', near: '#2a1018', ground: '#5c3630', groundLine: '#94574a',
    accent: '#ff6a72', torch: '#ff7a4c', eye: '#ff3b52', weather: 'blood', moon: 1, moonColor: '#ff8a7a',
    outdoor: false, foliage: '#7a5a3a', wood: '#6a3a2c',
  },
  {
    name: 'Vực Trời', sky: ['#3d6fb0', '#6ea6d8', '#a8d6ee'], fog: '#cfe8f6',
    far: '#5f86ad', mid: '#7ea3c4', near: '#41608a', ground: '#7fa663', groundLine: '#b6d489',
    accent: '#ffe98a', torch: '#ffd76e', eye: '#8cdcff', weather: 'dust', moon: 0.7, moonColor: '#fff2c0',
    outdoor: true, foliage: '#5f9448', wood: '#8a6236',
  },
  {
    name: 'Băng Đen', sky: ['#1e3a4e', '#2f5a70', '#548ba0'], fog: '#a8d8e8',
    far: '#33566c', mid: '#43708a', near: '#22404f', ground: '#8fb6c4', groundLine: '#d6eef6',
    accent: '#7dffe0', torch: '#8ee8ff', eye: '#7dffe0', weather: 'snow', moon: 0.7, moonColor: '#dff2ff',
    outdoor: true, foliage: '#4f7f6a', wood: '#5f4636',
  },
  {
    name: 'Lửa Tàn', sky: ['#3a1a14', '#5e2a16', '#8a4420'], fog: '#a05a2e',
    far: '#4a2016', mid: '#66301a', near: '#2e140e', ground: '#6b4028', groundLine: '#a86a38',
    accent: '#ff9a3c', torch: '#ffc45c', eye: '#ffb43c', weather: 'ash', moon: 0.5, moonColor: '#ffa860',
    outdoor: false, foliage: '#8a6a2a', wood: '#6a4326',
  },
  {
    name: 'Đầm Dạ Quang', sky: ['#16342a', '#1f5240', '#2f7a58'], fog: '#7fd8a8',
    far: '#1d4436', mid: '#2a6249', near: '#122a22', ground: '#3f6b4a', groundLine: '#8dff9a',
    accent: '#8dff9a', torch: '#7dffc0', eye: '#8dff9a', weather: 'spore', moon: 0.45, moonColor: '#bfffd8',
    outdoor: true, foliage: '#3f8a52', wood: '#5a4630',
  },
  {
    name: 'Trăng Máu', sky: ['#2c1636', '#48214e', '#6e3260'], fog: '#8f4a78',
    far: '#3a1c44', mid: '#552a5c', near: '#231030', ground: '#5c3a52', groundLine: '#a5628c',
    accent: '#ff8ae0', torch: '#ff6ad0', eye: '#ff4fd8', weather: 'blood', moon: 1, moonColor: '#ff7a96',
    outdoor: true, foliage: '#6a4a70', wood: '#4e2e40',
  },
  {
    name: 'Vườn Tượng', sky: ['#42506e', '#63739a', '#93a3c2'], fog: '#c8d2e6',
    far: '#586a8e', mid: '#7688a8', near: '#3c4864', ground: '#6f7d6a', groundLine: '#a8b89a',
    accent: '#d6c8ff', torch: '#c0b0ff', eye: '#c9b8ff', weather: 'rain', moon: 0.4, moonColor: '#e8e2ff',
    outdoor: true, foliage: '#5c7a52', wood: '#6a6258',
  },
  {
    name: 'Ngai Hư Không', sky: ['#241a44', '#3a2a66', '#584090'], fog: '#7a62b4',
    far: '#2e2154', mid: '#443272', near: '#1c1436', ground: '#4c3f6e', groundLine: '#8a72c8',
    accent: '#c0a8ff', torch: '#9a7aff', eye: '#c9a8ff', weather: 'dust', moon: 0.85, moonColor: '#cfc0ff',
    outdoor: false, foliage: '#5a4a8a', wood: '#453460',
  },
  {
    name: 'Hỗn Mang', sky: ['#3a1420', '#5e1e2a', '#8c3030'], fog: '#b85040',
    far: '#4a1a24', mid: '#6c2830', near: '#2c0e16', ground: '#6a3c30', groundLine: '#c07a44',
    accent: '#ffd23c', torch: '#ffd23c', eye: '#ffea8a', weather: 'ember', moon: 1, moonColor: '#ffcf6c',
    outdoor: false, foliage: '#8a5a2a', wood: '#5e3626',
  },
];

export function zoneOf(floorIdx: number): ZoneTheme {
  return ZONES[Math.floor(floorIdx / 10) % ZONES.length];
}

export interface SceneParams {
  w: number; h: number;
  ground: number;
  scroll: number;
  t: number;
  zone: ZoneTheme;
  /** 0..1 — mức "nóng" của trận đấu (boss / combo cao) làm cảnh rực lên. */
  intensity: number;
}

// ---------- 1. bầu trời ----------
function drawSky(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, h, zone } = s;
  // Ba dải màu đặc + hai vùng dệt nhiễu ở chỗ giáp ranh. Đây chính là cách
  // pixel-art chuyển sắc: không có màu thứ tư nào được sinh ra ở giữa.
  const b1 = Math.round(s.ground * 0.34);
  const b2 = Math.round(s.ground * 0.7);
  ctx.fillStyle = zone.sky[0];
  ctx.fillRect(0, 0, w, b1);
  ctx.fillStyle = zone.sky[1];
  ctx.fillRect(0, b1, w, b2 - b1);
  ctx.fillStyle = zone.sky[2];
  ctx.fillRect(0, b2, w, h - b2);
  // Chỗ giáp ranh hai dải: một vùng dệt nhiễu mỗi bên, cao vừa đủ để mắt đọc
  // ra chuyển sắc. Dày hơn nữa thì cả bầu trời thành hoa văn ca-rô.
  dither(ctx, 0, b1 - 14, w, 14, zone.sky[1], 0.3, CELL);
  dither(ctx, 0, b2 - 14, w, 14, zone.sky[2], 0.3, CELL);

  // ---- đĩa mặt trăng / mặt trời: hình vuông cắt góc, không phải hình tròn ----
  if (zone.moon > 0.05) {
    const mx = snap(w * 0.78 - ((s.scroll * 0.01) % (w * 1.4)));
    const my = snap(h * 0.15);
    const rad = snap(15 + zone.moon * 9);
    const cut = snap(rad * 0.34);
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = zone.moonColor;
    ctx.fillRect(mx - rad * 2.2, my - rad * 2.2, rad * 4.4, rad * 4.4);
    ctx.globalAlpha = 0.2;
    ctx.fillRect(mx - rad * 1.5, my - rad * 1.5, rad * 3, rad * 3);
    ctx.globalAlpha = 1;
    // đĩa: hai chữ nhật lồng nhau cắt bốn góc → mắt đọc ra hình tròn
    ctx.fillStyle = zone.moonColor;
    ctx.fillRect(mx - rad + cut, my - rad, rad * 2 - cut * 2, rad * 2);
    ctx.fillRect(mx - rad, my - rad + cut, rad * 2, rad * 2 - cut * 2);
    ctx.fillStyle = lighten(zone.moonColor, 0.3);
    ctx.fillRect(mx - rad + cut, my - rad, rad, CELL);
    // miệng núi lửa
    ctx.fillStyle = alpha(darken(zone.moonColor, 0.35), 0.45);
    for (let i = 0; i < 3; i++) {
      const a = hash(i * 3.3) * TAU;
      const d = hash(i * 7.1) * rad * 0.5;
      ctx.fillRect(snap(mx + Math.cos(a) * d), snap(my + Math.sin(a) * d), CELL * 2, CELL);
    }
  }

  // ---- sao (trong hang) hoặc mây (ngoài trời) ----
  if (!zone.outdoor) {
    ctx.fillStyle = alpha('#ffffff', 0.55);
    const so = (s.scroll * 0.02) % w;
    for (let i = 0; i < 40; i++) {
      const x = (hash(i) * w * 2 - so) % w;
      const y = hash(i + 90) * s.ground * 0.5;
      ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(s.t * (0.6 + hash(i + 40)) + i));
      ctx.fillRect(snap(x < 0 ? x + w : x), snap(y), CELL / 2, CELL / 2);
    }
    ctx.globalAlpha = 1;
  } else {
    drawClouds(ctx, s);
  }
}

/** Mây pixel: ba bậc chữ nhật chồng lên nhau, trôi rất chậm. */
function drawClouds(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, zone } = s;
  const body = mix('#ffffff', zone.sky[2], 0.18);
  const shade = mix(body, zone.sky[1], 0.45);
  for (let i = 0; i < 5; i++) {
    const span = w + 420;
    const x = snap(((hash(i * 5.7) * span - (s.scroll * (0.03 + i * 0.012) + s.t * 5)) % span + span) % span - 210);
    const y = snap(36 + hash(i * 9.1) * s.ground * 0.36);
    const k = 1 + hash(i * 3.3);
    const bw = snap(58 * k), bh = snap(10 * k);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, bw, bh);
    ctx.fillRect(x + snap(12 * k), y - bh, snap(30 * k), bh);
    ctx.fillRect(x + snap(30 * k), y - snap(6 * k), snap(20 * k), bh);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y + bh - CELL, bw, CELL);
  }
}

// ---------- 2. dãy xa: đồi (ngoài trời) hoặc vách hang (trong hang) ----------
function drawFarRange(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, zone } = s;
  const base = s.ground - 26;
  const off = (s.scroll * 0.06) % 320;
  ctx.fillStyle = zone.far;
  if (zone.outdoor) {
    // đồi thoải: cột bậc thang, đỉnh làm tròn bằng cách hạ dần hai mép
    for (let x = -CELL * 2; x < w + CELL * 2; x += CELL) {
      const u = (x + off) / 320;
      const hgt = 54 + Math.sin(u * 2.1) * 26 + Math.sin(u * 5.3 + 1.7) * 16 + hash(Math.floor((x + off) / 32)) * 10;
      ctx.fillRect(x, snap(base - hgt), CELL, hgt + 40);
    }
    // vệt sáng trên đỉnh đồi
    ctx.fillStyle = lighten(zone.far, 0.16);
    for (let x = -CELL * 2; x < w + CELL * 2; x += CELL) {
      const u = (x + off) / 320;
      const hgt = 54 + Math.sin(u * 2.1) * 26 + Math.sin(u * 5.3 + 1.7) * 16 + hash(Math.floor((x + off) / 32)) * 10;
      ctx.fillRect(x, snap(base - hgt), CELL, CELL);
    }
  } else {
    // vách đá lởm chởm: khối chữ nhật cao thấp so le
    for (let x = -80; x < w + 80; x += 40) {
      const i = Math.floor((x + off) / 40);
      const hgt = snap(80 + hash(i * 1.7) * 120);
      ctx.fillRect(snap(x - off), base - hgt, 40, hgt + 40);
      ctx.fillStyle = lighten(zone.far, 0.12);
      ctx.fillRect(snap(x - off), base - hgt, 40, CELL);
      ctx.fillStyle = zone.far;
    }
    // Thạch nhũ rủ từ trần. Cố ý ngắn và thưa: dài quá thì cả trần hang thành
    // một hàng song sắt và mắt không còn đọc ra được chiều sâu phía sau.
    ctx.fillStyle = darken(zone.far, 0.22);
    for (let x = -100; x < w + 100; x += 100) {
      const i = Math.floor((x + off * 0.5) / 100);
      if (hash(i * 4.4) < 0.45) continue;
      const len = snap(14 + hash(i * 9.7) * 26);
      const xx = snap(x - off * 0.5);
      for (let k = 0; k < len; k += CELL) {
        const wd = Math.max(CELL, snap(12 * (1 - k / len)));
        ctx.fillRect(xx - wd / 2, k, wd, CELL);
      }
    }
  }
  // sương chân dãy xa
  ctx.fillStyle = alpha(zone.fog, 0.22);
  ctx.fillRect(0, base - 28, w, 40);
  dither(ctx, 0, base - 56, w, 28, alpha(zone.fog, 0.22), 0.3, CELL);
}

// ---------- 3. tán giữa: cây hoặc cột ----------
function drawMidLayer(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, zone } = s;
  const base = s.ground + 6;
  const off = (s.scroll * 0.2) % 260;
  for (let k = -1; k * 260 - off < w + 260; k++) {
    const x = snap(k * 260 - off);
    const i = Math.floor(k + s.scroll / 260);
    if (zone.outdoor) drawTree(ctx, zone, x, base, i, 1);
    else drawPillar(ctx, zone, x, base, i);
  }
  ctx.fillStyle = alpha(zone.fog, 0.16);
  ctx.fillRect(0, base - 150, w, 150);
}

/** Cây pixel: thân gỗ vài ô + tán lá xếp bậc thang, kiểu cây trong Stardew. */
function drawTree(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, base: number, seed: number, sc: number,
): void {
  const k = (0.85 + hash(seed * 2.9) * 0.4) * sc;
  const trunkW = snap(14 * k);
  const trunkH = snap(70 * k);
  const wood = zone.wood;
  ctx.fillStyle = wood;
  ctx.fillRect(x, base - trunkH, trunkW, trunkH);
  ctx.fillStyle = lighten(wood, 0.18);
  ctx.fillRect(x, base - trunkH, CELL, trunkH);
  ctx.fillStyle = darken(wood, 0.3);
  ctx.fillRect(x + trunkW - CELL, base - trunkH, CELL, trunkH);

  // tán: bốn tầng chữ nhật thu dần lên đỉnh
  const leaf = zone.foliage;
  const cx = x + trunkW / 2;
  const rows = 4;
  for (let i = 0; i < rows; i++) {
    const rw = snap((92 - i * 18) * k);
    const rh = snap(24 * k);
    const yy = base - trunkH - rh * (i + 1) + snap(10 * k);
    ctx.fillStyle = i % 2 === 0 ? leaf : darken(leaf, 0.14);
    ctx.fillRect(cx - rw / 2, yy, rw, rh);
    ctx.fillStyle = lighten(leaf, 0.22);
    ctx.fillRect(cx - rw / 2, yy, rw - snap(18 * k), CELL);
  }
  // lá rụng đọng dưới gốc
  ctx.fillStyle = darken(leaf, 0.25);
  ctx.fillRect(x - CELL * 2, base - CELL, trunkW + CELL * 4, CELL);
}

/** Cột đá trong hang: thân có rãnh dọc, đầu và chân loe ra. */
function drawPillar(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, base: number, seed: number,
): void {
  const hgt = snap(150 + hash(seed * 2.9) * 70);
  const pw = snap(48);
  ctx.fillStyle = zone.mid;
  ctx.fillRect(x, base - hgt, pw, hgt);
  ctx.fillStyle = lighten(zone.mid, 0.16);
  ctx.fillRect(x, base - hgt, CELL, hgt);
  ctx.fillStyle = darken(zone.mid, 0.28);
  ctx.fillRect(x + pw - CELL, base - hgt, CELL, hgt);
  // đầu và chân cột
  ctx.fillStyle = lighten(zone.mid, 0.08);
  ctx.fillRect(x - CELL * 2, base - hgt, pw + CELL * 4, CELL * 3);
  ctx.fillRect(x - CELL * 2, base - CELL * 4, pw + CELL * 4, CELL * 4);
  // rãnh dọc
  ctx.fillStyle = darken(zone.mid, 0.35);
  for (let d = CELL * 3; d < pw - CELL; d += CELL * 3) {
    ctx.fillRect(x + d, base - hgt + CELL * 3, CELL, hgt - CELL * 7);
  }
  // ô cửa sổ phát sáng
  if (hash(seed * 8.3) > 0.55) {
    ctx.fillStyle = alpha(zone.torch, 0.5);
    ctx.fillRect(x + snap(pw * 0.3), base - snap(hgt * 0.66), CELL * 3, CELL * 5);
  }
}

// ---------- 4. lớp gần: bụi cây / hàng rào / đuốc ----------
interface TorchLight { x: number; y: number; r: number; color: string; power: number }

function drawNearProps(ctx: CanvasRenderingContext2D, s: SceneParams, lights: TorchLight[]): void {
  const { w, zone } = s;
  const base = s.ground + 30;
  const off = (s.scroll * 0.55) % 230;
  for (let k = -1; k * 230 - off < w + 230; k++) {
    const x = snap(k * 230 - off);
    const i = Math.floor(k + s.scroll / 230);
    if (zone.outdoor) {
      drawBush(ctx, zone, x, base, i);
      if (i % 2 === 0) drawFence(ctx, zone, x + 70, base, i);
    } else {
      drawWallPost(ctx, zone, x, base, i);
    }
    // Đuốc: nguồn sáng duy nhất hắt xuống nền, nên vị trí của nó quyết định
    // luôn vũng sáng ở lớp đất bên dưới.
    const fx = x + 150;
    const fy = base - snap(110 + Math.sin(i * 2.1) * 20);
    const flick = Math.sin(s.t * 9 + i * 3) > 0 ? 1 : 0.78;
    // Ngoài trời không có tường để gắn đuốc, nên phải có cột chống xuống đất —
    // thiếu nó thì ngọn lửa trông như treo lơ lửng giữa không trung.
    if (zone.outdoor) {
      ctx.fillStyle = zone.wood;
      ctx.fillRect(fx - CELL / 2, fy + CELL * 6, CELL, base - fy - CELL * 6);
      ctx.fillStyle = darken(zone.wood, 0.3);
      ctx.fillRect(fx + CELL / 2, fy + CELL * 6, CELL / 2, base - fy - CELL * 6);
      ctx.fillStyle = zone.wood;
      ctx.fillRect(fx - CELL * 2, base - CELL, CELL * 4, CELL);
    }
    drawTorch(ctx, zone, fx, fy, flick);
    lights.push({ x: fx, y: fy, r: 130 * flick, color: zone.torch, power: flick });
  }
}

function drawBush(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, base: number, seed: number,
): void {
  const leaf = darken(zone.foliage, 0.12);
  const k = 0.8 + hash(seed * 6.1) * 0.5;
  const bw = snap(56 * k), bh = snap(26 * k);
  ctx.fillStyle = leaf;
  ctx.fillRect(x, base - bh, bw, bh);
  ctx.fillRect(x + snap(10 * k), base - bh - CELL * 2, bw - snap(20 * k), CELL * 2);
  ctx.fillStyle = lighten(leaf, 0.2);
  ctx.fillRect(x + snap(10 * k), base - bh - CELL * 2, snap(20 * k), CELL);
  // quả mọng
  ctx.fillStyle = zone.accent;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x + snap(12 + hash(seed * 3 + i) * 34), base - snap(8 + hash(seed + i) * 14), CELL, CELL);
  }
}

function drawFence(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, base: number, seed: number,
): void {
  const wood = zone.wood;
  ctx.fillStyle = wood;
  for (let i = 0; i < 3; i++) ctx.fillRect(x + i * 28, base - 40, CELL * 2, 40);
  ctx.fillRect(x, base - 34, 28 * 2 + CELL * 2, CELL);
  ctx.fillRect(x, base - 20, 28 * 2 + CELL * 2, CELL);
  ctx.fillStyle = lighten(wood, 0.2);
  ctx.fillRect(x, base - 40, 28 * 2 + CELL * 2, CELL);
  void seed;
}

function drawWallPost(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, base: number, seed: number,
): void {
  const hgt = snap(96 + hash(seed * 1.9) * 40);
  ctx.fillStyle = zone.near;
  ctx.fillRect(x, base - hgt, snap(36), hgt);
  ctx.fillStyle = lighten(zone.near, 0.14);
  ctx.fillRect(x, base - hgt, CELL, hgt);
  ctx.fillStyle = darken(zone.near, 0.3);
  ctx.fillRect(x + snap(36) - CELL, base - hgt, CELL, hgt);
  ctx.fillStyle = mix(zone.near, zone.accent, 0.25);
  ctx.fillRect(x, base - hgt, snap(36), CELL * 2);
}

/** Đuốc: cán gỗ + ba tầng lửa, mỗi tầng là một khối chữ nhật nhỏ dần. */
function drawTorch(
  ctx: CanvasRenderingContext2D, zone: ZoneTheme, x: number, y: number, flick: number,
): void {
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x - CELL, y, CELL * 2, CELL * 6);
  ctx.fillStyle = '#2e241c';
  ctx.fillRect(x - CELL * 2, y + CELL * 5, CELL * 4, CELL);
  const h = CELL * (3 + (flick > 0.9 ? 1 : 0));
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = zone.torch;
  ctx.fillRect(x - CELL * 4, y - h * 2, CELL * 8, h * 3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = zone.torch;
  ctx.fillRect(x - CELL * 1.5, y - h, CELL * 3, h + CELL);
  ctx.fillStyle = lighten(zone.torch, 0.3);
  ctx.fillRect(x - CELL, y - h * 1.4, CELL * 2, h);
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(x - CELL / 2, y - h * 1.6, CELL, h * 0.8);
}

// ---------- 5. nền đất lát ô ----------
/**
 * Đất chia thành 5 hàng ô, hàng càng gần thì ô càng cao — mẹo phối cảnh rẻ
 * tiền nhưng đủ để mắt đọc ra mặt đất trải về phía người chơi.
 * Chi tiết trên mỗi ô (cỏ, sỏi, vết nứt) sinh từ hash toạ độ nên đứng yên khi
 * cảnh cuộn thay vì nhấp nháy.
 */
function drawFloor(ctx: CanvasRenderingContext2D, s: SceneParams, lights: TorchLight[]): void {
  const { w, h, zone } = s;
  const base = s.ground;
  const rows = 5;
  const grassy = zone.outdoor;

  for (let row = 0; row < rows; row++) {
    const y0 = base + Math.round(Math.pow(row / rows, 1.55) * (h - base));
    const y1 = base + Math.round(Math.pow((row + 1) / rows, 1.55) * (h - base));
    const rh = Math.max(CELL, y1 - y0);
    const tw = TILE + row * 8;
    const off = (s.scroll * (0.45 + row * 0.16)) % tw;
    // Hàng gần thì tối dần: đội hình đứng ở nửa dưới màn hình, nền sáng quá
    // sẽ nuốt mất nhân vật. Hai tông ô so le chỉ chênh nhau một chút.
    const shade = 0.18 + (row / rows) * 0.34;
    const colA = mix(zone.ground, '#0d0a14', shade);
    const colB = mix(lighten(zone.ground, 0.07), '#0d0a14', shade);

    for (let x = -tw; x < w + tw; x += tw) {
      const gx = Math.floor((x + off + s.scroll * (0.45 + row * 0.16)) / tw);
      const px = Math.round(x - off);
      const alt = (gx + row) % 2 === 0;
      ctx.fillStyle = alt ? colA : colB;
      ctx.fillRect(px, y0, tw, rh);
      // mạch vữa
      ctx.fillStyle = alpha(zone.groundLine, 0.28);
      ctx.fillRect(px, y0, CELL / 2, rh);
      ctx.fillRect(px, y0, tw, CELL / 2);
      // chi tiết trên ô
      const hv = hash(gx * 3.1 + row * 17.7);
      if (grassy && hv > 0.55) {
        ctx.fillStyle = mix(zone.foliage, '#000000', shade * 0.3);
        const gxp = px + Math.round(hv * (tw - CELL * 4));
        ctx.fillRect(gxp, y0 + rh - CELL * 2, CELL, CELL * 2);
        ctx.fillRect(gxp + CELL * 2, y0 + rh - CELL * 3, CELL, CELL * 3);
        ctx.fillRect(gxp + CELL, y0 + rh - CELL, CELL, CELL);
      } else if (hv > 0.78) {
        ctx.fillStyle = alpha('#000000', 0.24);
        ctx.fillRect(px + Math.round(hv * tw * 0.6), y0 + Math.round(rh * 0.4), CELL * 2, CELL);
      } else if (hv < 0.1) {
        ctx.fillStyle = alpha(zone.groundLine, 0.35);
        ctx.fillRect(px + CELL * 2, y0 + Math.round(rh * 0.5), CELL, CELL);
      }
    }
  }

  // đường chân tường phát sáng — ranh giới giữa cảnh nền và mặt đất
  ctx.fillStyle = alpha(zone.accent, 0.5);
  ctx.fillRect(0, base - CELL / 2, w, CELL / 2);
  ctx.fillStyle = alpha(zone.accent, 0.16);
  ctx.fillRect(0, base, w, CELL);

  // vũng sáng của đuốc hắt xuống nền, cũng dệt bằng ô vuông
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const rad = l.r * 0.85;
    for (let i = 3; i >= 1; i--) {
      const k = i / 3;
      ctx.globalAlpha = 0.09 * l.power * (1.2 - k);
      ctx.fillStyle = l.color;
      ctx.fillRect(l.x - rad * k, base - CELL, rad * 2 * k, rad * k * 0.5);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- 6. hạt môi trường ----------
interface Mote { x: number; y: number; z: number; seed: number }
const motes: Mote[] = [];
function ensureMotes(n: number, w: number, h: number): void {
  while (motes.length < n) {
    const i = motes.length;
    motes.push({ x: hash(i * 1.3) * w, y: hash(i * 2.7) * h, z: 0.3 + hash(i * 5.9) * 1.4, seed: i });
  }
}

function drawWeather(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, h, zone } = s;
  ensureMotes(64, w, h);
  ctx.save();
  for (const m of motes) {
    const sp = m.z;
    const t = s.t;
    let x = m.x; let y = m.y;
    switch (zone.weather) {
      case 'ember':
      case 'blood':
        y = (m.y - t * 26 * sp) % h;
        x = m.x + Math.sin(t * 0.9 + m.seed) * 22 * sp;
        break;
      case 'ash':
      case 'snow':
      case 'spore':
        y = (m.y + t * 18 * sp) % h;
        x = m.x + Math.sin(t * 0.6 + m.seed) * 30 * sp;
        break;
      case 'rain':
        y = (m.y + t * 420 * sp) % h;
        x = m.x - t * 40 * sp;
        break;
      default:
        y = (m.y + Math.sin(t * 0.5 + m.seed) * 30) % h;
        x = (m.x - t * 12 * sp) % w;
    }
    if (y < 0) y += h;
    x = ((x % w) + w) % w;
    const a = (0.2 + hash(m.seed * 3.1) * 0.45) * Math.min(1, sp);
    const col = zone.weather === 'snow' ? '#eaf8ff'
      : zone.weather === 'spore' ? zone.accent
        : zone.weather === 'ash' ? '#b6a89c'
          : zone.weather === 'blood' ? '#ff6a7a'
            : zone.weather === 'rain' ? lighten(zone.accent, 0.3) : zone.torch;
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    if (zone.weather === 'rain') {
      ctx.fillRect(snap(x), snap(y), CELL / 2, CELL * 3 * sp);
    } else {
      const sz = sp > 1 ? CELL : CELL / 2;
      ctx.fillRect(snap(x), snap(y), sz, sz);
      if (zone.weather === 'ember' || zone.weather === 'blood' || zone.weather === 'spore') {
        ctx.globalAlpha = a * 0.28;
        ctx.fillRect(snap(x) - sz, snap(y) - sz, sz * 3, sz * 3);
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- 7. phủ màu + vignette ----------
/**
 * Kiểu Stardew không có hạt phim và cũng gần như không có vignette nặng: ánh
 * sáng đến từ BẢNG MÀU chứ không từ lớp phủ. Ở đây chỉ giữ lại một lớp ấm rất
 * nhẹ và bốn dải tối ở mép để đóng khung sân khấu.
 */
export function drawGrade(ctx: CanvasRenderingContext2D, s: SceneParams, quality: number): void {
  const { w, h, zone } = s;
  // Chỉ rực lên khi trận đấu nóng (boss / combo cao). Lúc bình thường thì
  // KHÔNG phủ gì cả: phủ thường trực làm bảng màu pixel bị đục, và cái mất đi
  // đầu tiên luôn là độ tách bạch giữa nhân vật và nền.
  if (quality >= 1 && s.intensity > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = s.intensity * 0.16;
    ctx.fillStyle = zone.accent;
    ctx.fillRect(0, 0, w, Math.round(h * 0.6));
    ctx.restore();
  }
  // Khung mép: hai dải đặc mảnh thay cho vignette. Dệt nhiễu ở đây từng làm
  // cả màn hình trông như phủ một tấm lưới chấm.
  ctx.save();
  ctx.fillStyle = alpha('#150e20', 0.3);
  ctx.fillRect(0, 0, w, CELL * 3);
  ctx.fillRect(0, 0, CELL * 3, h);
  ctx.fillRect(w - CELL * 3, 0, CELL * 3, h);
  ctx.fillStyle = alpha('#150e20', 0.16);
  ctx.fillRect(0, CELL * 3, w, CELL * 2);
  ctx.fillRect(CELL * 3, 0, w - CELL * 6, CELL);
  ctx.restore();
}

/**
 * Vẽ toàn bộ nền (trước khi vẽ nhân vật).
 * `quality` 0–2: máy yếu bỏ bớt lớp sương và hạt môi trường.
 */
export function drawBackground(ctx: CanvasRenderingContext2D, s: SceneParams, quality: number): void {
  const lights: TorchLight[] = [];
  ctx.imageSmoothingEnabled = false;
  drawSky(ctx, s);
  drawFarRange(ctx, s);
  drawMidLayer(ctx, s);
  drawNearProps(ctx, s, lights);
  drawFloor(ctx, s, lights);
  if (quality >= 1) drawWeather(ctx, s);
}

/** Lớp tiền cảnh — đóng khung và tạo chiều sâu, vẽ sau nhân vật. */
export function drawForeground(ctx: CanvasRenderingContext2D, s: SceneParams): void {
  const { w, h, zone } = s;
  const off = (s.scroll * 1.5) % 560;
  ctx.save();
  ctx.globalAlpha = 0.9;
  const col = darken(zone.outdoor ? zone.foliage : zone.near, 0.45);
  for (let k = -1; k * 560 - off < w + 560; k++) {
    const x = snap(k * 560 - off);
    if (zone.outdoor) {
      // bụi cỏ cao ở tiền cảnh
      ctx.fillStyle = col;
      for (let i = 0; i < 9; i++) {
        const hgt = snap(26 + hash(k * 7 + i) * 40);
        ctx.fillRect(x + i * CELL * 3, h - hgt, CELL * 2, hgt);
      }
      ctx.fillStyle = lighten(col, 0.14);
      ctx.fillRect(x, h - CELL * 2, CELL * 27, CELL);
    } else {
      // tảng đá gãy
      ctx.fillStyle = col;
      ctx.fillRect(x, h - 60, snap(70), 60);
      ctx.fillRect(x + snap(14), h - 84, snap(42), 24);
      ctx.fillStyle = lighten(col, 0.12);
      ctx.fillRect(x + snap(14), h - 84, snap(42), CELL);
    }
  }
  ctx.restore();
  // đáy tối dần
  ctx.fillStyle = alpha('#150e20', 0.5);
  ctx.fillRect(0, h - CELL * 4, w, CELL * 4);
  dither(ctx, 0, h - 64, w, 48, alpha('#150e20', 0.5), 0.4, CELL);
}

/**
 * Bóng phản chiếu của một đơn vị trên nền ẩm.
 * Cố tình KHÔNG dùng `ctx.filter = blur()`: bộ lọc canvas buộc trình duyệt
 * dựng thêm một lớp riêng cho mỗi lần gọi, và với hai mươi đơn vị mỗi khung
 * hình nó kéo tốc độ khung xuống dưới 5 fps trên máy không có GPU.
 */
export function withReflection(
  ctx: CanvasRenderingContext2D, x: number, groundY: number, opacity: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, groundY + 2);
  ctx.scale(1, -0.38);
  paint(ctx);
  ctx.restore();
}

export { mix };
