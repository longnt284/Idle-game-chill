// ============ NGUYÊN THỦY VẼ PIXEL-ART ============
// Toàn bộ đồ hoạ game được dựng trên một lưới ô vuông giống Stardew Valley:
// mỗi "ô pixel" là một hình chữ nhật đặc, viền tối, và chỉ ba tông sáng-tối.
// Không gradient mượt, không blur — thứ tạo ra cảm giác pixel là VIỀN và
// BƯỚC NHẢY MÀU, nên mọi hàm ở đây đều bám hai nguyên tắc đó.

import { darken, lighten, mix } from './color';

/** Cạnh một ô pixel (đơn vị canvas) khi nhân vật ở scale 1. */
export const ART = 3;

/** Màu viền chung — nâu tím sẫm thay vì đen tuyền, giữ được hơi ấm. */
export const OUTLINE = '#2c1f2b';

export interface Ramp {
  /** Viền ngoài. */
  out: string;
  /** Vùng đổ bóng. */
  dark: string;
  base: string;
  /** Vùng đón sáng (nguồn sáng ở trên–trái). */
  lite: string;
  /** Điểm sáng nhất, dùng rất tiết kiệm. */
  hi: string;
}

const rampCache = new Map<string, Ramp>();
/**
 * Dựng bảng 5 tông từ một màu gốc.
 * Ghi nhớ lại vì renderer gọi hàm này hàng trăm lần mỗi khung hình mà số màu
 * gốc thực tế chỉ vài chục.
 */
export function ramp(base: string): Ramp {
  const hit = rampCache.get(base);
  if (hit) return hit;
  const out: Ramp = {
    out: mix(darken(base, 0.62), OUTLINE, 0.55),
    dark: darken(base, 0.3),
    base,
    lite: lighten(base, 0.2),
    hi: lighten(base, 0.42),
  };
  rampCache.set(base, out);
  return out;
}

/** Một ô pixel đặc. Toạ độ tính bằng ô, không phải pixel màn hình. */
export function r(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string,
): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

/**
 * Khối có viền và hai dải sáng-tối.
 * Đây là đơn vị dựng hình chính: thân, tay, chân, đầu đều là vài khối như vậy
 * xếp cạnh nhau, nên chỉ cần đổi tham số `p` là đổi được chất liệu cả bộ.
 */
export function box(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: Ramp,
  shade = true,
): void {
  r(ctx, x - 1, y - 1, w + 2, h + 2, p.out);
  r(ctx, x, y, w, h, p.base);
  if (!shade || w < 2 || h < 2) return;
  r(ctx, x, y, w - 1, 1, p.lite);
  r(ctx, x, y, 1, h - 1, p.lite);
  r(ctx, x + w - 1, y + 1, 1, h - 1, p.dark);
  r(ctx, x + 1, y + h - 1, w - 1, 1, p.dark);
}

/**
 * Khối bo góc — cắt bốn ô góc đi.
 * Dùng cho đầu và những khối tròn: pixel-art không có đường cong, cái tạo ra
 * cảm giác tròn chính là việc bỏ đúng bốn ô góc này.
 */
export function roundBox(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: Ramp,
): void {
  // viền: hai chữ nhật lồng nhau tạo hình bo góc
  r(ctx, x, y - 1, w, h + 2, p.out);
  r(ctx, x - 1, y, w + 2, h, p.out);
  // ruột
  r(ctx, x + 1, y, w - 2, h, p.base);
  r(ctx, x, y + 1, w, h - 2, p.base);
  // sáng trên–trái, tối dưới–phải
  r(ctx, x + 1, y, w - 3, 1, p.lite);
  r(ctx, x, y + 1, 1, h - 3, p.lite);
  r(ctx, x + w - 1, y + 2, 1, h - 4, p.dark);
  r(ctx, x + 2, y + h - 1, w - 3, 1, p.dark);
}

/** Hình thoi/kim cương đặc — dùng cho ngọc, hạt sáng, mắt quái. */
export function diamond(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, col: string,
): void {
  ctx.fillStyle = col;
  for (let i = 0; i < rad; i++) {
    const w = (rad - i) * 2 - 1;
    ctx.fillRect(cx - (rad - i) + 0.5, cy - i - 1, w, 1);
    if (i > 0) ctx.fillRect(cx - (rad - i) + 0.5, cy + i, w, 1);
  }
}

/**
 * Quầng sáng dạng bậc thang.
 * Thay cho gradient radial: ba vòng vuông lồng nhau với alpha giảm dần. Nhìn
 * đúng chất pixel và rẻ hơn nhiều so với `createRadialGradient` mỗi khung hình.
 */
export function pxGlow(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, col: string, strength = 1,
): void {
  if (rad <= 0) return;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 3; i >= 1; i--) {
    const k = i / 3;
    ctx.globalAlpha = a0 * 0.16 * strength * (1.15 - k * 0.6);
    ctx.fillStyle = col;
    const rr = rad * k;
    ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  ctx.restore();
  ctx.globalAlpha = a0;
}

/** Vòng tròn xấp xỉ bằng ô vuông — dùng cho trận đồ, vòng nổ. */
export function pxRing(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rad: number, squash: number,
  col: string, steps = 16,
): void {
  ctx.fillStyle = col;
  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    ctx.fillRect(
      Math.round(cx + Math.cos(ang) * rad),
      Math.round(cy + Math.sin(ang) * rad * squash),
      1, 1,
    );
  }
}

/**
 * Dệt nhiễu dạng bàn cờ (dither) giữa hai màu — cách chuyển sắc kinh điển của
 * pixel-art, thay cho gradient. `k` là mật độ ô màu thứ hai (0..1).
 */
export function dither(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  col: string, k: number, cell = 1,
): void {
  if (k <= 0) return;
  ctx.fillStyle = col;
  const step = cell * 2;
  for (let yy = 0; yy < h; yy += step) {
    for (let xx = 0; xx < w; xx += step) {
      // mật độ thấp: chỉ 1 trong 4 ô; mật độ cao: 3 trong 4
      ctx.fillRect(x + xx, y + yy, cell, cell);
      if (k > 0.35) ctx.fillRect(x + xx + cell, y + yy + cell, cell, cell);
      if (k > 0.7) ctx.fillRect(x + xx + cell, y + yy, cell, cell);
    }
  }
}

/** Hash tất định 1 chiều → [0,1). Giữ chi tiết cảnh ổn định giữa các khung. */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
