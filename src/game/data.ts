// ============ DỮ LIỆU GAME ============
// Tách khỏi engine để mọi hằng số cân bằng nằm một chỗ, dễ soát lỗi số học.

import type { ChibiLook, HairStyle, WeaponKind, AccessoryKind } from './types';

export type { ChibiLook } from './types';

// ---------- định dạng số ----------
const UNITS: Array<[number, string]> = [
  [1e33, 'Dc'], [1e30, 'No'], [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'],
  [1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K'],
];
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return `-${fmt(-n)}`;
  for (const [v, s] of UNITS) {
    if (n >= v) {
      const x = n / v;
      return (x >= 100 ? Math.floor(x).toString() : x.toFixed(1)) + s;
    }
  }
  return Math.floor(n).toString();
}

// ---------- cấu trúc tầng ----------
/**
 * Hầm ngục cốt truyện dài **200 tầng** (trước đây 100). Vực Vô Tận chỉ mở ra
 * SAU mốc này, nên toàn bộ nhánh `endlessMul`/`modeFoeMul` của engine tự động
 * lùi theo — không có chỗ nào trong game hard-code con số 100 nữa.
 */
export const TOTAL_FLOORS = 200;
export const WAVES_PER_FLOOR = 7;
export const MAX_PARTY = 50;
/**
 * Số đồng hành đứng trực tiếp trên sân; số còn lại thành đội tiếp viện.
 * 12 → **10**, và mười chỗ đó bị chia cứng theo hàng (xem `LANE_CAP` trong
 * engine): hàng đầu 4, hàng giữa 3, hàng sau 3. Nhờ vậy "mang ai ra trận"
 * không còn là xếp theo lực chiến nữa mà là bài toán vị trí.
 */
export const MAX_FIELD = 10;

/** Tầng 1–30 mỗi tầng một boss; từ 31 trở đi cứ 10 tầng một boss. */
export function hasBossOnFloor(floorIdx: number): boolean {
  return floorIdx < 30 ? true : floorIdx % 10 === 9;
}
/** Số boss "chặng sau" (tầng 31–200) — dùng để xoay vòng ở Vực Vô Tận. */
export const LATE_BOSS_COUNT = (TOTAL_FLOORS - 30) / 10;
export function bossIndexForFloor(floorIdx: number): number {
  if (floorIdx < 30) return floorIdx;
  if (floorIdx < TOTAL_FLOORS) return 30 + Math.floor((floorIdx - 30) / 10);
  // Vực Vô Tận xoay lại toàn bộ dàn boss chặng sau, không chỉ bảy con đầu.
  return 30 + ((floorIdx - TOTAL_FLOORS) % LATE_BOSS_COUNT);
}
export function floorNameOf(floorIdx: number): string {
  if (floorIdx < FLOOR_NAMES.length) return FLOOR_NAMES[floorIdx];
  return `Vực Vô Tận ${floorIdx - FLOOR_NAMES.length + 1}`;
}
/**
 * Sau khi qua tầng (index) → mở chương truyện tương ứng.
 * Hai mốc cuối (129, 179) là hai chương mới của chặng 101–200.
 */
export const STORY_AFTER: Record<number, number> = {
  9: 1, 19: 2, 28: 3, 39: 4, 69: 5, 89: 6, 129: 7, 179: 8,
};

// ---------- độ hiếm ----------
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITY: Record<Rarity, { name: string; color: string; glow: string; stars: number }> = {
  common: { name: 'Thường', color: '#9db0c4', glow: '#4a5a6e', stars: 1 },
  rare: { name: 'Hiếm', color: '#3fb9ff', glow: '#1868a8', stars: 2 },
  epic: { name: 'Cực Hiếm', color: '#ffb43c', glow: '#a86414', stars: 3 },
  legendary: { name: 'Huyền Thoại', color: '#ff4fd8', glow: '#8a1e6e', stars: 4 },
  mythic: { name: 'Thần Thoại', color: '#7dff5a', glow: '#2a9e1e', stars: 5 },
};
export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
export const rarityIdx = (r: Rarity): number => RARITY_ORDER.indexOf(r);

// ---------- kỹ năng ----------
export type SkillId =
  | 'skinwall' | 'double' | 'pierce' | 'splash' | 'stun' | 'heal'
  | 'crit' | 'lifesteal' | 'buff' | 'thorns'
  | 'meteor' | 'execute' | 'strongheal' | 'berserk' | 'freeze'
  | 'holysplash' | 'flurry' | 'annihilate'
  | 'greed' | 'prospect';

export interface CompanionSkill { id: SkillId; name: string; desc: string }

export type Pos = 'front' | 'mid' | 'back';

export interface CompanionDef {
  id: string; name: string; title: string;
  role: string; school: string; pos: Pos; rarity: Rarity;
  atkBase: number; hpBase: number; atkSpd: number; ranged: boolean;
  crit: number;
  skill: CompanionSkill;
  look: ChibiLook;
}

function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(((n >> 16) & 255) * (1 + amt))}${to(((n >> 8) & 255) * (1 + amt))}${to((n & 255) * (1 + amt))}`;
}

export const COMPANIONS: CompanionDef[] = [
  // ---- THƯỜNG ----
  {
    id: 'bram', name: 'Bram', title: 'Bức Tường Thép', role: 'Đấu Sĩ', school: 'Cuồng Nộ', pos: 'front', rarity: 'common',
    atkBase: 7, hpBase: 130, atkSpd: 0.85, ranged: false, crit: 0.05,
    skill: { id: 'skinwall', name: 'Bì Thạch', desc: 'Mình đồng da sắt — nhận ít hơn 30% sát thương.' },
    look: { hair: '#7a5230', outfit: '#8a4a3a', outfit2: '#5e3226', skin: '#e8b48a', eyes: '#4a2e1a', hairStyle: 'short', weapon: 'shield', accessory: 'none', aura: '#9db0c4' },
  },
  {
    id: 'finn', name: 'Finn', title: 'Song Kiếm Gió', role: 'Kiếm Sĩ', school: 'Phong', pos: 'front', rarity: 'common',
    atkBase: 9, hpBase: 95, atkSpd: 1.1, ranged: false, crit: 0.08,
    skill: { id: 'double', name: 'Song Kiếm', desc: 'Mỗi đòn đánh chém thêm một nhát (70% sát thương).' },
    look: { hair: '#5aa0d0', outfit: '#3a6e5a', outfit2: '#274e40', skin: '#f0c49a', eyes: '#1e5a8a', hairStyle: 'spiky', weapon: 'daggers', accessory: 'headband', aura: '#9db0c4' },
  },
  {
    id: 'toto', name: 'Tô Tô', title: 'Mũi Tên Xuyên', role: 'Cung Thủ', school: 'Xuyên Tâm', pos: 'back', rarity: 'common',
    atkBase: 9, hpBase: 70, atkSpd: 1.15, ranged: true, crit: 0.1,
    skill: { id: 'pierce', name: 'Xuyên Phá', desc: 'Mũi tên xuyên qua, trúng thêm 1 mục tiêu phía sau.' },
    look: { hair: '#e8a04a', outfit: '#a86428', outfit2: '#6e4218', skin: '#f5d0a8', eyes: '#8a5a1e', hairStyle: 'twin', weapon: 'bow', accessory: 'ears', aura: '#9db0c4' },
  },
  {
    id: 'momo', name: 'Momo', title: 'Đóm Lửa Nhỏ', role: 'Pháp Sư', school: 'Viên Hỏa', pos: 'back', rarity: 'common',
    atkBase: 11, hpBase: 65, atkSpd: 0.9, ranged: true, crit: 0.05,
    skill: { id: 'splash', name: 'Bùng Cháy', desc: 'Phép nổ lan, gây 60% sát thương lên kẻ địch xung quanh.' },
    look: { hair: '#ff8a5a', outfit: '#c8452e', outfit2: '#7e2c1c', skin: '#ffe0c0', eyes: '#d0452a', hairStyle: 'bun', weapon: 'staff', accessory: 'none', aura: '#9db0c4' },
  },
  {
    id: 'gau', name: 'Gấu Nhỏ', title: 'Thiết Quyền', role: 'Đấu Sĩ', school: 'Thiết Quyền', pos: 'front', rarity: 'common',
    atkBase: 8, hpBase: 110, atkSpd: 0.9, ranged: false, crit: 0.05,
    skill: { id: 'stun', name: 'Choáng Váng', desc: '20% cơ hội đấm choáng kẻ địch 0.5 giây.' },
    look: { hair: '#6a4a2e', outfit: '#9a7a4a', outfit2: '#5e4a2a', skin: '#e0a878', eyes: '#3a2412', hairStyle: 'mohawk', weapon: 'none', accessory: 'ears', aura: '#9db0c4' },
  },
  {
    id: 'pip', name: 'Pip', title: 'Ngọn Đèn Nhỏ', role: 'Hỗ Trợ', school: 'Thánh Quang', pos: 'back', rarity: 'common',
    atkBase: 6, hpBase: 75, atkSpd: 1.0, ranged: true, crit: 0.03,
    skill: { id: 'heal', name: 'Hồi Máu', desc: 'Mỗi đòn đánh hồi máu cho đồng đội thấp máu nhất (40% sát thương).' },
    look: { hair: '#ffe9a8', outfit: '#e8e0c8', outfit2: '#a89e80', skin: '#ffe8d0', eyes: '#7a9a3a', hairStyle: 'bun', weapon: 'orb', accessory: 'halo', aura: '#9db0c4' },
  },
  // ---- HIẾM ----
  {
    id: 'lyra', name: 'Lyra', title: 'Cung Thủ Lôi Điện', role: 'Cung Thủ', school: 'Lôi Điện', pos: 'back', rarity: 'rare',
    atkBase: 15, hpBase: 95, atkSpd: 1.2, ranged: true, crit: 0.12,
    skill: { id: 'crit', name: 'Lôi Tiễn', desc: '+15% chí mạng, mũi tên xuyên thêm 1 mục tiêu.' },
    look: { hair: '#ffd76e', outfit: '#4a7aa8', outfit2: '#2e4e70', skin: '#f5cfa8', eyes: '#2a7ad0', hairStyle: 'pony', weapon: 'bow', accessory: 'none', cape: '#2e4e70', aura: '#3fb9ff' },
  },
  {
    id: 'rhea', name: 'Rhea', title: 'Nữ Hoàng Băng', role: 'Pháp Sư', school: 'Băng Giá', pos: 'back', rarity: 'rare',
    atkBase: 15, hpBase: 85, atkSpd: 0.95, ranged: true, crit: 0.06,
    skill: { id: 'freeze', name: 'Đóng Băng', desc: '20% cơ hội đóng băng kẻ địch 0.5 giây.' },
    look: { hair: '#a8d8f0', outfit: '#5a8ac8', outfit2: '#38588a', skin: '#f0e0e8', eyes: '#3a8ad0', hairStyle: 'long', weapon: 'staff', accessory: 'crown', aura: '#3fb9ff' },
  },
  {
    id: 'kuro', name: 'Kuro', title: 'Bóng Đêm Cười', role: 'Sát Thủ', school: 'Ảnh Sát', pos: 'mid', rarity: 'rare',
    atkBase: 18, hpBase: 80, atkSpd: 1.4, ranged: false, crit: 0.15,
    skill: { id: 'crit', name: 'Điểm Yếu', desc: '+18% chí mạng, đòn chí mạng nhân 2.5 sát thương.' },
    look: { hair: '#3a3a4a', outfit: '#2a2a3a', outfit2: '#181824', skin: '#e8c8a8', eyes: '#d0303a', hairStyle: 'wild', weapon: 'daggers', accessory: 'mask', aura: '#3fb9ff' },
  },
  {
    id: 'fenrir', name: 'Fenrir', title: 'Sói Xám', role: 'Đấu Sĩ', school: 'Huyết Nguyệt', pos: 'front', rarity: 'rare',
    atkBase: 14, hpBase: 120, atkSpd: 1.0, ranged: false, crit: 0.1,
    skill: { id: 'lifesteal', name: 'Hút Máu', desc: 'Hồi máu bằng 5% sát thương gây ra (trần hút máu toàn đội 10%).' },
    look: { hair: '#9aa0b0', outfit: '#5a6070', outfit2: '#3a3e4a', skin: '#d8b898', eyes: '#e8c83a', hairStyle: 'wild', weapon: 'spear', accessory: 'ears', cape: '#3a3e4a', aura: '#3fb9ff' },
  },
  {
    id: 'aria', name: 'Aria', title: 'Tiếng Hát Chiến Trường', role: 'Hỗ Trợ', school: 'Thánh Quang', pos: 'back', rarity: 'rare',
    atkBase: 12, hpBase: 90, atkSpd: 1.0, ranged: true, crit: 0.05,
    skill: { id: 'buff', name: 'Phúc Lành', desc: 'Tăng 12% Công cho TOÀN ĐỘI (cộng dồn, tối đa +150%).' },
    look: { hair: '#f0b8d8', outfit: '#e8d8f0', outfit2: '#a888c0', skin: '#ffe8e0', eyes: '#8a4ac0', hairStyle: 'long', weapon: 'orb', accessory: 'halo', aura: '#3fb9ff' },
  },
  {
    id: 'rocky', name: 'Rocky', title: 'Gai Nham Thạch', role: 'Đấu Sĩ', school: 'Nham Thạch', pos: 'front', rarity: 'rare',
    atkBase: 11, hpBase: 150, atkSpd: 0.75, ranged: false, crit: 0.04,
    skill: { id: 'thorns', name: 'Phản Đòn', desc: 'Kẻ đánh trúng Rocky nhận lại 60% sát thương.' },
    look: { hair: '#7a7a6a', outfit: '#8a7a5a', outfit2: '#5a5040', skin: '#c8a888', eyes: '#e8783a', hairStyle: 'mohawk', weapon: 'none', accessory: 'horns', aura: '#3fb9ff' },
  },
  {
    id: 'zilla', name: 'Zilla', title: 'Bàn Tay Vàng', role: 'Hỗ Trợ', school: 'Thương Hội', pos: 'mid', rarity: 'rare',
    atkBase: 13, hpBase: 92, atkSpd: 1.05, ranged: true, crit: 0.07,
    skill: { id: 'greed', name: 'Tham Lam', desc: 'Tăng 20% Vàng nhặt được cho cả đội (cộng dồn).' },
    look: { hair: '#ffd23c', outfit: '#8a6a1e', outfit2: '#4e3c10', skin: '#f0d8a8', eyes: '#c89a1e', hairStyle: 'short', weapon: 'orb', accessory: 'crown', aura: '#3fb9ff' },
  },
  // ---- CỰC HIẾM ----
  {
    id: 'mira', name: 'Mira', title: 'Pháp Sư Thiên Thạch', role: 'Pháp Sư', school: 'Lôi Điện', pos: 'back', rarity: 'epic',
    atkBase: 26, hpBase: 110, atkSpd: 1.0, ranged: true, crit: 0.1,
    skill: { id: 'meteor', name: 'Thiên Thạch', desc: 'Cứ 4 đòn gọi thiên thạch nổ diện rộng ×2.5 sát thương.' },
    look: { hair: '#b878e8', outfit: '#6a3aa8', outfit2: '#42246e', skin: '#f0d8c0', eyes: '#c84ae8', hairStyle: 'long', weapon: 'staff', accessory: 'crown', cape: '#42246e', aura: '#ffb43c' },
  },
  {
    id: 'hana', name: 'Hana', title: 'Lưỡi Hái Trăng Máu', role: 'Sát Thủ', school: 'Huyết Nguyệt', pos: 'mid', rarity: 'epic',
    atkBase: 30, hpBase: 100, atkSpd: 1.35, ranged: false, crit: 0.18,
    skill: { id: 'execute', name: 'Tử Hình', desc: 'Gấp đôi sát thương lên kẻ địch dưới 30% máu.' },
    look: { hair: '#e85a7a', outfit: '#8a1e3a', outfit2: '#4e1222', skin: '#f5d8c8', eyes: '#e81e4a', hairStyle: 'pony', weapon: 'daggers', accessory: 'none', cape: '#4e1222', aura: '#ffb43c' },
  },
  {
    id: 'yuki', name: 'Yuki', title: 'Hiền Nhân Tuyết', role: 'Hiền Nhân', school: 'Băng Tuyết', pos: 'back', rarity: 'epic',
    atkBase: 18, hpBase: 120, atkSpd: 0.95, ranged: true, crit: 0.05,
    skill: { id: 'strongheal', name: 'Cứu Thương', desc: 'Mỗi đòn đánh hồi 90% sát thương thành máu cho đồng đội.' },
    look: { hair: '#f0f4ff', outfit: '#a8c8e8', outfit2: '#6a8ab0', skin: '#fff0e8', eyes: '#4a9ad8', hairStyle: 'bun', weapon: 'staff', accessory: 'halo', aura: '#ffb43c' },
  },
  {
    id: 'orin', name: 'Orin', title: 'Kiếm Cuồng Nộ', role: 'Kiếm Sĩ', school: 'Cuồng Nộ', pos: 'front', rarity: 'epic',
    atkBase: 28, hpBase: 130, atkSpd: 1.1, ranged: false, crit: 0.12,
    skill: { id: 'berserk', name: 'Cuồng Chiến', desc: 'Dưới 50% máu: sát thương ×1.6.' },
    look: { hair: '#d05a2a', outfit: '#a83a1e', outfit2: '#642212', skin: '#e8b090', eyes: '#e8a01e', hairStyle: 'spiky', weapon: 'sword', accessory: 'horns', aura: '#ffb43c' },
  },
  {
    id: 'vex', name: 'Vex', title: 'Ấn Phong Ấn', role: 'Pháp Sư', school: 'Phong Ấn', pos: 'back', rarity: 'epic',
    atkBase: 24, hpBase: 105, atkSpd: 1.0, ranged: true, crit: 0.08,
    skill: { id: 'freeze', name: 'Trọng Lực', desc: '20% cơ hội đè bẹp — kẻ địch bất động 0.5 giây, nổ lan 50%.' },
    look: { hair: '#5a5a7a', outfit: '#3a3a5e', outfit2: '#22223a', skin: '#d8c8b8', eyes: '#a8a8e8', hairStyle: 'hood', weapon: 'orb', accessory: 'mask', aura: '#ffb43c' },
  },
  {
    id: 'nova', name: 'Nova', title: 'Người Dò Ngọc', role: 'Hiền Nhân', school: 'Tinh Vân', pos: 'mid', rarity: 'epic',
    atkBase: 22, hpBase: 108, atkSpd: 1.05, ranged: true, crit: 0.09,
    skill: { id: 'prospect', name: 'Dò Ngọc', desc: 'Tăng 25% tỉ lệ rơi Ngọc Huyết Nguyệt (cộng dồn).' },
    look: { hair: '#8cdcff', outfit: '#2a4a7a', outfit2: '#16294a', skin: '#f0dcc8', eyes: '#7de0ff', hairStyle: 'pony', weapon: 'staff', accessory: 'none', cape: '#16294a', aura: '#ffb43c' },
  },
  // ---- HUYỀN THOẠI ----
  {
    id: 'seraphina', name: 'Seraphina', title: 'Thiên Sứ Giáng Lâm', role: 'Thiên Sứ', school: 'Thần Phạt', pos: 'back', rarity: 'legendary',
    atkBase: 42, hpBase: 150, atkSpd: 1.15, ranged: true, crit: 0.15,
    skill: { id: 'holysplash', name: 'Thánh Vực', desc: 'Nổ thánh quang diện rộng + tăng 12% Công đội + hồi máu đồng đội.' },
    look: { hair: '#fff4c8', outfit: '#fffaf0', outfit2: '#d8c888', skin: '#fff0e0', eyes: '#e8b83a', hairStyle: 'long', weapon: 'orb', accessory: 'halo', cape: '#f0e8c8', aura: '#ff4fd8' },
  },
  {
    id: 'kagerou', name: 'Kagerou', title: 'Vô Ảnh Sát Thủ', role: 'Sát Thủ', school: 'Vô Ảnh', pos: 'mid', rarity: 'legendary',
    atkBase: 48, hpBase: 120, atkSpd: 1.7, ranged: false, crit: 0.25,
    skill: { id: 'flurry', name: 'Loạn Trảm', desc: 'Chém 2 nhát liên hoàn, +25% chí mạng, tốc đánh +20%.' },
    look: { hair: '#2a2e3a', outfit: '#3a4258', outfit2: '#1e2230', skin: '#e8d0b8', eyes: '#3ae8c8', hairStyle: 'wild', weapon: 'daggers', accessory: 'mask', cape: '#1e2230', aura: '#ff4fd8' },
  },
  {
    id: 'vulcan', name: 'Vulcan', title: 'Chiến Thần Viêm Vương', role: 'Chiến Thần', school: 'Viêm Vương', pos: 'front', rarity: 'legendary',
    atkBase: 44, hpBase: 200, atkSpd: 1.0, ranged: false, crit: 0.15,
    skill: { id: 'annihilate', name: 'Diệt Thế', desc: 'Chém lan diện rộng + Tử Hình kẻ dưới 30% máu + phản đòn 60%.' },
    look: { hair: '#ff5a1e', outfit: '#8a2a12', outfit2: '#4a160a', skin: '#e0a878', eyes: '#ffd23a', hairStyle: 'spiky', weapon: 'sword', accessory: 'horns', cape: '#4a160a', aura: '#ff4fd8' },
  },
];

// ---------- sinh thêm 50 đồng hành ----------
(function genCompanions(): void {
  const NAMES = [
    'Aizen', 'Bella', 'Cyrus', 'Dahlia', 'Ezra', 'Freya', 'Gideon', 'Hazel', 'Iris', 'Jasper',
    'Kira', 'Lorelei', 'Magnus', 'Nadia', 'Orion', 'Petra', 'Quinn', 'Rowan', 'Selene', 'Thorne',
    'Ursa', 'Vesper', 'Wren', 'Xander', 'Yara', 'Zephyrine', 'Alaric', 'Brynhild', 'Cassius', 'Delphine',
    'Elias', 'Faye', 'Gawain', 'Hestia', 'Isolde', 'Jareth', 'Kaia', 'Lucian', 'Maeve', 'Nyx',
    'Oberon', 'Persephone', 'Ragnar', 'Sable', 'Titan', 'Undine', 'Valka', 'Wyatt', 'Xenos', 'Ysolde',
  ];
  const ROLES = ['Kiếm Sĩ', 'Pháp Sư', 'Cung Thủ', 'Đấu Sĩ', 'Sát Thủ', 'Hỗ Trợ', 'Hiền Nhân', 'Kỵ Sĩ'];
  const SCHOOLS = ['Huyết Nguyệt', 'Lôi Điện', 'Băng Giá', 'Viêm Vương', 'Thánh Quang', 'Ảnh Sát', 'Nham Thạch', 'Phong Bạo', 'Hư Không', 'Thiết Quyền'];
  const SKILLSET: CompanionSkill[] = [
    { id: 'double', name: 'Song Trảm', desc: 'Mỗi đòn đánh chém thêm một nhát (70% sát thương).' },
    { id: 'pierce', name: 'Xuyên Thấu', desc: 'Đòn đánh xuyên thêm 1 mục tiêu.' },
    { id: 'splash', name: 'Bùng Nổ', desc: 'Gây 60% sát thương lan ra kẻ địch xung quanh.' },
    { id: 'stun', name: 'Đánh Choáng', desc: '20% cơ hội làm choáng kẻ địch 0.5 giây.' },
    { id: 'heal', name: 'Trị Liệu', desc: 'Hồi máu cho đồng đội thấp máu nhất (40% sát thương).' },
    { id: 'crit', name: 'Tử Huyệt', desc: '+18% chí mạng, chí mạng nhân 2.5 sát thương.' },
    { id: 'lifesteal', name: 'Hút Hồn', desc: 'Hồi máu bằng 5% sát thương gây ra (trần hút máu toàn đội 10%).' },
    { id: 'buff', name: 'Cường Hóa', desc: 'Tăng 12% Công cho toàn đội (cộng dồn).' },
    { id: 'thorns', name: 'Gai Góc', desc: 'Kẻ đánh trúng nhận lại 60% sát thương.' },
    { id: 'meteor', name: 'Thiên Thạch', desc: 'Cứ 4 đòn gọi thiên thạch nổ diện rộng ×2.5.' },
    { id: 'execute', name: 'Kết Liễu', desc: 'Gấp đôi sát thương lên kẻ dưới 30% máu.' },
    { id: 'strongheal', name: 'Đại Trị Liệu', desc: 'Hồi 90% sát thương thành máu cho đồng đội.' },
    { id: 'berserk', name: 'Cuồng Chiến', desc: 'Dưới 50% máu tăng 60% sát thương.' },
    { id: 'freeze', name: 'Băng Phong', desc: '20% cơ hội đóng băng kẻ địch 0.5 giây.' },
    { id: 'flurry', name: 'Loạn Vũ', desc: 'Chém 2 nhát liên hoàn, +25% chí mạng, tốc đánh +20%.' },
    { id: 'annihilate', name: 'Tận Diệt', desc: 'Chém lan + Tử Hình kẻ dưới 30% máu + phản đòn 60%.' },
  ];
  const HAIRS = ['#2a2a33', '#ffd76e', '#a8d8f0', '#3a3a4a', '#9aa0b0', '#f0b8d8', '#b878e8', '#e85a7a', '#f5f5f0', '#ff8a3c', '#5ae8c8', '#c83a3a', '#e8e8f0', '#7a5ae8', '#3ae85a'];
  const OUTFITS = ['#3a3a46', '#4a7aa8', '#5a8ac8', '#2a2a3a', '#5a6070', '#c8b0e0', '#6a3aa8', '#8a1e3a', '#b8b8c8', '#a8542a', '#2a8a6a', '#8a2a2a', '#9a9ab0', '#5a3aa8', '#2a8a3a'];
  const STYLES: HairStyle[] = ['spiky', 'long', 'bun', 'hood', 'wild', 'pony', 'twin', 'short', 'mohawk'];
  const WEAPONS_L: WeaponKind[] = ['sword', 'bow', 'staff', 'daggers', 'orb', 'shield', 'spear'];
  const ACCESS: AccessoryKind[] = ['none', 'halo', 'horns', 'crown', 'mask', 'ears', 'headband'];
  const AURAS = ['#9db0c4', '#3fb9ff', '#ffb43c', '#ff4fd8', '#7dff5a'];
  const SKINS_TONE = ['#e8bd93', '#f0c49a', '#f5d0a8', '#ffe0c0', '#e0a878', '#d8b898', '#f5cfa8', '#ffe8d0'];
  const POSPOOL: Pos[] = ['front', 'mid', 'back'];

  for (let i = 0; i < NAMES.length; i++) {
    const n = NAMES[i];
    const tierRoll = i % 10;
    const rarity: Rarity = i >= 44 ? 'mythic' : tierRoll < 4 ? 'common' : tierRoll < 7 ? 'rare' : tierRoll < 9 ? 'epic' : 'legendary';
    const rIdx = rarityIdx(rarity);
    const skill = SKILLSET[i % SKILLSET.length];
    const pos = POSPOOL[i % 3];
    // Cận chiến ở hàng sau sẽ tự xông lên, nên mọi vị trí đều dùng được cả hai kiểu.
    const ranged = pos === 'back' || (pos === 'mid' && i % 2 === 1);
    const hair = HAIRS[i % HAIRS.length];
    const outfit = OUTFITS[i % OUTFITS.length];
    const mul = 1 + rIdx * 0.55;
    COMPANIONS.push({
      id: `gen_${n.toLowerCase()}`,
      name: n,
      title: `Chiến Binh ${SCHOOLS[i % SCHOOLS.length]}`,
      role: ROLES[i % ROLES.length],
      school: SCHOOLS[i % SCHOOLS.length],
      pos, rarity,
      atkBase: Math.round((8 + (i % 7) * 2) * mul),
      hpBase: Math.round((80 + (i % 5) * 25) * mul),
      atkSpd: 0.85 + (i % 4) * 0.12,
      ranged,
      crit: 0.05 + rIdx * 0.03,
      skill: { ...skill },
      look: {
        hair, outfit, outfit2: shadeHex(outfit, -0.35), skin: SKINS_TONE[i % SKINS_TONE.length],
        eyes: AURAS[rIdx], hairStyle: STYLES[i % STYLES.length], weapon: WEAPONS_L[i % WEAPONS_L.length],
        accessory: ACCESS[i % ACCESS.length], aura: AURAS[rIdx],
        cape: rIdx >= 2 ? shadeHex(outfit, -0.5) : undefined,
      },
    });
  }
})();

// ---------- skin của Kael ----------
/**
 * `source` quyết định con đường sở hữu, và nó là ranh giới cứng:
 * - `gacha` — quay ra từ Đài Triệu Hồi hoặc mua thẳng bằng Ngọc.
 * - `login` — CHỈ ghép được từ Mảnh Trang Phục nhặt khi điểm danh. Ngọc không
 *   mua được, gacha không quay ra. Đây là phần thưởng cho việc quay lại đều đặn,
 *   nên nếu để lọt vào bể gacha thì toàn bộ ý nghĩa của nó biến mất.
 * - `shop` — CHỈ mua ở Cửa Hàng bằng Vàng **và** Ngọc cùng lúc. Cũng không
 *   quay ra được: đây là đích đến dài hạn của việc cày, nên nếu gacha trả ra
 *   thì giá tiền của nó thành vô nghĩa.
 * - `trial` — CHỈ đổi bằng Huy Hiệu Tháp Thử Thách. Vàng và Ngọc không mua
 *   được: đây là thứ chứng minh đã qua tháp, mua được thì hết ý nghĩa.
 */
export type SkinSource = 'gacha' | 'login' | 'shop' | 'trial' | 'rollshop' | 'summon';
export interface SkinDef {
  id: string; name: string; desc: string; source: SkinSource; look: ChibiLook;
}
export const SKINS: SkinDef[] = [
  {
    id: 'default', name: 'Kiếm Sĩ Đen', desc: 'Bộ giáp ám đen nhuốm máu trận mạc.', source: 'gacha',
    look: { hair: '#2a2a33', outfit: '#3a3a46', outfit2: '#22222c', skin: '#e8bd93', eyes: '#4a3520', hairStyle: 'spiky', weapon: 'sword', accessory: 'none', cape: '#3a1520', aura: '#c2172f' },
  },
  {
    id: 'crimson', name: 'Huyết Nguyệt Cuồng Chiến', desc: 'Giáp đỏ rực như trăng máu đêm thực nhật.', source: 'gacha',
    look: { hair: '#f0f0f5', outfit: '#8a1626', outfit2: '#4e0c16', skin: '#e8bd93', eyes: '#e81e3a', hairStyle: 'spiky', weapon: 'sword', accessory: 'horns', cape: '#5a0a16', aura: '#ff3b52' },
  },
  {
    id: 'gold', name: 'Thánh Kỵ Sĩ', desc: 'Giáp vàng ánh kim của đoàn kỵ sĩ vương đô.', source: 'gacha',
    look: { hair: '#e8c25a', outfit: '#d8b848', outfit2: '#8a7428', skin: '#e8bd93', eyes: '#2a5a8a', hairStyle: 'short', weapon: 'sword', accessory: 'crown', cape: '#c83030', aura: '#ffd23c' },
  },
  {
    id: 'shadow', name: 'Ảnh Sát Giả', desc: 'Tan vào bóng tối — chỉ còn ánh mắt đỏ.', source: 'gacha',
    look: { hair: '#1a1a24', outfit: '#24243a', outfit2: '#12121e', skin: '#d8b898', eyes: '#e81e3a', hairStyle: 'hood', weapon: 'daggers', accessory: 'mask', cape: '#161628', aura: '#8a4ae8' },
  },
  {
    id: 'void', name: 'Khởi Nguồn Hư Không', desc: 'Kẻ đã nhìn thấy đáy vực và bước ra nguyên vẹn.', source: 'gacha',
    look: { hair: '#c9a8ff', outfit: '#241638', outfit2: '#140a20', skin: '#e0d0e8', eyes: '#a78bfa', hairStyle: 'wild', weapon: 'sword', accessory: 'horns', cape: '#1a0e2c', aura: '#a78bfa' },
  },
  // ---- sáu bộ chỉ có từ điểm danh ----
  {
    id: 'frost', name: 'Sương Tuyết Hành Giả', desc: 'Đi qua Hầm Băng Đen mà hơi thở vẫn không đóng băng.', source: 'login',
    look: { hair: '#e8f6ff', outfit: '#2e5c86', outfit2: '#173248', skin: '#f0e4dc', eyes: '#8cdcff', hairStyle: 'long', weapon: 'sword', accessory: 'headband', cape: '#9fd8f5', aura: '#8cdcff' },
  },
  {
    id: 'abyssal', name: 'Tế Tự Vực Sâu', desc: 'Áo lễ khâu bằng vảy của thứ ngủ dưới Biển Tĩnh Lặng.', source: 'login',
    look: { hair: '#2fae8f', outfit: '#123a3c', outfit2: '#07211f', skin: '#cfe0d4', eyes: '#3fe0b0', hairStyle: 'hood', weapon: 'scythe', accessory: 'mask', cape: '#0b2a2c', aura: '#3fe0b0' },
  },
  {
    id: 'storm', name: 'Lôi Đình Chiến Tướng', desc: 'Sấm không đánh xuống anh — sấm đi theo sau anh.', source: 'login',
    look: { hair: '#ffe97a', outfit: '#26407e', outfit2: '#131f45', skin: '#e8bd93', eyes: '#ffe97a', hairStyle: 'spiky', weapon: 'spear', accessory: 'horns', cape: '#1a2c5e', aura: '#7ea8ff' },
  },
  {
    id: 'sakura', name: 'Lãng Khách Anh Đào', desc: 'Mỗi nhát chém rụng đúng một cánh hoa, không hơn.', source: 'login',
    look: { hair: '#3a2430', outfit: '#f0c6d8', outfit2: '#a86a88', skin: '#f5d6bd', eyes: '#e8628a', hairStyle: 'pony', weapon: 'twinblade', accessory: 'headband', cape: '#e8628a', aura: '#ffa8c8' },
  },
  {
    id: 'obsidian', name: 'Hắc Diệu Thạch Đế', desc: 'Giáp tôi trong lò Liệt Địa, nguội đi rồi vẫn còn đỏ lõi.', source: 'login',
    look: { hair: '#1a1418', outfit: '#241a1e', outfit2: '#0e0a0c', skin: '#c8a088', eyes: '#ff7a3c', hairStyle: 'mohawk', weapon: 'hammer', accessory: 'crown', cape: '#5e1c0c', aura: '#ff7a3c' },
  },
  {
    id: 'celestial', name: 'Thiên Hà Chấp Kiếm', desc: 'Vải áo là một mảnh trời đêm bị cắt rời và may lại.', source: 'login',
    look: { hair: '#cfe8ff', outfit: '#1b1b52', outfit2: '#0b0b28', skin: '#efe2f2', eyes: '#a8f0ff', hairStyle: 'wild', weapon: 'greatsword', accessory: 'halo', cape: '#2e2a86', aura: '#c0a8ff' },
  },
  // ---- mười bộ chỉ bán ở Cửa Hàng: càng đắt hiệu ứng càng dày ----
  {
    id: 'ember', name: 'Viêm Chủ Bất Diệt', desc: 'Tro tàn không rơi xuống — chúng bay lên theo anh.', source: 'shop',
    look: {
      hair: '#ffb347', outfit: '#6e1c10', outfit2: '#3a0c06', skin: '#e8b48a', eyes: '#ffd23c',
      hairStyle: 'spiky', weapon: 'sword', accessory: 'horns', cape: '#8a2408', aura: '#ff7a3c', skinFx: 1,
    },
  },
  {
    id: 'frostmourn', name: 'Tuyết Tang Đế Quân', desc: 'Nơi anh đứng, thời gian đóng thành sương.', source: 'shop',
    look: {
      hair: '#dff3ff', outfit: '#173a5e', outfit2: '#0a1c30', skin: '#eef2ff', eyes: '#9fe8ff',
      hairStyle: 'long', weapon: 'greatsword', accessory: 'crown', cape: '#2e6fa8', aura: '#8cdcff', skinFx: 2,
    },
  },
  {
    id: 'stormcrown', name: 'Lôi Đế Đăng Cơ', desc: 'Trời không đánh xuống nữa — trời chờ anh ra lệnh.', source: 'shop',
    look: {
      hair: '#fff0a8', outfit: '#2a2470', outfit2: '#120e3a', skin: '#f0d8b8', eyes: '#fff27a',
      hairStyle: 'wild', weapon: 'spear', accessory: 'crown', cape: '#3a2ea8', aura: '#a8b4ff', skinFx: 3,
    },
  },
  {
    id: 'chaoslord', name: 'Hỗn Mang Chi Chủ', desc: 'Kẻ bước ra khỏi Tà Vực rồi mang cả Tà Vực theo mình.', source: 'shop',
    look: {
      hair: '#f4e6ff', outfit: '#2a0e3a', outfit2: '#12041c', skin: '#e6d4f0', eyes: '#ff4fd8',
      hairStyle: 'wild', weapon: 'scythe', accessory: 'halo', cape: '#4a0e5e', aura: '#d24bff', skinFx: 4,
    },
  },
  // ---- sáu bộ mở thêm: kéo dài đường tiêu Vàng/Ngọc của chặng 101–200 ----
  {
    id: 'verdant', name: 'Thanh Mộc Chiến Thần', desc: 'Rễ cây quấn quanh giáp, mỗi bước đi mọc lên một mầm.', source: 'shop',
    look: {
      hair: '#c8f08a', outfit: '#1e4a2c', outfit2: '#0c2416', skin: '#e8d0a8', eyes: '#7dff5a',
      hairStyle: 'long', weapon: 'spear', accessory: 'ears', cape: '#2e6e3a', aura: '#7dff5a', skinFx: 2,
    },
  },
  {
    id: 'sanguine', name: 'Huyết Tế Giáo Chủ', desc: 'Máu không rơi khỏi lưỡi kiếm — nó chảy ngược vào giáp.', source: 'shop',
    look: {
      hair: '#ffd8e0', outfit: '#4e0a18', outfit2: '#22030a', skin: '#e0b0a0', eyes: '#ff2a4a',
      hairStyle: 'long', weapon: 'scythe', accessory: 'horns', cape: '#7a0c1e', aura: '#ff3b52', skinFx: 3,
    },
  },
  {
    id: 'aurum', name: 'Hoàng Kim Thánh Đế', desc: 'Vàng ròng nguyên khối, nặng tới mức chỉ anh nhấc nổi.', source: 'shop',
    look: {
      hair: '#fff2c0', outfit: '#c9a12a', outfit2: '#7a5c0e', skin: '#f0d0a8', eyes: '#fff27a',
      hairStyle: 'short', weapon: 'greatsword', accessory: 'crown', cape: '#e8c34a', aura: '#ffd23c', skinFx: 3,
    },
  },
  {
    id: 'eclipse', name: 'Thực Nhật Chi Chủ', desc: 'Nửa giáp ăn ánh sáng, nửa giáp trả lại bóng tối.', source: 'shop',
    look: {
      hair: '#e8e8f8', outfit: '#14142a', outfit2: '#08080f', skin: '#e6dcf0', eyes: '#ffb43c',
      hairStyle: 'wild', weapon: 'twinblade', accessory: 'halo', cape: '#2a1a4a', aura: '#ffb43c', skinFx: 4,
    },
  },
  {
    id: 'abyssking', name: 'Thâm Uyên Long Đế', desc: 'Vảy của thứ ngủ dưới đáy, khâu lên bằng gân của chính nó.', source: 'shop',
    look: {
      hair: '#8ff0e0', outfit: '#0e3a4a', outfit2: '#041820', skin: '#d8ecf0', eyes: '#3fe0b0',
      hairStyle: 'hood', weapon: 'hammer', accessory: 'horns', cape: '#0a5a66', aura: '#3fe0b0', skinFx: 4,
    },
  },
  {
    id: 'genesis', name: 'Khởi Nguyên Chấp Kiếm', desc: 'Bộ giáp cuối cùng — dệt từ chính thứ đã khắc Dấu Ấn lên cổ anh.', source: 'shop',
    look: {
      hair: '#ffffff', outfit: '#f0e8ff', outfit2: '#9a8ac8', skin: '#fff2e8', eyes: '#ffffff',
      hairStyle: 'wild', weapon: 'greatsword', accessory: 'halo', cape: '#c9b8ff', aura: '#ffffff', skinFx: 5,
    },
  },
  // ---- chỉ đổi bằng Huy Hiệu Tháp Thử Thách ----
  {
    id: 'trialmaster', name: 'Vô Danh Tháp Chủ', desc: 'Không ai biết tên kẻ đứng trên đỉnh tháp. Không ai còn sống để hỏi.', source: 'trial',
    look: {
      hair: '#ffffff', outfit: '#141420', outfit2: '#08080e', skin: '#f2ecff', eyes: '#ffffff',
      hairStyle: 'long', weapon: 'twinblade', accessory: 'crown', cape: '#2a2a3e', aura: '#eaf6ff', skinFx: 5,
    },
  },
];
export const SKIN_COST: Record<string, number> = { crimson: 500, gold: 800, shadow: 800, void: 2500 };
/** Skin quay/mua được — bể gacha và tủ đồ bán Ngọc đều phải lọc qua đây. */
export const GACHA_SKINS: SkinDef[] = SKINS.filter((s) => s.source === 'gacha');
/** Skin chỉ ghép từ Mảnh Trang Phục. */
export const LOGIN_SKINS: SkinDef[] = SKINS.filter((s) => s.source === 'login');
/** Skin chỉ mua ở Cửa Hàng bằng Vàng + Ngọc. */
export const SHOP_SKINS: SkinDef[] = SKINS.filter((s) => s.source === 'shop');
/** Skin chỉ đổi bằng Huy Hiệu Tháp Thử Thách. */
export const TRIAL_SKINS: SkinDef[] = SKINS.filter((s) => s.source === 'trial');
/** Số Mảnh Trang Phục cần để ghép trọn một bộ. */
export const SKIN_SHARD_COST = 10;

// ============================================================================
// TRANG PHỤC MỞ RỘNG — QUẦY QUAY (10 bộ) & ĐÀI TRIỆU HỒI (30 bộ)
// ============================================================================
/**
 * Buff của trang phục. Cố ý rất nhỏ và có trần cứng: trang phục là thứ để
 * KHOE, không phải để thay thế việc cày. Bộ đẹp nhất cộng chưa tới một phần
 * mười những gì Ngọc Khảm và vũ khí mang lại, nên không ai bị ép phải quay.
 * Chỉ bộ ĐANG MẶC mới tính buff — sưu tầm không cộng dồn.
 */
export interface SkinBuff {
  /** Tỉ lệ (0.05 = +5%). */
  atk?: number;
  hp?: number;
  /** Cộng thẳng vào tỉ lệ chí mạng. */
  crit?: number;
  aspd?: number;
}
export function skinBuffText(b: SkinBuff | undefined): string {
  if (!b) return '—';
  const out: string[] = [];
  if (b.atk) out.push(`+${Math.round(b.atk * 100)}% Công`);
  if (b.hp) out.push(`+${Math.round(b.hp * 100)}% Máu`);
  if (b.crit) out.push(`+${Math.round(b.crit * 100)}% Chí mạng`);
  if (b.aspd) out.push(`+${Math.round(b.aspd * 100)}% Tốc đánh`);
  return out.length > 0 ? out.join(' · ') : '—';
}

/** Rút gọn khai báo diện mạo — 40 bộ mới nên mỗi bộ phải gọn một dòng. */
function L(
  hair: string, outfit: string, outfit2: string, skin: string, eyes: string,
  hairStyle: HairStyle, weapon: WeaponKind, accessory: AccessoryKind, aura: string,
  cape?: string, skinFx?: number,
): ChibiLook {
  return { hair, outfit, outfit2, skin, eyes, hairStyle, weapon, accessory, aura, cape, skinFx };
}

// ---------------------------------------------------------------------------
// A. QUẦY QUAY TRANG PHỤC — 10 bộ
// ---------------------------------------------------------------------------
/**
 * Quầy bày `ROLL_SHOP_SLOTS` bộ, tự thay hàng mỗi `ROLL_SHOP_WINDOW_H` giờ.
 *
 * Hai trục cân bằng, và chúng ngược chiều nhau có chủ đích:
 * - `weight` — cơ hội bộ đó XUẤT HIỆN trên quầy (tổng 100).
 * - `price`  — Ngọc phải trả để MUA khi nó đã xuất hiện.
 * Bộ đẹp vừa hiếm gặp vừa đắt, nên nhìn thấy nó trên quầy đã là một sự kiện,
 * và mua được lại là một sự kiện khác. Nếu chỉ hiếm mà rẻ thì quầy thành máy
 * phát đồ; chỉ đắt mà dễ gặp thì tiền mất hết ý nghĩa.
 */
export interface RollSkinDef extends SkinDef {
  rarity: Rarity;
  /** Trọng số xuất hiện trên quầy (tổng của cả bảng = 100). */
  weight: number;
  /** Giá Ngọc. */
  price: number;
  buff?: SkinBuff;
}
export const ROLL_SKINS: RollSkinDef[] = [
  {
    id: 'rs_linen', name: 'Lữ Khách Áo Vải', desc: 'Bộ đồ đi đường bạc màu — không đẹp, nhưng chưa rách lần nào.',
    source: 'rollshop', rarity: 'common', weight: 22, price: 600,
    look: L('#6b4a2e', '#9a8666', '#5f5040', '#e8bd93', '#4a3520', 'short', 'sword', 'none', '#9db0c4'),
  },
  {
    id: 'rs_hunter', name: 'Thợ Săn Đồng Cỏ', desc: 'Da thuộc ám mùi cỏ ướt và khói bếp.',
    source: 'rollshop', rarity: 'common', weight: 20, price: 900, buff: { atk: 0.01 },
    look: L('#8a5a2e', '#6f7a44', '#43502a', '#f0c49a', '#6a8a3a', 'pony', 'bow', 'headband', '#9db0c4'),
  },
  {
    id: 'rs_ranger', name: 'Kỵ Binh Rừng Sồi', desc: 'Áo choàng xanh rêu, khoác lên là cả khu rừng im tiếng.',
    source: 'rollshop', rarity: 'rare', weight: 16, price: 2_400, buff: { atk: 0.02 },
    look: L('#3f2f22', '#2f6b46', '#1c4029', '#e8bd93', '#4fd08a', 'wild', 'twinblade', 'none', '#3fb9ff', '#1c4029'),
  },
  {
    id: 'rs_tide', name: 'Triều Bạc Hải Đăng', desc: 'Vảy cá khâu thành giáp, sáng lên mỗi khi thuỷ triều lên.',
    source: 'rollshop', rarity: 'rare', weight: 13, price: 3_200, buff: { hp: 0.02 },
    look: L('#bfe6ff', '#2b6f96', '#17415a', '#f0e4dc', '#7de0ff', 'long', 'spear', 'none', '#3fb9ff', '#2b6f96'),
  },
  {
    id: 'rs_emberguard', name: 'Vệ Binh Tro Tàn', desc: 'Giáp nung ba lần trong lò Liệt Địa, nguội rồi vẫn ấm tay.',
    source: 'rollshop', rarity: 'epic', weight: 10, price: 8_000, buff: { atk: 0.03 },
    look: L('#ff9a4c', '#7a2a16', '#43140a', '#e0a878', '#ffc45c', 'spiky', 'greatsword', 'horns', '#ffb43c', '#8a3010', 1),
  },
  {
    id: 'rs_frostvow', name: 'Thệ Ước Băng Sương', desc: 'Lời thề đóng băng giữa không trung, chưa ai nghe hết câu.',
    source: 'rollshop', rarity: 'epic', weight: 8, price: 9_600, buff: { hp: 0.03, crit: 0.01 },
    look: L('#e6f6ff', '#3f6f96', '#1f3d55', '#f0e4dc', '#9fe8ff', 'bun', 'staff', 'crown', '#8cdcff', '#3f6f96', 1),
  },
  {
    id: 'rs_stormcall', name: 'Triệu Lôi Sứ', desc: 'Sấm gọi trước, người tới sau — chưa bao giờ ngược lại.',
    source: 'rollshop', rarity: 'legendary', weight: 5, price: 24_000, buff: { atk: 0.05, aspd: 0.02 },
    look: L('#fff08a', '#2b2f80', '#141a48', '#e8bd93', '#fff27a', 'wild', 'spear', 'horns', '#a8b4ff', '#2b2f80', 2),
  },
  {
    id: 'rs_dawnblade', name: 'Kiếm Sĩ Rạng Đông', desc: 'Bộ giáp bắt được tia nắng đầu tiên và không trả lại.',
    source: 'rollshop', rarity: 'legendary', weight: 3.5, price: 32_000, buff: { atk: 0.05, hp: 0.03 },
    look: L('#ffe6a8', '#e8d4a0', '#a8874e', '#ffe8d0', '#ffd23c', 'long', 'sword', 'halo', '#ffd23c', '#f0c86a', 2),
  },
  {
    id: 'rs_eclipse', name: 'Nhật Thực Vương', desc: 'Ngày anh khoác nó lên, mặt trời tắt đúng một khắc.',
    source: 'rollshop', rarity: 'mythic', weight: 1.8, price: 70_000,
    buff: { atk: 0.07, hp: 0.05, crit: 0.02 },
    look: L('#20202e', '#1b1424', '#0c0812', '#d8c8b8', '#ffb43c', 'hood', 'scythe', 'mask', '#ff9a3c', '#2a1a10', 3),
  },
  {
    id: 'rs_worldtree', name: 'Thế Giới Thụ Chi Chủ', desc: 'Rễ cây mọc xuyên qua giáp, và anh để mặc nó mọc.',
    source: 'rollshop', rarity: 'mythic', weight: 0.7, price: 130_000,
    buff: { atk: 0.09, hp: 0.08, crit: 0.03, aspd: 0.03 },
    look: L('#c8f0a8', '#2f5a3a', '#16301f', '#efe2d2', '#8dff9a', 'wild', 'hammer', 'crown', '#7dff5a', '#2f5a3a', 4),
  },
];
/** Số ô bày hàng của quầy. */
export const ROLL_SHOP_SLOTS = 4;
/** Quầy tự thay hàng mỗi bấy nhiêu giờ. */
export const ROLL_SHOP_WINDOW_H = 8;
/** Ngọc cho một lượt quay lại quầy khi đã hết lượt miễn phí trong ngày. */
export const ROLL_SHOP_REROLL_COST = 3_500;
/** Mỗi ngày được bấy nhiêu lượt quay lại miễn phí. */
export const ROLL_SHOP_FREE_PER_DAY = 1;
export const ROLL_WEIGHT_TOTAL = ROLL_SKINS.reduce((n, s) => n + s.weight, 0);
export const rollSkinById = (id: string): RollSkinDef | undefined =>
  ROLL_SKINS.find((s) => s.id === id);

// ---------------------------------------------------------------------------
// B. ĐÀI TRIỆU HỒI TRANG PHỤC — 30 bộ
// ---------------------------------------------------------------------------
/**
 * Bể quay riêng, KHÔNG dùng chung với Đài Triệu Hồi đồng hành: trộn chung thì
 * người muốn đồng hành phải nuốt trang phục và ngược lại, và cả hai bể đều
 * loãng đi. Giá một lượt bằng đúng 5 lần rèn vũ khí — trang phục là thứ trưng
 * bày, nên phải đắt hơn hẳn thứ ảnh hưởng trực tiếp tới sức mạnh.
 */
export interface SummonSkinDef extends SkinDef {
  rarity: Rarity;
  buff?: SkinBuff;
}

/** Tỉ lệ ra từng bậc trong một lượt quay trang phục (tổng = 1). */
export const SKIN_SUMMON_RATE: Record<Rarity, number> = {
  common: 0.524,
  rare: 0.30,
  epic: 0.13,
  legendary: 0.04,
  mythic: 0.006,
};
/** Thứ tự tra bảng khi quay — từ bậc cao xuống thấp. */
const SKIN_RATE_ORDER: Rarity[] = ['mythic', 'legendary', 'epic', 'rare', 'common'];
export function rollSkinRarity(r = Math.random()): Rarity {
  let acc = 0;
  for (const k of SKIN_RATE_ORDER) {
    acc += SKIN_SUMMON_RATE[k];
    if (r < acc) return k;
  }
  return 'common';
}

export const SUMMON_SKINS: SummonSkinDef[] = [
  // ---- THƯỜNG (6) ----
  { id: 'ss_apprentice', name: 'Tập Sự Lò Rèn', desc: 'Tạp dề còn nguyên vết than.', source: 'summon', rarity: 'common', look: L('#4a3a2e', '#8a7458', '#544537', '#e8bd93', '#5a4530', 'short', 'hammer', 'none', '#9db0c4') },
  { id: 'ss_militia', name: 'Dân Binh Cổng Làng', desc: 'Giáp da vá ba chỗ, vẫn đứng gác đủ ca.', source: 'summon', rarity: 'common', look: L('#6a5a3a', '#6e6250', '#413a2e', '#f0c49a', '#7a6a3a', 'mohawk', 'spear', 'none', '#9db0c4') },
  { id: 'ss_wanderer', name: 'Kẻ Lang Thang', desc: 'Đi mãi tới mức quên mất mình định đi đâu.', source: 'summon', rarity: 'common', look: L('#3a3a44', '#5a5464', '#33303c', '#e0a878', '#8a8a9a', 'hood', 'sword', 'none', '#9db0c4', '#33303c') },
  { id: 'ss_fisher', name: 'Ngư Phủ Bến Sương', desc: 'Áo tơi bện cói, ngấm muối tới cứng đờ.', source: 'summon', rarity: 'common', look: L('#5a4a3a', '#4a6a70', '#2c4045', '#f5d0a8', '#6ac0c8', 'bun', 'spear', 'none', '#9db0c4') },
  { id: 'ss_scribe', name: 'Thư Lại Đèn Dầu', desc: 'Mực dính tay ba năm chưa phai.', source: 'summon', rarity: 'common', look: L('#2e2a2a', '#7a7060', '#48423a', '#ffe0c0', '#5a5040', 'short', 'orb', 'none', '#9db0c4') },
  { id: 'ss_digger', name: 'Phu Đào Hầm', desc: 'Thuộc lòng từng ngã rẽ dưới lòng đất.', source: 'summon', rarity: 'common', look: L('#4a3a30', '#8a6a44', '#503c28', '#e0a878', '#c8a05a', 'wild', 'hammer', 'none', '#9db0c4') },
  // ---- HIẾM (6) ----
  { id: 'ss_bladedancer', name: 'Vũ Kiếm Giả', desc: 'Chém xong mới nghe thấy tiếng gió.', source: 'summon', rarity: 'rare', look: L('#e8e8f0', '#3a4a7a', '#222c4a', '#f0c49a', '#8cbcff', 'pony', 'twinblade', 'headband', '#3fb9ff', '#222c4a') },
  { id: 'ss_gravekeep', name: 'Người Giữ Mộ', desc: 'Đếm bia đá thay vì đếm ngày.', source: 'summon', rarity: 'rare', look: L('#5a5a6a', '#3a3a48', '#22222c', '#d8c8b8', '#a8b0c0', 'hood', 'scythe', 'none', '#3fb9ff', '#22222c') },
  { id: 'ss_beastcall', name: 'Kẻ Gọi Thú', desc: 'Sói rừng chạy tới trước khi anh kịp huýt sáo.', source: 'summon', rarity: 'rare', look: L('#8a6a4a', '#6a4a30', '#3e2a1a', '#e8bd93', '#e8a83c', 'wild', 'daggers', 'ears', '#3fb9ff') },
  { id: 'ss_lanternvow', name: 'Thề Dưới Đèn Lồng', desc: 'Đèn tắt thì lời thề hết hạn — nên đèn không bao giờ tắt.', source: 'summon', rarity: 'rare', look: L('#2a2a33', '#8a3a3a', '#4e1e1e', '#f5d0a8', '#ffb43c', 'bun', 'orb', 'none', '#3fb9ff', '#4e1e1e') },
  { id: 'ss_dunerider', name: 'Kỵ Sĩ Cồn Cát', desc: 'Khăn trùm kín mặt, chỉ chừa đúng hai con mắt.', source: 'summon', rarity: 'rare', look: L('#c8a86a', '#c8b088', '#8a7450', '#e0a878', '#e8c85a', 'hood', 'sword', 'mask', '#3fb9ff', '#c8b088') },
  { id: 'ss_moss', name: 'Ẩn Sĩ Rêu Xanh', desc: 'Ngồi yên lâu tới mức rêu mọc lên vai.', source: 'summon', rarity: 'rare', look: L('#7aa86a', '#4a6a44', '#2a3e28', '#e8d0b0', '#8dff9a', 'long', 'staff', 'none', '#3fb9ff') },
  // ---- CỰC HIẾM (7) ----
  { id: 'ss_stormpike', name: 'Lôi Kích Tướng', desc: 'Ngọn thương hút sét như hút nước.', source: 'summon', rarity: 'epic', look: L('#ffe97a', '#3a4a8a', '#1e2650', '#e8bd93', '#ffe97a', 'spiky', 'spear', 'horns', '#ffb43c', '#1e2650') },
  { id: 'ss_ashveil', name: 'Màn Tro Che Mặt', desc: 'Tro bám vào giáp thành một lớp áo thứ hai.', source: 'summon', rarity: 'epic', look: L('#9a8d84', '#4a3a34', '#281e1a', '#d8b898', '#ff7a3c', 'hood', 'scythe', 'mask', '#ffb43c', '#3a2a22', 1) },
  { id: 'ss_glasssaint', name: 'Thánh Nữ Thuỷ Tinh', desc: 'Giáp trong suốt, nhìn thấy cả nhịp tim.', source: 'summon', rarity: 'epic', look: L('#eaf6ff', '#a8d0e8', '#6a90a8', '#fff0e8', '#8cdcff', 'long', 'orb', 'halo', '#ffb43c', '#c8e4f5', 1) },
  { id: 'ss_ironvow', name: 'Thiết Thệ Hộ Vệ', desc: 'Lời hứa nặng bằng đúng bộ giáp anh mang.', source: 'summon', rarity: 'epic', look: L('#8a8a9a', '#6a6a7a', '#3c3c48', '#e8bd93', '#c8d8e8', 'short', 'shield', 'none', '#ffb43c', '#3c3c48', 1) },
  { id: 'ss_venomsilk', name: 'Tơ Độc Cửu Trùng', desc: 'Chỉ khâu áo được rút từ tuyến độc của thứ dưới đầm.', source: 'summon', rarity: 'epic', look: L('#5aa86a', '#3a6a4a', '#1e3a2a', '#e8d0b8', '#8dff9a', 'twin', 'daggers', 'none', '#ffb43c', '#1e3a2a', 1) },
  { id: 'ss_bellringer', name: 'Kẻ Rung Chuông Tử', desc: 'Một tiếng chuông, một cái tên bị xoá.', source: 'summon', rarity: 'epic', look: L('#2e2a3a', '#4a3a5a', '#241a30', '#d8c8b8', '#c9a8ff', 'hood', 'hammer', 'none', '#ffb43c', '#241a30', 1) },
  { id: 'ss_emberpilgrim', name: 'Hành Giả Đốm Lửa', desc: 'Đi tới đâu, đốm lửa nhỏ theo tới đó.', source: 'summon', rarity: 'epic', look: L('#ffb347', '#8a4a2a', '#4e2414', '#f0c49a', '#ffd23c', 'pony', 'staff', 'headband', '#ffb43c', '#8a4a2a', 1) },
  // ---- HUYỀN THOẠI (6) ----
  { id: 'ss_moonreaper', name: 'Nguyệt Liêm Sứ Giả', desc: 'Lưỡi hái cong đúng bằng độ khuyết của trăng đêm đó.', source: 'summon', rarity: 'legendary', buff: { atk: 0.02 }, look: L('#dfe8ff', '#2a2a4e', '#141428', '#efe2f2', '#c9a8ff', 'long', 'scythe', 'crown', '#ff4fd8', '#2a2a4e', 2) },
  { id: 'ss_sunspear', name: 'Nhật Thương Thần Vệ', desc: 'Cán thương nóng tới mức không ai khác cầm nổi.', source: 'summon', rarity: 'legendary', buff: { atk: 0.02 }, look: L('#ffd76e', '#c8912a', '#7a5414', '#ffe8d0', '#fff27a', 'spiky', 'spear', 'halo', '#ff4fd8', '#c8912a', 2) },
  { id: 'ss_abyssknight', name: 'Thâm Uyên Kỵ Sĩ', desc: 'Giáp mang về từ nơi ánh sáng quay đầu.', source: 'summon', rarity: 'legendary', buff: { hp: 0.02 }, look: L('#3ae0c8', '#123a4c', '#07202c', '#cfe0d4', '#3fe0b0', 'hood', 'greatsword', 'mask', '#ff4fd8', '#0b2a34', 2) },
  { id: 'ss_bloodopera', name: 'Huyết Ca Vũ Cơ', desc: 'Múa xong một khúc thì sân khấu không còn ai đứng.', source: 'summon', rarity: 'legendary', buff: { crit: 0.01 }, look: L('#e85a7a', '#7a1030', '#40081a', '#f5d8c8', '#ff3b52', 'twin', 'twinblade', 'none', '#ff4fd8', '#40081a', 2) },
  { id: 'ss_thunderthrone', name: 'Lôi Toạ Đế Vương', desc: 'Ngai làm bằng sét đông cứng, ngồi vào là tê tới xương.', source: 'summon', rarity: 'legendary', buff: { aspd: 0.02 }, look: L('#fff08a', '#3a2a8a', '#1a1246', '#e8bd93', '#a8b4ff', 'wild', 'hammer', 'crown', '#ff4fd8', '#3a2a8a', 2) },
  { id: 'ss_paleoracle', name: 'Bạch Tiên Tri', desc: 'Nói trước cái chết của người khác, trừ của chính mình.', source: 'summon', rarity: 'legendary', buff: { hp: 0.02 }, look: L('#ffffff', '#d8d0e8', '#8a82a0', '#fff0e8', '#c9a8ff', 'long', 'orb', 'halo', '#ff4fd8', '#d8d0e8', 2) },
  // ---- THẦN THOẠI: năm bộ đẹp nhất, cũng khó ra nhất (5) ----
  { id: 'ss_dragonvein', name: 'Long Mạch Chân Nhân', desc: 'Vảy rồng mọc dọc sống lưng, và anh gọi đó là sống lưng của mình.', source: 'summon', rarity: 'mythic', buff: { atk: 0.06, hp: 0.04 }, look: L('#ff8a3c', '#8a2a12', '#48120a', '#e8b48a', '#ffd23a', 'wild', 'greatsword', 'horns', '#7dff5a', '#6a1c08', 3) },
  { id: 'ss_starforge', name: 'Tinh Lô Đoạt Thiên', desc: 'Giáp rèn trong một ngôi sao đang chết.', source: 'summon', rarity: 'mythic', buff: { atk: 0.06, crit: 0.02 }, look: L('#cfe8ff', '#1b1b52', '#0a0a26', '#efe2f2', '#a8f0ff', 'spiky', 'sword', 'crown', '#7dff5a', '#2e2a86', 3) },
  { id: 'ss_voidsovereign', name: 'Hư Vô Chí Tôn', desc: 'Chỗ anh đứng, không gian lùi ra một bước.', source: 'summon', rarity: 'mythic', buff: { atk: 0.07, aspd: 0.03 }, look: L('#c9a8ff', '#20143a', '#0e0620', '#e0d0e8', '#a78bfa', 'long', 'scythe', 'mask', '#7dff5a', '#1a0e2c', 4) },
  { id: 'ss_lifebloom', name: 'Sinh Mệnh Khai Hoa', desc: 'Mỗi vết thương trên giáp nở ra một bông hoa.', source: 'summon', rarity: 'mythic', buff: { hp: 0.08, atk: 0.04 }, look: L('#ffd0e8', '#3f7a52', '#1d4029', '#fff0e8', '#8dff9a', 'bun', 'staff', 'halo', '#7dff5a', '#4f9a68', 4) },
  { id: 'ss_eternalking', name: 'Vĩnh Hằng Đế Chủ', desc: 'Đội vương miện lâu tới mức không ai nhớ nổi ai trao nó.', source: 'summon', rarity: 'mythic', buff: { atk: 0.08, hp: 0.06, crit: 0.02, aspd: 0.02 }, look: L('#fff4c8', '#f0e4c0', '#a08a4e', '#fff0e0', '#ffd23c', 'long', 'twinblade', 'crown', '#7dff5a', '#e8c86a', 5) },
];

/** Giá triệu hồi trang phục — đúng 5 lần giá rèn vũ khí cùng số lượt. */
export const SKIN_GACHA_MUL = 5;
export const summonSkinById = (id: string): SummonSkinDef | undefined =>
  SUMMON_SKINS.find((s) => s.id === id);
/** Hoàn Ngọc khi quay trúng bộ đã có — theo bậc, đủ để không thấy phí lượt. */
export const SKIN_DUPE_REFUND: Record<Rarity, number> = {
  common: 120, rare: 300, epic: 900, legendary: 3_000, mythic: 12_000,
};

// Hai bể mới nhập vào danh sách chung để tủ đồ, chân dung và bản lưu tra cứu
// được bằng đúng một đường như mọi bộ cũ.
SKINS.push(...ROLL_SKINS, ...SUMMON_SKINS);
/** Bộ chỉ mua ở Quầy Quay. */
export const ROLLSHOP_SKIN_IDS = new Set(ROLL_SKINS.map((s) => s.id));
/** Bộ chỉ quay ở Đài Triệu Hồi Trang Phục. */
export const SUMMON_SKIN_IDS = new Set(SUMMON_SKINS.map((s) => s.id));
/** Buff của một bộ bất kỳ (không phải bộ nào cũng có). */
export function skinBuffOf(id: string): SkinBuff | undefined {
  return rollSkinById(id)?.buff ?? summonSkinById(id)?.buff;
}

// ============ CỬA HÀNG ============
/**
 * Giá cố ý đặt rất cao và **phải trả bằng cả Vàng lẫn Ngọc cùng lúc**: Vàng
 * đến từ cày, Ngọc đến từ điểm danh/thành tựu/nhiệm vụ, nên không có đường
 * tắt nào mua được sớm. Bậc `fx` càng cao thì lớp hiệu ứng renderer vẽ thêm
 * càng dày — đó là thứ người chơi thật sự trả tiền để lấy.
 */
export interface ShopEntry {
  id: string;
  kind: 'hero' | 'weapon';
  name: string;
  desc: string;
  gold: number;
  gems: number;
  /** Bậc hiệu ứng 1–5. */
  fx: number;
  color: string;
  /** Chỉ mở bán sau khi đã chinh phục Tà Vực (Evil). */
  evilOnly?: boolean;
}

/**
 * Skin vũ khí là **lớp phủ**: nó đổi bảng màu, quầng sáng và hiệu ứng quanh
 * lưỡi chứ không đổi hình dáng, nên dùng chung được với cả sáu loại vũ khí và
 * với mọi bậc rèn. Nhờ vậy mua một bộ là dùng được mãi mãi.
 */
export interface WeaponSkinDef {
  id: string;
  name: string;
  /** Màu lưỡi và màu lõi phát sáng. */
  edge: string;
  core: string;
  /** Nguyên tố quyết định kiểu hạt bay quanh lưỡi. */
  element: 'ember' | 'frost' | 'storm' | 'chaos';
  fx: number;
}
export const WEAPON_SKINS_DEF: WeaponSkinDef[] = [
  { id: 'ws_ember', name: 'Hoả Ngục Chi Nhận', edge: '#ff7a3c', core: '#ffe6c0', element: 'ember', fx: 1 },
  { id: 'ws_frost', name: 'Băng Thiên Chi Nhận', edge: '#5ac8ff', core: '#e8faff', element: 'frost', fx: 2 },
  { id: 'ws_storm', name: 'Lôi Ngục Chi Nhận', edge: '#b9a8ff', core: '#fbf4ff', element: 'storm', fx: 3 },
  { id: 'ws_chaos', name: 'Hỗn Mang Chi Nhận', edge: '#ff4fd8', core: '#fff0fb', element: 'chaos', fx: 4 },
  // ---- sáu lớp phủ mở thêm ----
  { id: 'ws_verdant', name: 'Thanh Mộc Chi Nhận', edge: '#7dff5a', core: '#eaffdd', element: 'ember', fx: 2 },
  { id: 'ws_sanguine', name: 'Huyết Tế Chi Nhận', edge: '#ff2a4a', core: '#ffdde3', element: 'ember', fx: 3 },
  { id: 'ws_aurum', name: 'Hoàng Kim Chi Nhận', edge: '#ffd23c', core: '#fff6d0', element: 'storm', fx: 3 },
  { id: 'ws_eclipse', name: 'Thực Nhật Chi Nhận', edge: '#ffb43c', core: '#2a1a4a', element: 'chaos', fx: 4 },
  { id: 'ws_abyss', name: 'Thâm Uyên Chi Nhận', edge: '#3fe0b0', core: '#e0fff6', element: 'frost', fx: 4 },
  { id: 'ws_genesis', name: 'Khởi Nguyên Chi Nhận', edge: '#ffffff', core: '#f0e8ff', element: 'storm', fx: 5 },
  // Chỉ đổi bằng Huy Hiệu — không bán ở Cửa Hàng.
  { id: 'ws_trial', name: 'Vô Danh Chi Nhận', edge: '#dfeaff', core: '#ffffff', element: 'chaos', fx: 5 },
];
export const weaponSkinById = (id: string | null | undefined): WeaponSkinDef | undefined =>
  (id ? WEAPON_SKINS_DEF.find((w) => w.id === id) : undefined);

/**
 * Mười trang phục và mười lớp phủ vũ khí, xếp theo giá tăng dần.
 * Bốn món đầu mỗi bên là bảng giá cũ giữ nguyên — người đã mua không bị thiệt;
 * sáu món mới nối tiếp phía trên, đủ dài để nuôi cả chặng 101–200.
 */
export const SHOP_ITEMS: ShopEntry[] = [
  // ---- trang phục Kael ----
  {
    id: 'ember', kind: 'hero', name: 'Viêm Chủ Bất Diệt',
    desc: 'Tro bay lên quanh người, dấu chân bén lửa.',
    gold: 260_000, gems: 3_000, fx: 1, color: '#ff7a3c',
  },
  {
    id: 'verdant', kind: 'hero', name: 'Thanh Mộc Chiến Thần',
    desc: 'Vòng rễ xanh dưới chân, phấn lá bay quanh thân.',
    gold: 700_000, gems: 5_000, fx: 2, color: '#7dff5a',
  },
  {
    id: 'frostmourn', kind: 'hero', name: 'Tuyết Tang Đế Quân',
    desc: 'Vòng sương dưới chân, tinh thể băng xoay quanh thân.',
    gold: 1_400_000, gems: 9_000, fx: 2, color: '#8cdcff',
  },
  {
    id: 'sanguine', kind: 'hero', name: 'Huyết Tế Giáo Chủ',
    desc: 'Trận đồ máu hai tầng, giọt huyết bay ngược lên theo mỗi nhát chém.',
    gold: 3_000_000, gems: 14_000, fx: 3, color: '#ff3b52',
  },
  {
    id: 'stormcrown', kind: 'hero', name: 'Lôi Đế Đăng Cơ',
    desc: 'Trận đồ sấm dưới chân, tia điện chạy dọc giáp, bóng lưu ảnh khi ra đòn.',
    gold: 7_000_000, gems: 26_000, fx: 3, color: '#a8b4ff',
  },
  {
    id: 'aurum', kind: 'hero', name: 'Hoàng Kim Thánh Đế',
    desc: 'Bụi vàng rơi quanh giáp, trận đồ kim sắc và lưu ảnh mỗi đòn.',
    gold: 15_000_000, gems: 45_000, fx: 3, color: '#ffd23c',
  },
  {
    id: 'chaoslord', kind: 'hero', name: 'Hỗn Mang Chi Chủ',
    desc: 'Trận đồ ba tầng, hào quang gãy vỡ, lưu ảnh kép và cột sáng mỗi lần chém.',
    gold: 34_000_000, gems: 78_000, fx: 4, color: '#d24bff', evilOnly: true,
  },
  {
    id: 'eclipse', kind: 'hero', name: 'Thực Nhật Chi Chủ',
    desc: 'Vành nhật thực treo sau lưng, hào quang chia đôi sáng — tối.',
    gold: 70_000_000, gems: 130_000, fx: 4, color: '#ffb43c',
  },
  {
    id: 'abyssking', kind: 'hero', name: 'Thâm Uyên Long Đế',
    desc: 'Vảy rồng phát lân quang, xoáy nước đen cuộn dưới chân.',
    gold: 150_000_000, gems: 220_000, fx: 4, color: '#3fe0b0',
  },
  {
    id: 'genesis', kind: 'hero', name: 'Khởi Nguyên Chấp Kiếm',
    desc: 'Bậc hiệu ứng cao nhất: bốn vòng trận, lưu ảnh ba lớp, cột sáng trắng mỗi nhát.',
    gold: 400_000_000, gems: 500_000, fx: 5, color: '#ffffff', evilOnly: true,
  },
  // ---- skin vũ khí ----
  {
    id: 'ws_ember', kind: 'weapon', name: 'Hoả Ngục Chi Nhận',
    desc: 'Lưỡi nung đỏ, tàn lửa rơi theo đường chém.',
    gold: 190_000, gems: 2_400, fx: 1, color: '#ff7a3c',
  },
  {
    id: 'ws_verdant', kind: 'weapon', name: 'Thanh Mộc Chi Nhận',
    desc: 'Lưỡi phủ rêu sống, mầm non bật ra mỗi lần chạm.',
    gold: 520_000, gems: 4_000, fx: 2, color: '#7dff5a',
  },
  {
    id: 'ws_frost', kind: 'weapon', name: 'Băng Thiên Chi Nhận',
    desc: 'Lưỡi phủ băng, mảnh tuyết vỡ ra mỗi nhát.',
    gold: 1_000_000, gems: 7_000, fx: 2, color: '#5ac8ff',
  },
  {
    id: 'ws_sanguine', kind: 'weapon', name: 'Huyết Tế Chi Nhận',
    desc: 'Lưỡi rỉ máu, vệt chém đọng lại thành vũng đỏ.',
    gold: 2_200_000, gems: 11_000, fx: 3, color: '#ff2a4a',
  },
  {
    id: 'ws_storm', kind: 'weapon', name: 'Lôi Ngục Chi Nhận',
    desc: 'Hồ quang chạy dọc thân lưỡi, vệt chém tách đôi.',
    gold: 4_800_000, gems: 20_000, fx: 3, color: '#b9a8ff',
  },
  {
    id: 'ws_aurum', kind: 'weapon', name: 'Hoàng Kim Chi Nhận',
    desc: 'Lưỡi dát vàng, bụi kim rơi chậm sau mỗi đường chém.',
    gold: 11_000_000, gems: 34_000, fx: 3, color: '#ffd23c',
  },
  {
    id: 'ws_chaos', kind: 'weapon', name: 'Hỗn Mang Chi Nhận',
    desc: 'Lưỡi nứt ra ánh sáng, ba lớp vệt chém chồng nhau.',
    gold: 23_000_000, gems: 62_000, fx: 4, color: '#ff4fd8', evilOnly: true,
  },
  {
    id: 'ws_eclipse', kind: 'weapon', name: 'Thực Nhật Chi Nhận',
    desc: 'Lưỡi sáng viền, lõi tối đen — vệt chém để lại một vành nhật thực.',
    gold: 50_000_000, gems: 105_000, fx: 4, color: '#ffb43c',
  },
  {
    id: 'ws_abyss', kind: 'weapon', name: 'Thâm Uyên Chi Nhận',
    desc: 'Lưỡi phát lân quang, hơi lạnh đọng thành sương quanh thân kiếm.',
    gold: 105_000_000, gems: 175_000, fx: 4, color: '#3fe0b0',
  },
  {
    id: 'ws_genesis', kind: 'weapon', name: 'Khởi Nguyên Chi Nhận',
    desc: 'Bậc hiệu ứng cao nhất: lưỡi trắng thuần, quầng sáng dày và bốn lớp vệt chém.',
    gold: 280_000_000, gems: 400_000, fx: 5, color: '#ffffff', evilOnly: true,
  },
];
export const shopEntryById = (id: string): ShopEntry | undefined => SHOP_ITEMS.find((s) => s.id === id);

// ---------- vật phẩm ----------
export interface ItemDef {
  id: string; name: string; desc: string;
  bonus: { hp?: number; atk?: number; crit?: number; aspd?: number };
}
/** Mọi giá trị là TỈ LỆ PHẦN TRĂM (0.12 = +12%), cộng dồn theo số bản sao. */
export const ITEMS: ItemDef[] = [
  { id: 'sword', name: 'Kiếm Huyết Nguyệt', desc: '+12% Công mỗi bản sao', bonus: { atk: 0.12 } },
  { id: 'fang', name: 'Nanh Quỷ', desc: '+3% Chí mạng mỗi bản sao', bonus: { crit: 0.03 } },
  { id: 'armor', name: 'Giáp Xương Rồng', desc: '+12% Máu mỗi bản sao', bonus: { hp: 0.12 } },
  { id: 'boots', name: 'Ủng Gió Đêm', desc: '+6% Tốc đánh mỗi bản sao', bonus: { aspd: 0.06 } },
  { id: 'ring', name: 'Nhẫn Dấu Ấn', desc: '+8% Công & +8% Máu mỗi bản sao', bonus: { atk: 0.08, hp: 0.08 } },
  { id: 'cloak', name: 'Áo Choàng Thực Nhật', desc: '+5% Chí mạng & +6% Máu mỗi bản sao', bonus: { crit: 0.05, hp: 0.06 } },
  { id: 'talisman', name: 'Bùa Hộ Mệnh', desc: '+15% Máu mỗi bản sao', bonus: { hp: 0.15 } },
  { id: 'orb', name: 'Ngọc Cuồng Nộ', desc: '+10% Công & +5% Tốc đánh mỗi bản sao', bonus: { atk: 0.1, aspd: 0.05 } },
  { id: 'crown', name: 'Vương Miện Sọ Người', desc: '+10% Công & +4% Chí mạng mỗi bản sao', bonus: { atk: 0.1, crit: 0.04 } },
];
export const MAX_ITEM_SLOTS = 3;

// ---------- chi phí triệu hồi ----------
// Hai lần nâng giá cộng dồn: +10% của bảng cũ, rồi +20% nữa. Nguồn Ngọc mới
// (Điểm Danh, Thành Tựu, Nhiệm Vụ, Huyết Lệnh) đủ bù phần chênh này, nên giá
// cao hơn chỉ làm chậm nhịp quay chứ không chặn tiến trình.
const GACHA_HIKE = 1.1;
/** Lần nâng giá thứ hai — mọi cửa quay đều nhân thêm hệ số này. */
export const GACHA_HIKE_2 = 1.2;
/**
 * Lần nâng giá thứ ba, và nó **chỉ áp cho Đài Triệu Hồi đồng hành**: +100%.
 *
 * Cố ý không đụng tới lò rèn vũ khí lẫn Triệu Hồi Trang Phục. Đồng hành vừa
 * được buff 20% chỉ số lại vừa cộng thêm Công/Máu thẳng cho Kael qua hệ Liên
 * Kết Đồng Hành, nên mỗi lượt quay nay đáng giá gấp đôi lúc trước — giá phải
 * theo kịp, nếu không thì mọi con đường sức mạnh khác thành thừa. Vũ khí và
 * trang phục không được buff gì nên không có lý do gì để đắt lên theo.
 */
export const GACHA_HIKE_3 = 2;
const hike = (base: number): number => Math.round(base * GACHA_HIKE * GACHA_HIKE_2);
/** Riêng cửa quay đồng hành: cộng thêm lần nâng giá thứ ba. */
const hikeComp = (base: number): number => Math.round(base * GACHA_HIKE * GACHA_HIKE_2 * GACHA_HIKE_3);
export const GACHA_COST = hikeComp(100);
export const GACHA_X10_COST = hikeComp(900);
export const GACHA_X100_COST = hikeComp(8500);
export const GACHA_X500_COST = hikeComp(40000);
export const WGACHA_COST = hike(150);
export const WGACHA_X10_COST = hike(1350);
/** Rèn ×100: chiết khấu 15% so với 100 lượt lẻ, giống nhịp của Triệu Hồi ×100. */
export const WGACHA_X100_COST = Math.round(WGACHA_COST * 100 * 0.85);
/**
 * Triệu Hồi Trang Phục: đúng ×5 giá rèn vũ khí ở mọi mức lượt.
 * Neo vào giá vũ khí thay vì đặt số cứng, nên mọi lần cân bằng lại giá Ngọc
 * sau này chỉ phải sửa một chỗ và hai bể vẫn giữ nguyên tỉ lệ với nhau.
 */
export const SKIN_SUMMON_COST = WGACHA_COST * SKIN_GACHA_MUL;
export const SKIN_SUMMON_X10_COST = WGACHA_X10_COST * SKIN_GACHA_MUL;
export const SKIN_SUMMON_X100_COST = WGACHA_X100_COST * SKIN_GACHA_MUL;

// ---------- vũ khí: 10 bậc × 6 loại ----------
// Trùng lặp không còn là "cộng thêm chút công" mà là nguyên liệu: đủ 6 mảnh
// thì vũ khí lột xác lên bậc trên cùng loại, nên mỗi lần rèn ra đồ trùng vẫn
// là một bước tiến rõ ràng.
export type WeaponType = 'sword' | 'greatsword' | 'spear' | 'scythe' | 'twinblade' | 'hammer';

/**
 * Bậc vũ khí tách hẳn khỏi `Rarity` của đồng hành.
 * Năm bậc đầu trùng tên với độ hiếm cũ để bản lưu và lịch điểm danh không
 * phải đổi gì; năm bậc sau là phần mở rộng — chúng **không** quay thẳng ra
 * được ở mức đáng kể, con đường lên đó là gom mảnh và ghép.
 */
export type WeaponTierId =
  | Rarity | 'divine' | 'celestial' | 'abyssal' | 'primordial' | 'transcendent';
export interface WeaponTierMeta {
  name: string;
  /** Tên rút gọn cho tiêu đề cột trong bảng 6 loại × 10 bậc. */
  short: string;
  color: string; glow: string; stars: number;
}
export const WTIER: Record<WeaponTierId, WeaponTierMeta> = {
  common: { name: 'Thường', short: 'Thường', color: '#9db0c4', glow: '#4a5a6e', stars: 1 },
  rare: { name: 'Hiếm', short: 'Hiếm', color: '#3fb9ff', glow: '#1868a8', stars: 2 },
  epic: { name: 'Cực Hiếm', short: 'C.Hiếm', color: '#ffb43c', glow: '#a86414', stars: 3 },
  legendary: { name: 'Huyền Thoại', short: 'H.Thoại', color: '#ff4fd8', glow: '#8a1e6e', stars: 4 },
  mythic: { name: 'Thần Thoại', short: 'T.Thoại', color: '#7dff5a', glow: '#2a9e1e', stars: 5 },
  divine: { name: 'Thần Khí', short: 'T.Khí', color: '#ffe066', glow: '#a8801e', stars: 6 },
  celestial: { name: 'Thiên Mệnh', short: 'T.Mệnh', color: '#58f5ff', glow: '#18889e', stars: 7 },
  abyssal: { name: 'Diệt Thế', short: 'D.Thế', color: '#b14bff', glow: '#5c18a8', stars: 8 },
  primordial: { name: 'Hồng Hoang', short: 'H.Hoang', color: '#ff6a2a', glow: '#a83408', stars: 9 },
  transcendent: { name: 'Siêu Thoát', short: 'S.Thoát', color: '#fff2fb', glow: '#c2172f', stars: 10 },
};
export const WTIER_ORDER: WeaponTierId[] = [
  'common', 'rare', 'epic', 'legendary', 'mythic',
  'divine', 'celestial', 'abyssal', 'primordial', 'transcendent',
];
export const wtierIdx = (t: WeaponTierId): number => Math.max(0, WTIER_ORDER.indexOf(t));
export const MAX_WTIER = WTIER_ORDER.length - 1;

export interface WeaponTypeDef {
  id: WeaponType;
  name: string;
  /** Hình dáng mà renderer dùng khi Kael cầm vũ khí này. */
  anim: WeaponKind;
  /** Hệ số nhân tốc đánh. */
  aspd: number;
  /** Hệ số nhân phần công do vũ khí cộng. */
  atk: number;
  /** Chí mạng cộng thêm. */
  crit: number;
  trait: string;
}
export const WEAPON_TYPES: WeaponTypeDef[] = [
  { id: 'sword', name: 'Kiếm', anim: 'sword', aspd: 1, atk: 1, crit: 0, trait: 'Cân bằng mọi mặt' },
  { id: 'greatsword', name: 'Đại Đao', anim: 'greatsword', aspd: 0.88, atk: 1.15, crit: 0, trait: 'Nặng đòn, chậm tay' },
  { id: 'spear', name: 'Thương', anim: 'spear', aspd: 1.08, atk: 1, crit: 0, trait: 'Tầm xa, ra đòn nhanh' },
  { id: 'scythe', name: 'Lưỡi Hái', anim: 'scythe', aspd: 0.96, atk: 1.02, crit: 0.06, trait: '+6% chí mạng' },
  { id: 'twinblade', name: 'Song Kiếm', anim: 'twinblade', aspd: 1.2, atk: 0.92, crit: 0.02, trait: 'Đánh rất nhanh' },
  { id: 'hammer', name: 'Chuỳ', anim: 'hammer', aspd: 0.82, atk: 1.22, crit: 0, trait: 'Sát thương cao nhất' },
];
export const weaponTypeDef = (t: WeaponType): WeaponTypeDef =>
  WEAPON_TYPES.find((w) => w.id === t) ?? WEAPON_TYPES[0];

/**
 * Phần trăm công mà vũ khí cộng cho Kael, theo bậc.
 * Nhịp nhân giữa hai bậc liền nhau giữ quanh 2.3–3.0 suốt cả mười bậc, nên
 * năm bậc mới nối tiếp đúng đường cong cũ chứ không tạo bậc thang gãy.
 */
const WEAPON_TIER_PCT: Record<WeaponTierId, number> = {
  common: 0.15, rare: 0.45, epic: 1.1, legendary: 2.6, mythic: 6,
  divine: 13.5, celestial: 30, abyssal: 66, primordial: 145, transcendent: 320,
};
const WEAPON_NAMES: Record<WeaponType, string[]> = {
  sword: [
    'Thiết Kiếm', 'Ngân Nguyệt Kiếm', 'Huyết Vân Kiếm', 'Hắc Nguyệt Trảm Long', 'Khởi Nguyên Thần Kiếm',
    'Thần Khí Trảm Nguyệt', 'Thiên Mệnh Phán Kiếm', 'Diệt Thế Vô Danh', 'Hồng Hoang Khai Thiên', 'Siêu Thoát Nhất Niệm',
  ],
  greatsword: [
    'Đại Đao Gỉ', 'Cự Phách Đao', 'Liệt Hoả Cuồng Đao', 'Long Cốt Trảm Thiên', 'Hỗn Mang Phá Giới',
    'Thần Khí Phá Nhạc', 'Thiên Mệnh Đoạn Nhật', 'Diệt Thế Cuồng Lan', 'Hồng Hoang Trấn Ngục', 'Siêu Thoát Vô Ngân',
  ],
  spear: [
    'Mộc Thương', 'Thanh Lang Thương', 'Lôi Đình Thương', 'Xuyên Vân Long Thương', 'Vĩnh Cửu Định Thiên',
    'Thần Khí Quán Nhật', 'Thiên Mệnh Định Tinh', 'Diệt Thế Xuyên Không', 'Hồng Hoang Lập Trụ', 'Siêu Thoát Nhất Điểm',
  ],
  scythe: [
    'Lưỡi Hái Gãy', 'Nguyệt Nha Liêm', 'Huyết Nguyệt Liêm', 'Tử Thần Câu Hồn', 'Thần Phạt Đoạt Mệnh',
    'Thần Khí Tuyệt Luân', 'Thiên Mệnh Cát Hồn', 'Diệt Thế Hoàn Diệt', 'Hồng Hoang Thu Mệnh', 'Siêu Thoát Vô Sinh',
  ],
  twinblade: [
    'Song Chuỷ', 'Phong Ảnh Song Kiếm', 'Lôi Ảnh Song Sát', 'Vô Ảnh Tuyệt Mệnh', 'Hỗn Độn Song Sinh',
    'Thần Khí Song Nguyệt', 'Thiên Mệnh Âm Dương', 'Diệt Thế Loạn Vũ', 'Hồng Hoang Sinh Diệt', 'Siêu Thoát Nhị Nguyên',
  ],
  hammer: [
    'Búa Đá', 'Thiết Chuỳ', 'Liệt Địa Chuỳ', 'Sơn Hà Trấn Nhạc', 'Thiên Băng Chi Chuỳ',
    'Thần Khí Nghiền Tinh', 'Thiên Mệnh Trấn Vũ', 'Diệt Thế Băng Địa', 'Hồng Hoang Tạo Sơn', 'Siêu Thoát Nhất Chuỳ',
  ],
};

export interface WeaponDef {
  id: string; name: string; type: WeaponType; tier: WeaponTierId;
  /** Vị trí bậc 0–9, tiện cho renderer và giao diện khỏi tra bảng lại. */
  tierIdx: number;
  /** Phần công cộng thêm, dạng tỉ lệ (0.45 = +45%). */
  atkPct: number;
}
export const WEAPONS: WeaponDef[] = WEAPON_TYPES.flatMap((t) =>
  WTIER_ORDER.map((tier, ti) => ({
    id: `wp_${t.id}_${tier}`,
    name: WEAPON_NAMES[t.id][ti],
    type: t.id,
    tier,
    tierIdx: ti,
    atkPct: WEAPON_TIER_PCT[tier] * t.atk,
  })),
);
export const weaponById = (id: string): WeaponDef | undefined => WEAPONS.find((w) => w.id === id);
/** Vũ khí bậc kế tiếp cùng loại; null nếu đã ở bậc cao nhất. */
export function nextWeaponOf(def: WeaponDef): WeaponDef | null {
  const ti = wtierIdx(def.tier);
  if (ti >= MAX_WTIER) return null;
  return weaponById(`wp_${def.type}_${WTIER_ORDER[ti + 1]}`) ?? null;
}

/**
 * Bảng tỉ lệ rèn — mỗi phần tử là mốc cộng dồn của `Math.random()`.
 * So với bảng cũ, MỌI bậc từ Hiếm trở lên đều hẹp lại (Cực Hiếm 11%→7.5%,
 * Huyền Thoại 2.8%→1.9%, Thần Thoại 0.2%→0.45% nhưng nay chỉ là bậc giữa),
 * còn ba bậc chót **không quay thẳng ra được** — muốn tới đó phải gom mảnh.
 * Đây là chốt giữ cho hệ ghép mảnh còn là con đường chính.
 */
export const WEAPON_ROLL_TABLE: Array<[number, WeaponTierId]> = [
  [0.0004, 'celestial'],
  [0.0015, 'divine'],
  [0.0060, 'mythic'],
  [0.0250, 'legendary'],
  [0.1000, 'epic'],
  [0.3400, 'rare'],
  [1.0000, 'common'],
];
export function rollWeaponTier(r = Math.random()): WeaponTierId {
  for (const [edge, tier] of WEAPON_ROLL_TABLE) if (r < edge) return tier;
  return 'common';
}
/** Số bản trùng cần gom để lột xác lên bậc trên. */
export const WEAPON_MERGE = 6;
/** Mỗi lần tinh luyện (khi đã ở bậc cao nhất) cộng thêm bấy nhiêu phần công. */
export const WEAPON_REFINE_STEP = 0.35;

// ---------- tên tầng ----------
export const FLOOR_NAMES = [
  'Cổng Xương', 'Hầm Rêu', 'Điện Gãy', 'Hang Dơi', 'Hành Lang Tro', 'Giếng Sâu', 'Vườn Gai', 'Cầu Than Thở', 'Ngục Rỉ Sét', 'Điện Phản Thệ',
  'Bờ Máu', 'Nhà Thờ Đắm', 'Hầm Gai', 'Đầm Lầy Dạ Quang', 'Thư Viện Cháy', 'Phòng Gương', 'Chuông Vỡ', 'Lò Mổ Cũ', 'Vực Than Khóc', 'Điện Đói Khát',
  'Thềm Thực Nhật', 'Rừng Treo Ngược', 'Sa Mạc Xương', 'Biển Tĩnh Lặng', 'Thành Phố Chìm', 'Cổng Sao Rơi', 'Điện Gió Gào', 'Lối Đi Không Tên', 'Bậc Thang Cuối', 'Ngai Vĩnh Cửu',
  'Bãi Chiến Xưa', 'Hầm Cột Gãy', 'Đường Gai Mọc', 'Giếng Khô', 'Phòng Thờ Cũ', 'Cầu Sắt Rỉ', 'Hang Tro Nén', 'Vực Gió Lùa', 'Điện Đổ Nát', 'Cổng Vực Sâu',
  'Sông Máu Ngầm', 'Nhà Xác Trôi', 'Đầm Dạ Quang', 'Hầm Thịt', 'Thư Viện Mốc', 'Phòng Gương Vỡ', 'Chuông Đắm', 'Lò Luyện Tội', 'Vực Khóc Than', 'Điện Huyết Vương',
  'Thềm Sao Rơi', 'Rừng Ngược', 'Sa Mạc Tro', 'Biển Không Sóng', 'Thành Chìm', 'Cổng Thiên Thạch', 'Điện Gió', 'Hành Lang Vô Danh', 'Bậc Thang Xoắn', 'Ngai Sụp Đổ',
  'Hầm Băng Đen', 'Cột Sống Khổng Lồ', 'Động Pha Lê', 'Suối Quên Lãng', 'Cầu Vồng Gãy', 'Vườn Tượng Đá', 'Phòng Thời Gian', 'Hang Phản Chiếu', 'Lối Mòn Vô Tận', 'Cổng Trời Sụp',
  'Điện Lửa Tàn', 'Ruộng Xương Trắng', 'Tháp Nghiêng', 'Đầm Lầy Sôi', 'Hầm Mộ Vua', 'Cổng Sừng Quỷ', 'Phòng Giam Thần', 'Hành Lang Gai Nhọn', 'Vực Sấm Rền', 'Điện Phán Xét',
  'Bến Đò Âm', 'Rừng Mắt Mở', 'Đồi Than Hồng', 'Cầu Hồn Vượt', 'Thung Lũng Quên', 'Cổng Trăng Máu', 'Điện Sương Mù', 'Hang Đom Đóm Ma', 'Bậc Vĩnh Biệt', 'Ngai Hư Không',
  'Cổng Hỗn Mang', 'Hành Lang Lưỡi', 'Phòng Ký Ức', 'Vực Phản Bội', 'Cầu Định Mệnh', 'Điện Tro Tàn', 'Hang Thần Chết', 'Lối Cuối Cùng', 'Bậc Thăng Thiên', 'Ngai Chúa Tể',
  // ---- chặng 101–200: dưới Ngai Chúa Tể vẫn còn một trăm tầng nữa ----
  'Đáy Của Đáy', 'Hầm Xương Thần', 'Lò Rèn Bỏ Hoang', 'Cầu Treo Ngược', 'Điện Không Trần', 'Hang Thở Dài', 'Ruộng Kiếm Gãy', 'Vực Nuốt Tiếng', 'Bậc Đá Chảy', 'Cổng Thứ Hai',
  'Sông Tro Trôi Ngược', 'Nhà Nguyện Sụp', 'Đầm Lầy Thịt', 'Hầm Kén Trứng', 'Thư Viện Không Chữ', 'Phòng Trăm Cửa', 'Chuông Không Tiếng', 'Lò Nung Hồn', 'Vực Gọi Tên', 'Điện Vô Chủ',
  'Thềm Trăng Vỡ', 'Rừng Rễ Sống', 'Sa Mạc Thủy Tinh', 'Biển Dựng Đứng', 'Thành Phố Lộn Ngược', 'Cổng Sao Chết', 'Điện Gió Nghẹn', 'Lối Đi Tự Xoá', 'Bậc Thang Gãy Đôi', 'Ngai Bỏ Trống',
  'Hầm Tro Nguội', 'Cột Trụ Biết Đau', 'Động Muối Đen', 'Suối Máu Ngược Dòng', 'Cầu Xương Sườn', 'Vườn Tượng Khóc', 'Phòng Không Thời Gian', 'Hang Nghìn Mắt', 'Lối Mòn Vòng Tròn', 'Cổng Trời Thứ Hai',
  'Điện Lửa Xanh', 'Ruộng Đầu Lâu', 'Tháp Chôn Ngược', 'Đầm Lầy Sôi Trào', 'Hầm Mộ Thần', 'Cổng Sừng Gãy', 'Phòng Giam Vĩnh Cửu', 'Hành Lang Nghìn Lưỡi', 'Vực Sấm Câm', 'Điện Xử Trảm',
  'Bến Đò Không Người', 'Rừng Mắt Nhắm', 'Đồi Than Nguội', 'Cầu Hồn Đứt', 'Thung Lũng Nhớ', 'Cổng Trăng Tắt', 'Điện Sương Máu', 'Hang Đom Đóm Chết', 'Bậc Vĩnh Kiếp', 'Ngai Hư Vô Thứ Hai',
  'Vực Không Đáy', 'Hành Lang Nuốt Bóng', 'Phòng Ký Ức Giả', 'Vực Thề Gãy', 'Cầu Vô Định', 'Điện Tro Sống', 'Hang Tử Thần Ngủ', 'Lối Không Lối', 'Bậc Rơi Ngược', 'Ngai Kẻ Thứ Hai',
  'Cổng Bàn Tay Thứ Ba', 'Hầm Nhịp Tim', 'Điện Máu Đông', 'Hang Da Thịt', 'Hành Lang Phổi', 'Giếng Tủy Sống', 'Vườn Mạch Máu', 'Cầu Gân Căng', 'Ngục Lồng Ngực', 'Điện Trái Tim Thần',
  'Bờ Vực Cuối', 'Nhà Thờ Không Thần', 'Hầm Thề Nguyền', 'Đầm Lầy Ký Ức', 'Thư Viện Kết Cục', 'Phòng Gương Thật', 'Chuông Báo Tử', 'Lò Mổ Thần Linh', 'Vực Khóc Cuối', 'Điện Bàn Tay Thứ Tư',
  'Thềm Vô Thủy', 'Rừng Cây Xương Sống', 'Sa Mạc Không Bóng', 'Biển Trắng Xoá', 'Thành Phố Chưa Sinh', 'Cổng Khởi Nguyên', 'Điện Vô Ngôn', 'Hành Lang Cuối Cùng Thật', 'Bậc Thang Về Trời', 'NGAI KHỞI NGUYÊN',
];

export type BossKind = 'knight' | 'ogre' | 'lich' | 'demon' | 'queen';

// ---------- tuyệt kỹ của boss ----------
/**
 * Mỗi boss có **một** tuyệt kỹ riêng, và đó là điều duy nhất phân biệt hai con
 * boss cùng `kind`. Trước đây chiêu boss chỉ tra theo `kind` nên cả 37 con chỉ
 * dùng đúng 5 chiêu — đánh tới tầng 60 là người chơi thuộc lòng hết. Nay chiêu
 * gắn vào từng con, nên gặp boss mới là phải đọc lại vạch báo trước.
 *
 * Mười hai chiêu chia thành ba nhóm, và chúng đánh vào ba điểm yếu khác nhau
 * của đội hình để không có một cách chống đỡ nào ăn hết:
 * - **Sát thương thẳng** (`quake`, `judgment`, `meteorrain`, `inferno`) — thử
 *   máu và khả năng chịu đòn của hàng tiền phong.
 * - **Khống chế** (`soulchain`, `frostgrave`, `swarm`) — thử khả năng duy trì
 *   sát thương khi mất người.
 * - **Bào mòn** (`bloodrite`, `plague`, `voidgaze`, `rend`, `eclipse`) — thử
 *   DPS thật: kéo dài trận là boss hồi lại hết những gì đã mất.
 */
export type BossUltId =
  | 'quake' | 'bloodrite' | 'soulchain' | 'plague' | 'meteorrain' | 'frostgrave'
  | 'voidgaze' | 'swarm' | 'rend' | 'inferno' | 'judgment' | 'eclipse';

export interface BossUltDef {
  id: BossUltId;
  /** Màu vạch báo trước và màu chữ cảnh báo. */
  color: string;
  /** Mô tả ngắn cho bảng Sổ Tay Boss — nói đúng thứ người chơi cần đề phòng. */
  desc: string;
}
/**
 * Thông số chung của mười hai chiêu. Mọi con số sát thương ở đây là **hệ số
 * nhân với `atk` của chính con boss đó**, nên chúng tự lớn theo tầng mà không
 * cần bảng riêng cho từng chặng.
 */
export const BOSS_ULTS: Record<BossUltId, BossUltDef> = {
  quake: { id: 'quake', color: '#ff8a3c', desc: 'Nện đất — dồn ×2.4 sát thương lên toàn hàng tiền phong và làm choáng họ.' },
  bloodrite: { id: 'bloodrite', color: '#ff3b52', desc: 'Huyết tế — rút máu cả đội, hút phần đó thành máu cho chính mình.' },
  soulchain: { id: 'soulchain', color: '#c9a8ff', desc: 'Xích hồn — trói ba người bất động và siết ×1.1 sát thương.' },
  plague: { id: 'plague', color: '#8dff9a', desc: 'Ôn dịch — chặn đứng mọi nguồn hồi máu của đội trong 6 giây.' },
  meteorrain: { id: 'meteorrain', color: '#ffb43c', desc: 'Mưa vẫn thạch — năm khối đá rơi vào năm mục tiêu ngẫu nhiên.' },
  frostgrave: { id: 'frostgrave', color: '#8cdcff', desc: 'Băng mộ — đóng băng toàn đội một nhịp, kèm sát thương lan.' },
  voidgaze: { id: 'voidgaze', color: '#a78bfa', desc: 'Hư vô chi nhãn — xoá thẳng 22% máu HIỆN TẠI của mọi người, giáp không cản được.' },
  swarm: { id: 'swarm', color: '#7dff5a', desc: 'Triệu bầy — gọi thêm ba con quái nhỏ vào giữa trận.' },
  rend: { id: 'rend', color: '#ff9a3c', desc: 'Xé giáp — đội mất 30% sát thương trong 7 giây.' },
  inferno: { id: 'inferno', color: '#ff5a1e', desc: 'Liệt hoả — thiêu toàn đội, vết bỏng còn đốt tiếp 5 giây.' },
  judgment: { id: 'judgment', color: '#ffd23c', desc: 'Phán quyết — dồn ×3.6 sát thương vào người đang khoẻ nhất.' },
  eclipse: { id: 'eclipse', color: '#b14bff', desc: 'Nhật thực — boss tự tăng kháng và tốc đánh trong 8 giây.' },
};

export interface BossDef {
  name: string;
  kind: BossKind;
  /** Tuyệt kỹ riêng — mỗi con một chiêu, không con nào trùng nhịp với con trước. */
  ult: BossUltId;
  /** Tên chiêu hiện trên vạch cảnh báo. Đặt theo cốt của từng con. */
  ultName: string;
}
export const BOSSES: BossDef[] = [
  // ---- tầng 1–10: mỗi con một chiêu, xoay đủ mười hai chiêu trước khi lặp ----
  { name: 'Zogma Kẻ Nghiền Xương', kind: 'ogre', ult: 'quake', ultName: 'Nghiền Xương' },
  { name: 'Nyx Dơi Chúa', kind: 'demon', ult: 'bloodrite', ultName: 'Hút Huyết' },
  { name: 'Marrow Cốt Tướng', kind: 'knight', ult: 'rend', ultName: 'Bẻ Giáp' },
  { name: 'Umbra Hầu Bóng', kind: 'lich', ult: 'soulchain', ultName: 'Xích Bóng' },
  { name: 'Grimm Thợ Gặt Nhí', kind: 'knight', ult: 'judgment', ultName: 'Lưỡi Hái Chọn Mặt' },
  { name: 'Slaug Chúa Tể Gai', kind: 'ogre', ult: 'swarm', ultName: 'Gai Nảy Mầm' },
  { name: 'Vexxa Góa Phụ Đen', kind: 'queen', ult: 'plague', ultName: 'Tơ Độc' },
  { name: 'Drowner Quỷ Đầm Lầy', kind: 'demon', ult: 'frostgrave', ultName: 'Nhấn Chìm' },
  { name: 'Karzeth Hiệp Sĩ Tro', kind: 'knight', ult: 'inferno', ultName: 'Tro Bỏng' },
  { name: 'MORGRIM — Kị Sĩ Phản Thệ', kind: 'knight', ult: 'eclipse', ultName: 'Thệ Ước Gãy' },
  // ---- tầng 11–20 ----
  { name: 'Huyết Hầu Tước Varnek', kind: 'demon', ult: 'bloodrite', ultName: 'Yến Huyết' },
  { name: 'Ozzie Hàm Thép', kind: 'ogre', ult: 'quake', ultName: 'Cắn Nghiến' },
  { name: 'Crypta Nữ Tu Máu', kind: 'queen', ult: 'voidgaze', ultName: 'Lời Nguyện Rỗng' },
  { name: 'Fenwick Kẻ Đói', kind: 'ogre', ult: 'meteorrain', ultName: 'Ném Đá Tảng' },
  { name: 'Skraal Chúa Đàn Dơi', kind: 'demon', ult: 'swarm', ultName: 'Gọi Đàn' },
  { name: 'Lillith Búp Bê Gương', kind: 'queen', ult: 'soulchain', ultName: 'Chỉ Điều Khiển' },
  { name: 'Thane Chuông Tử', kind: 'lich', ult: 'judgment', ultName: 'Hồi Chuông Điểm Danh' },
  { name: 'Bolgath Đao Phủ', kind: 'ogre', ult: 'rend', ultName: 'Nhát Chặt Ngang' },
  { name: 'Morgatha Mụ Phù Thủy', kind: 'lich', ult: 'plague', ultName: 'Nồi Thuốc Thối' },
  { name: 'ISHVARA — Sứ Đồ Đói Khát', kind: 'queen', ult: 'voidgaze', ultName: 'Cơn Đói Không Đáy' },
  // ---- tầng 21–30 ----
  { name: 'Azkel Thiên Sứ Sa Ngã', kind: 'demon', ult: 'judgment', ultName: 'Phán Quyết Sa Ngã' },
  { name: 'Root Vua Rừng Treo', kind: 'ogre', ult: 'soulchain', ultName: 'Rễ Siết Cổ' },
  { name: 'Xol Chúa Tể Sa Mạc', kind: 'lich', ult: 'rend', ultName: 'Bão Cát Mài' },
  { name: 'Thủy Quái Leviar', kind: 'queen', ult: 'frostgrave', ultName: 'Xoáy Nước Đóng Băng' },
  { name: 'Dusk Bóng Đèn Tắt', kind: 'lich', ult: 'eclipse', ultName: 'Tắt Đèn' },
  { name: 'Astraeus Kẻ Ăn Sao', kind: 'demon', ult: 'meteorrain', ultName: 'Nuốt Sao Nhả Đá' },
  { name: 'Zephyr Linh Hồn Gió', kind: 'lich', ult: 'swarm', ultName: 'Gió Cuốn Xác' },
  { name: 'Null Kẻ Vô Danh', kind: 'knight', ult: 'voidgaze', ultName: 'Xoá Tên' },
  { name: 'Omega Hộ Vệ Ngai', kind: 'knight', ult: 'quake', ultName: 'Chấn Ngai' },
  { name: 'VÔ DIỆN THẦN — Bàn Tay Trái', kind: 'demon', ult: 'inferno', ultName: 'Bàn Tay Bốc Cháy' },
  // ---- tầng 40–100: cứ mười tầng một con ----
  { name: 'VEXAL — Chúa Tể Vực Sâu', kind: 'demon', ult: 'eclipse', ultName: 'Vực Nuốt Ánh Sáng' },
  { name: 'CARMILLA — Huyết Nữ Hoàng', kind: 'queen', ult: 'bloodrite', ultName: 'Vũ Hội Máu' },
  { name: 'ZERATH — Kẻ Nuốt Sao', kind: 'lich', ult: 'meteorrain', ultName: 'Thiên Hà Sụp' },
  { name: 'KORGATH — Thần Sấm Sụp Đổ', kind: 'ogre', ult: 'quake', ultName: 'Sấm Rơi Xuống Đất' },
  { name: 'ARCHON — Thẩm Phán Lửa', kind: 'knight', ult: 'inferno', ultName: 'Hoả Đình Phán Xử' },
  { name: 'NYX — Hình Hài Vô Định', kind: 'demon', ult: 'voidgaze', ultName: 'Nhìn Thẳng Vào Hư Vô' },
  { name: 'CHÚA TỂ HỖN MANG — Khởi Nguồn', kind: 'demon', ult: 'plague', ultName: 'Hỗn Mang Ăn Mòn' },
  // ---- tầng 110–200: chặng mới, và con cuối cùng đóng lại cả hai trăm tầng ----
  { name: 'THANATOS — Kẻ Gác Đáy Của Đáy', kind: 'knight', ult: 'judgment', ultName: 'Bản Án Không Kháng' },
  { name: 'SILVANUS — Rễ Sống Nghìn Năm', kind: 'lich', ult: 'swarm', ultName: 'Rễ Nảy Mầm' },
  { name: 'ASTRAEA — Nữ Thần Sao Chết', kind: 'queen', ult: 'meteorrain', ultName: 'Mưa Sao Tang Lễ' },
  { name: 'GORVATH — Cột Trụ Biết Đau', kind: 'ogre', ult: 'quake', ultName: 'Trụ Trời Đổ' },
  { name: 'AZRAEL — Lưỡi Hái Lửa Xanh', kind: 'knight', ult: 'inferno', ultName: 'Hoả Táng' },
  { name: 'MNEMOS — Kẻ Ăn Ký Ức', kind: 'lich', ult: 'soulchain', ultName: 'Xích Ký Ức' },
  { name: 'THE HEART — Trái Tim Thần Còn Đập', kind: 'demon', ult: 'bloodrite', ultName: 'Nhịp Đập Cuối' },
  { name: 'ORACLE — Bàn Tay Thứ Tư', kind: 'queen', ult: 'voidgaze', ultName: 'Mắt Nhìn Xuyên Số Mệnh' },
  { name: 'GLACIUS — Vô Ngôn Chi Chủ', kind: 'lich', ult: 'frostgrave', ultName: 'Im Lặng Đóng Băng' },
  { name: 'KHỞI NGUYÊN — Bàn Tay Thứ Năm', kind: 'demon', ult: 'rend', ultName: 'Xé Toạc Định Mệnh' },
];
export const bossUltOf = (b: BossDef): BossUltDef => BOSS_ULTS[b.ult];

// ============ NGỌC HUYẾT — nâng chỉ số cho Kael ============
// Ngọc vốn chỉ dùng để triệu hồi; đây là nơi tiêu thứ hai, và là cách để
// người chơi dồn sức vào nhân vật chính thay vì rải đều cho đồng hành.
export type RuneId = 'atk' | 'hp' | 'crit' | 'cdmg' | 'aspd' | 'rage';
export interface RuneDef {
  id: RuneId; name: string; desc: string; color: string;
  /** Mức cộng mỗi cấp. */
  per: number;
  /** Trần số cấp — các chỉ số theo tỉ lệ phần trăm cần trần để không vỡ. */
  max: number;
  kind: 'mul' | 'add';
}
export const RUNES: RuneDef[] = [
  { id: 'atk', name: 'Ngọc Sát Phạt', desc: 'Sát thương của Kael', color: '#ff5a4a', per: 0.08, max: 400, kind: 'mul' },
  { id: 'hp', name: 'Ngọc Kiên Cường', desc: 'Máu tối đa của Kael', color: '#3fe0b0', per: 0.08, max: 400, kind: 'mul' },
  { id: 'crit', name: 'Ngọc Tử Huyệt', desc: 'Tỉ lệ chí mạng', color: '#ffd23c', per: 0.012, max: 50, kind: 'add' },
  { id: 'cdmg', name: 'Ngọc Trí Mạng', desc: 'Sát thương chí mạng', color: '#ff4fd8', per: 0.06, max: 120, kind: 'add' },
  { id: 'aspd', name: 'Ngọc Phong Hành', desc: 'Tốc độ đánh', color: '#8cdcff', per: 0.015, max: 60, kind: 'add' },
  { id: 'rage', name: 'Ngọc Cuồng Nộ', desc: 'Tốc độ tích Nộ Khí', color: '#a78bfa', per: 0.05, max: 60, kind: 'add' },
];
/** Chi phí Ngọc để nâng khảm từ cấp `lvl` lên `lvl+1`. */
export function runeCostAt(lvl: number): number {
  return Math.ceil(70 * Math.pow(1.2, Math.max(0, lvl)));
}
export function runeCostRange(lvl: number, n: number): number {
  if (n <= 0) return 0;
  const r = 1.2;
  const first = 70 * Math.pow(r, Math.max(0, lvl));
  return Math.ceil(first * (Math.pow(r, n) - 1) / (r - 1));
}

// ============ TIẾN HOÁ — cứ 50 cấp Kael đổi hình hài ============
export const EVO_EVERY = 50;
export interface EvoStage {
  name: string;
  /** Chiêu thức mở khoá ở bậc này (bậc 0 là chiêu khởi đầu). */
  skill: SkillId;
  skillName: string;
  skillDesc: string;
  aura: string;
  accessory: AccessoryKind;
  /** Hệ số nhân sát thương cộng dồn theo bậc. */
  mul: number;
}
export const EVOLUTIONS: EvoStage[] = [
  {
    name: 'Kiếm Sĩ Lưu Vong', skill: 'double', skillName: 'Song Kiếm',
    skillDesc: 'Mỗi đòn chém thêm một nhát (70% sát thương).',
    aura: '#c2172f', accessory: 'none', mul: 1,
  },
  {
    name: 'Huyết Nghiệp Giả', skill: 'lifesteal', skillName: 'Huyết Ẩm',
    skillDesc: 'Hút 5% sát thương gây ra thành máu (trần hút máu toàn đội 10%).',
    aura: '#ff3b52', accessory: 'headband', mul: 1.35,
  },
  {
    name: 'Đồ Tể Vực Sâu', skill: 'execute', skillName: 'Tử Hình',
    skillDesc: 'Nhân đôi sát thương lên kẻ địch dưới 30% máu.',
    aura: '#ff7a3c', accessory: 'horns', mul: 1.82,
  },
  {
    name: 'Hộ Pháp Trảm Long', skill: 'splash', skillName: 'Chấn Địa',
    skillDesc: 'Nhát chém lan ra kẻ địch xung quanh (55% sát thương).',
    aura: '#ffb43c', accessory: 'horns', mul: 2.46,
  },
  {
    name: 'Cuồng Thần Huyết Nguyệt', skill: 'berserk', skillName: 'Cuồng Chiến',
    skillDesc: 'Dưới 50% máu, sát thương nhân 1.6.',
    aura: '#ff4fd8', accessory: 'crown', mul: 3.32,
  },
  {
    name: 'Thiên Trảm Sứ', skill: 'flurry', skillName: 'Loạn Trảm',
    skillDesc: 'Chém liên hoàn, chí mạng nhân 2.5, tốc đánh tăng 20%.',
    aura: '#a78bfa', accessory: 'crown', mul: 4.48,
  },
  {
    name: 'Vô Diện Nghịch Tử', skill: 'meteor', skillName: 'Thiên Thạch',
    skillDesc: 'Cứ 4 đòn gọi thiên thạch nổ diện rộng ×2.5 sát thương.',
    aura: '#8cdcff', accessory: 'mask', mul: 6.05,
  },
  {
    name: 'Khởi Nguồn Đoạt Vị', skill: 'annihilate', skillName: 'Diệt Thế',
    skillDesc: 'Chém lan diện rộng, Tử Hình và phản đòn 60%.',
    aura: '#7dff5a', accessory: 'halo', mul: 8.16,
  },
];
export const MAX_EVO = EVOLUTIONS.length - 1;
export const evoStageOf = (kaelLevel: number): number =>
  Math.max(0, Math.min(MAX_EVO, Math.floor(kaelLevel / EVO_EVERY)));

// ============ DANH HIỆU & KHUNG HỒ SƠ ============
// Mỗi 100 cấp mở một bộ khung mới kèm danh hiệu mới. Mười bậc, càng về sau
// càng nặng ký — đây là phần thưởng thuần trưng bày, không đụng tới chỉ số.
export interface TitleDef {
  level: number;
  title: string;
  /** Màu viền khung. */
  frame: string;
  /** Màu phát sáng quanh khung. */
  glow: string;
  /** Số hoạ tiết góc khung (0–4) — bậc càng cao khung càng cầu kỳ. */
  ornament: number;
  desc: string;
}
export const TITLES: TitleDef[] = [
  { level: 1, title: 'Kẻ Mang Dấu Ấn', frame: '#9db0c4', glow: '#4a5a6e', ornament: 0, desc: 'Vết khắc trên cổ vẫn còn rỉ máu mỗi đêm.' },
  { level: 100, title: 'Lưỡi Kiếm Trăng Máu', frame: '#3fb9ff', glow: '#1868a8', ornament: 0, desc: 'Trăm tầng máu đã mài sắc lưỡi Trảm Long.' },
  { level: 200, title: 'Sát Tinh Vực Sâu', frame: '#3fe0b0', glow: '#178a6a', ornament: 1, desc: 'Quỷ dưới vực gọi tên anh để doạ nhau.' },
  { level: 300, title: 'Chấp Chưởng Huyết Nghiệp', frame: '#ffd23c', glow: '#a8741e', ornament: 1, desc: 'Nghiệp máu không còn là gánh nặng, mà là vũ khí.' },
  { level: 400, title: 'Đồ Thần Giả', frame: '#ff9a3c', glow: '#a8541e', ornament: 2, desc: 'Kẻ đã chém ngã thứ từng được thờ phụng.' },
  { level: 500, title: 'Nghịch Thiên Kiếm Chủ', frame: '#ff3b52', glow: '#8a1020', ornament: 2, desc: 'Trời định một đường, anh chém ra đường khác.' },
  { level: 600, title: 'Vô Thượng Huyết Đế', frame: '#ff4fd8', glow: '#8a1e6e', ornament: 3, desc: 'Ngai vàng dựng bằng xương của những kẻ chắn đường.' },
  { level: 700, title: 'Bất Diệt Chi Hồn', frame: '#a78bfa', glow: '#5a3aa8', ornament: 3, desc: 'Chết đi sống lại nhiều tới mức thần chết bỏ đếm.' },
  { level: 800, title: 'Chúa Tể Vực Vô Tận', frame: '#8cdcff', glow: '#2a6a9a', ornament: 4, desc: 'Dưới đáy không còn đáy, và anh vẫn đang đi xuống.' },
  { level: 900, title: 'Khởi Nguồn Tái Thế', frame: '#7dff5a', glow: '#2a9e1e', ornament: 4, desc: 'Nơi mọi dấu ấn được khắc, giờ khắc theo ý anh.' },
];
export const titleTierOf = (kaelLevel: number): number =>
  Math.max(0, Math.min(TITLES.length - 1, Math.floor(kaelLevel / 100)));

// ============ HẰNG SỐ CÂN BẰNG ============
// Bất biến cốt lõi: sức mạnh người chơi mua bằng vàng tăng theo
//   growthPerWave = GOLD_RATE ^ (ln(LEVEL_POWER) / ln(LEVEL_COST))
// nên FOE_HP_RATE được chọn khớp con số đó, cộng thêm biên an toàn nhỏ mà
// các nguồn nhân khác (cấp từ boss, trang bị, vũ khí, Thăng Hoa) sẽ bù vào.
export const BAL = {
  /** Máu quái đợt 1 tầng 1 (đã nâng 10% theo yêu cầu cân bằng). */
  FOE_HP0: 37.4,
  /** Sát thương quái đợt 1 tầng 1 (đã nâng 10%). */
  FOE_ATK0: 6.05,
  /** Máu quái nhân lên mỗi đợt (7 đợt = 1 tầng → ×1.29/tầng). */
  FOE_HP_RATE: 1.0375,
  /** Sát thương quái tăng chậm hơn máu → về sau đội hình bền hơn. */
  FOE_ATK_RATE: 1.0325,
  /**
   * Buff sức mạnh quái: **+50%** vào cả Máu lẫn Công, ở mọi tầng.
   * Nhân ở gốc (`foeHpBase`/`foeAtkBase`) chứ không sửa `FOE_HP0`/`FOE_ATK0`,
   * để hai con số gốc còn giữ nguyên ý nghĩa lịch sử và lần buff này gỡ ra
   * được bằng đúng một dòng nếu nó quá tay.
   */
  FOE_POWER_MUL: 1.5,
  /**
   * Sát thương quái cộng dồn **tuyến tính** theo tầng, chồng lên đường cong
   * nhân sẵn có: mỗi tầng +1.8%, tối đa +450%.
   * Đây là câu trả lời cho việc càng về sau đội hình càng bền: máu quái vốn
   * đã tăng nhanh hơn sát thương, nên nếu không có nhánh này thì tầng 80 chỉ
   * là tầng 40 kéo dài — quái cắn không đau, chỉ lâu chết.
   */
  FOE_LATE_ATK_PER_FLOOR: 0.018,
  FOE_LATE_ATK_CAP: 4.5,
  /**
   * ---------- ĐƯỜNG CONG CHẶNG SAU ----------
   * Vấn đề đang sửa: mười lăm tầng đầu vừa tay, nhưng càng xuống sâu càng dễ.
   * Lý do là các nguồn nhân sức mạnh của người chơi (Thăng Hoa, Ngọc Khảm, vũ
   * khí, vật phẩm, Liên Kết) cộng dồn nhanh hơn `FOE_HP_RATE` — mà đó là một
   * khoản lời **cố định theo thời gian chơi**, không phải theo tầng.
   *
   * Nên câu trả lời cũng phải bám theo TẦNG chứ không theo đợt: từ
   * `FOE_LATE_FLOOR` trở đi, mỗi tầng nhân thêm `FOE_LATE_HP_RATE` vào máu và
   * `FOE_LATE_ATK_RATE` vào sát thương. Mười lăm tầng đầu không đụng tới một
   * con số nào, tầng 100 nặng thêm khoảng ×2.8 máu, tầng 200 khoảng ×9.
   *
   * Hai trần tồn tại để Vực Vô Tận (đã có `ENDLESS_RATE` ×2 mỗi tầng) không bị
   * nhân chồng hai lần thành bất khả thi.
   */
  FOE_LATE_FLOOR: 15,
  FOE_LATE_HP_RATE: 1.012,
  FOE_LATE_HP_CAP: 10,
  FOE_LATE_ATK_RATE: 1.009,
  FOE_LATE_ATK_RATE_CAP: 6,
  /**
   * Từ tầng này trở đi quái bắt đầu **tự hồi máu**, và mỗi tầng hồi nhanh
   * thêm một chút. Đây là bộ lọc DPS: đội chỉ có máu mà thiếu sát thương sẽ
   * đứng mãi không hạ nổi, thay vì thắng chậm.
   */
  FOE_REGEN_FLOOR: 20,
  /** Máu hồi mỗi giây (tỉ lệ máu tối đa) cộng thêm cho mỗi tầng vượt mốc trên. */
  FOE_REGEN_PER_FLOOR: 0.0006,
  /** Trần hồi máu của quái thường (3% → 5%/giây ở chặng rất sâu). */
  FOE_REGEN_CAP: 0.05,
  /** Boss hồi nhanh hơn quái thường bấy nhiêu lần. */
  BOSS_REGEN_MUL: 1.5,
  /** Vàng rơi mỗi đợt. */
  GOLD0: 9,
  GOLD_RATE: 1.055,
  /** Chi phí nâng cấp: C0 × COST_RATE^level. */
  UP_COST0: 48,
  UP_COST_RATE: 1.16,
  /**
   * Riêng đồng hành đắt thêm **20%** so với bảng giá gốc.
   * Nhân ở ngoài thay vì sửa `UP_COST0` vì `UP_COST0` còn là gốc tính giá tôi
   * luyện của Kael (×3) — đổi nó thì Kael cũng đắt lên theo, mà đó không phải
   * điều muốn. Hệ số nằm ở đây nên gỡ ra được bằng đúng một dòng.
   */
  COMPANION_UP_COST_MUL: 1.2,
  /** Sức mạnh nhận được mỗi cấp. */
  LEVEL_POWER: 1.1,
  /** Máu nhận được mỗi cấp (thấp hơn công một chút để boss vẫn nguy hiểm). */
  LEVEL_HP: 1.093,
  /**
   * Hệ số khó thêm cho mỗi tầng vượt quá `TOTAL_FLOORS` (Vực Vô Tận): **2.0**.
   * Nghĩa là mỗi lượt dọn xong một tầng Vực Vô Tận thì quái tầng sau mạnh hơn
   * đúng 100% — đây là nơi duy nhất đường cong được phép dốc đứng như vậy, vì
   * tới đó người chơi đã có Thăng Hoa, vũ khí bậc cao và Ngọc Khảm để nhân
   * ngược lại. Trước mốc `TOTAL_FLOORS` con số này không có hiệu lực.
   */
  ENDLESS_RATE: 2.0,
  /** Ngọc rơi cơ bản. */
  GEM_CHANCE: 0.28,
  /** Thưởng ngoại tuyến = tỉ lệ này × tốc độ farm chủ động. */
  OFFLINE_RATE: 0.35,
  OFFLINE_CAP_H: 8,
  /**
   * Số giờ đầu tiên được tính **trọn** tỉ lệ trên. Bằng đúng trần gốc, nên ai
   * không nâng Di Tích `restT` thì không thấy khác gì.
   */
  OFFLINE_FULL_H: 8,
  /**
   * Mỗi giây vắng mặt **sau** mốc `OFFLINE_FULL_H` chỉ còn tính bằng nửa.
   * Trần vẫn là `offlineCapH()` (8 giờ, nâng được tới 24 nhờ Di Tích), nên
   * phần kéo dài thêm vẫn đáng nâng — chỉ là không còn đáng bằng tám giờ đầu.
   * Mục đích: người ngủ một đêm rồi vào chơi vẫn hơn hẳn người bỏ máy cả tuần,
   * nên nghỉ dài không còn là cách farm tối ưu.
   */
  OFFLINE_LATE_RATE: 0.5,
  /** Thăng Hoa: mỗi Huyết Ấn cộng bấy nhiêu vào hệ số nhân toàn cục. */
  SEAL_BONUS: 0.18,
  /** Tầng tối thiểu để được Thăng Hoa. */
  SEAL_MIN_FLOOR: 25,
  /**
   * ---------- HỒI SINH ----------
   * Kael gục là mất luôn nguồn sát thương chính, nên anh đứng dậy nhanh và
   * **luôn** trong khoảng 1–3 giây: hai hệ số giảm thời gian hồi sinh (Liên
   * Kết và Di Tích) vẫn có tác dụng, nhưng bị kẹp trong khoảng đó để trận đấu
   * không bao giờ rơi vào cảnh nhìn màn hình trống chờ nhân vật chính.
   * Đồng hành giữ nhịp cũ (6 giây × hệ số) — họ chết là một cái giá thật.
   */
  KAEL_RESPAWN: 2.2,
  KAEL_RESPAWN_MIN: 1,
  KAEL_RESPAWN_MAX: 3,
  COMPANION_RESPAWN: 6,
  /** Cả đội cùng gục thì ai cũng đứng dậy trong tối đa bấy nhiêu giây. */
  WIPE_RESPAWN_MAX: 3,
  /** Cấp tối thiểu của Kael để mở khoá tua ×4. */
  SPEED_X4_LEVEL: 400,
  /** Nộ khí đầy thì tung tuyệt kỹ. */
  RAGE_MAX: 100,
  /** Cửa sổ nối chuỗi Liên Trảm (giây). */
  COMBO_WINDOW: 3.2,
  COMBO_MAX: 50,
  /**
   * Đồng hành giữ 60% sức mạnh (trước đây 25%).
   * Đổi trục thiết kế: Kael không còn là nguồn sát thương áp đảo, đội hình
   * mới là thứ quyết định — nhờ vậy 72 đồng hành và Liên Kết mới có ý nghĩa.
   */
  COMPANION_POWER: 0.6,
  /**
   * Buff chung cho **mọi** đồng hành: +20% Công và +20% Máu, nhân sau
   * `COMPANION_POWER`. Tách riêng thay vì sửa thẳng 0.6 → 0.72 để lần cân
   * bằng sau còn đọc được đâu là trục thiết kế (60%) và đâu là lần buff (20%).
   */
  COMPANION_BUFF: 1.2,
  /**
   * Cắt 25% máu của **cả Kael lẫn đồng hành**, nhân vào cuối đường tính máu.
   * Một hằng số dùng chung cho hai bên là cố ý: máu hai phe phải nhúc nhích
   * cùng nhau, nếu không thì hàng tiền phong và Kael lệch vai trò.
   */
  PARTY_HP_TRIM: 0.75,
  /**
   * Sát thương gốc của Kael ở cấp 1 — hạ còn 1/3 (95 → 32).
   * Kael bắt đầu yếu và mạnh lên bằng cấp, Ngọc, Tiến Hoá, vũ khí; không còn
   * chuyện một mình cân cả tầng ngay từ đợt đầu.
   */
  KAEL_ATK0: 32,
  /** Máu gốc của Kael ở cấp 1 — gấp đôi để bù cho phần công bị cắt. */
  KAEL_HP0: 640,

  // ---------- TRẦN SỨC MẠNH ----------
  // Mọi trần nằm ở đây, không rải rác trong engine: sửa một chỗ là toàn bộ
  // đường tính (Kael, đồng hành, giao diện) đổi theo cùng lúc.
  /** Trần chí mạng của đồng hành. */
  CRIT_CAP: 0.6,
  /**
   * Trần chí mạng của **riêng Kael**: 60% → **40%**.
   * Kael ăn chí mạng từ quá nhiều nguồn cùng lúc (Ngọc Tử Huyệt, vật phẩm,
   * vũ khí, Liên Kết) nên chạm trần rất sớm và mọi nguồn sau đó thành vô
   * nghĩa. Hạ trần xuống 40% đẩy giá trị về phía Ngọc Trí Mạng và tốc đánh —
   * hai thứ vẫn còn chỗ để lớn. Đồng hành giữ nguyên 60%.
   */
  KAEL_CRIT_CAP: 0.4,
  /** Mỗi nguồn hút máu đóng góp tối đa bấy nhiêu. */
  LIFESTEAL_STACK: 0.05,
  /** Trần hút máu sau khi cộng mọi nguồn. */
  LIFESTEAL_CAP: 0.1,
  /** Hồi máu tự nhiên mỗi giây, theo tỉ lệ máu tối đa (1.2%/s → 0.3%/s). */
  REGEN_PS: 0.003,
  /** Trần phần công cộng thêm từ vật phẩm (+800%). */
  ITEM_ATK_CAP: 8,
  /** Trần phần máu cộng thêm từ vật phẩm (+1200%) — máu không phá cân bằng. */
  ITEM_HP_CAP: 12,
  /** Trần chí mạng cộng thêm từ vật phẩm. */
  ITEM_CRIT_CAP: 0.45,
  /** Trần tốc đánh cộng thêm từ vật phẩm. */
  ITEM_ASPD_CAP: 1.2,

  // ---------- KHỐNG CHẾ ----------
  /** Trần tỉ lệ gây choáng/đóng băng của một đòn đánh. */
  CC_CHANCE_CAP: 0.2,
  /** Thời gian khống chế (giây). */
  CC_DURATION: 0.5,

  // ---------- BOSS ----------
  /** Máu boss so với quái thường cùng đợt (2.4 → 6.0, tức +150%). */
  BOSS_HP_MUL: 6,
  /** Sát thương boss so với quái thường cùng đợt (1.3 → 1.95, tức +50%). */
  BOSS_ATK_MUL: 1.95,
  /**
   * Boss còn ăn thêm một bậc thang riêng theo tầng, trên cả `FOE_LATE_*`.
   * Boss là chỗ người chơi đo sức mình, nên nó phải cứng lên nhanh hơn quái
   * thường — nếu không thì tới chặng sau boss chỉ là một con quái to máu.
   *
   * Bậc thang bắt đầu đúng ở `FOE_LATE_FLOOR` nên **mười lăm tầng đầu không
   * đổi một con số nào** — đó là yêu cầu: chặng đầu đang vừa tay, chỉ chặng
   * sau mới bị nhẹ. Tầng 50 boss cứng thêm ~37%, tầng 200 gấp bốn.
   */
  BOSS_LATE_HP_RATE: 1.009,
  BOSS_LATE_HP_CAP: 4,
  BOSS_LATE_ATK_RATE: 1.005,
  BOSS_LATE_ATK_CAP: 2.2,
  /** Thời gian báo trước (telegraph) của chiêu boss — 1.15s → 0.8s. */
  BOSS_TELEGRAPH: 0.8,
  /**
   * ---------- KHÁNG CỦA BOSS ----------
   * Boss (và **chỉ** boss) giảm sát thương nhận vào theo hai đường riêng:
   * `phys` chặn đòn cận chiến, `magic` chặn đòn tầm xa. Kael luôn đánh cận
   * chiến nên anh ăn kháng vật lý; đội hình toàn cung/pháp sẽ ăn kháng phép.
   *
   * Đặt hai con số bằng nhau là cố ý ở mốc khởi điểm — cái tạo ra lựa chọn là
   * `BOSS_RES_SPREAD` bên dưới, khiến từng con boss lệch về một phía, nên đội
   * hình lai (vừa cận vừa xa) luôn qua được, còn đội hình dồn hết vào một
   * kiểu sát thương sẽ có những con boss rất khó gặm.
   */
  BOSS_PHYS_RES0: 0.15,
  BOSS_MAGIC_RES0: 0.15,
  /** Mỗi tầng cộng thêm bấy nhiêu vào cả hai loại kháng. */
  BOSS_RES_PER_FLOOR: 0.0035,
  /** Độ lệch giữa hai loại kháng, đổi dấu theo từng con boss. */
  BOSS_RES_SPREAD: 0.12,
  /** Trần cứng của một loại kháng — quá mốc này thì mọi đội hình đều tắc. */
  BOSS_RES_CAP: 0.55,
  /** Kháng cộng thêm trong lúc boss đang bật tuyệt kỹ Nhật Thực. */
  BOSS_ULT_RES: 0.2,
  /** Nhật Thực kéo dài bấy nhiêu giây và nhân tốc ra đòn của boss lên bấy nhiêu. */
  BOSS_ULT_BUFF_T: 8,
  BOSS_ULT_HASTE: 1.6,
  /** Xé Giáp — đội mất bấy nhiêu phần sát thương, trong bấy nhiêu giây. */
  TEAM_WEAKEN: 0.3,
  TEAM_WEAKEN_T: 7,
  /** Ôn Dịch — chặn mọi nguồn hồi máu của đội trong bấy nhiêu giây. */
  TEAM_NOHEAL_T: 6,
  /** Liệt Hoả — vết bỏng kéo dài bấy nhiêu giây, mỗi giây mất bấy nhiêu phần `atk` của boss. */
  BURN_T: 5,
  BURN_DPS: 0.22,
  /** Vàng rơi từ boss — nâng 12 → 16 để bù cho phần máu và kháng vừa cộng. */
  BOSS_GOLD_MUL: 16,

  // ---------- LIÊN KẾT ĐỒNG HÀNH → KAEL ----------
  /**
   * Đồng hành nay **cộng thẳng chỉ số cho Kael**, không chỉ đứng đánh cạnh anh.
   * Mỗi người cộng `BOND_*_PER`, nhân theo bậc hiếm (`1 + bậc × BOND_RARITY_STEP`),
   * nên một Thần Thoại đáng bằng ba Thường.
   *
   * Người ở **đội tiếp viện** vẫn tính, nhưng chỉ bằng `BOND_RESERVE_W` — gom
   * đủ 50 đồng hành là có ý nghĩa, mà 10 chỗ trên sân vẫn là chỗ đáng tranh.
   */
  BOND_ATK_PER: 0.025,
  BOND_HP_PER: 0.03,
  BOND_RARITY_STEP: 0.5,
  BOND_RESERVE_W: 0.25,
  /** Trần phần cộng — không có trần thì 72 đồng hành sẽ nuốt mọi hệ khác. */
  BOND_ATK_CAP: 1.2,
  BOND_HP_CAP: 1.5,
} as const;

// ============ ĐỘ KHÓ VỰC VÔ TẬN ============
/**
 * Ba nấc độ khó, chỉ mở sau khi dọn trọn 200 tầng và bước vào Vực Vô Tận.
 *
 * Đây là chỗ duy nhất trong game mà **phần thưởng đi ngược với độ khó**: quái
 * mạnh hơn nhưng Vàng/Ngọc rơi ra lại ít hơn. Nếu chỉ có vậy thì không ai
 * chọn Hard/Evil, nên bù lại chúng nhân mạnh Ấn Điểm của Huyết Lệnh và là
 * điều kiện mở hai món đắt nhất trong Cửa Hàng — người chơi đổi tốc độ farm
 * lấy tiến độ mùa giải và quyền mua đồ hiếm.
 */
export type DungeonMode = 'normal' | 'hard' | 'evil';
export interface DungeonModeDef {
  id: DungeonMode;
  name: string;
  short: string;
  desc: string;
  color: string;
  /** Nhân vào cả Máu lẫn Công của quái. */
  foeMul: number;
  /** Nhân vào Vàng và Ngọc rơi ra. */
  rewardMul: number;
  /** Nhân vào Ấn Điểm nhận được từ nhiệm vụ và chiến đấu. */
  edictMul: number;
}
export const DUNGEON_MODES: DungeonModeDef[] = [
  {
    id: 'normal', name: 'THƯỜNG', short: 'Thường',
    desc: 'Vực Vô Tận nguyên bản — mỗi tầng dọn xong thì tầng sau quái mạnh gấp đôi.',
    color: '#8cdcff', foeMul: 1, rewardMul: 1, edictMul: 1,
  },
  {
    id: 'hard', name: 'HARD — NGHIỆT ĐỊA', short: 'Hard',
    desc: 'Quái mạnh hơn 100%. Vàng và Ngọc rơi ra ít hơn 10%. Ấn Điểm ×1.8.',
    color: '#ff9a3c', foeMul: 2, rewardMul: 0.9, edictMul: 1.8,
  },
  {
    id: 'evil', name: 'EVIL — TÀ VỰC', short: 'Evil',
    desc: 'Quái mạnh hơn 150%. Vàng và Ngọc rơi ra ít hơn 20%. Ấn Điểm ×2.6 và mở khoá hai món đắt nhất trong Cửa Hàng.',
    color: '#b14bff', foeMul: 2.5, rewardMul: 0.8, edictMul: 2.6,
  },
];
export const dungeonModeDef = (m: DungeonMode): DungeonModeDef =>
  DUNGEON_MODES.find((d) => d.id === m) ?? DUNGEON_MODES[0];

/** Chi phí nâng 1 cấp từ `lvl` lên `lvl+1`. */
export function upgradeCostAt(lvl: number): number {
  return Math.ceil(BAL.UP_COST0 * Math.pow(BAL.UP_COST_RATE, Math.max(0, lvl - 1)));
}
/** Tổng chi phí nâng `n` cấp liên tiếp — dùng công thức cấp số nhân, không lặp. */
export function upgradeCostRange(lvl: number, n: number): number {
  if (n <= 0) return 0;
  const r = BAL.UP_COST_RATE;
  const first = BAL.UP_COST0 * Math.pow(r, Math.max(0, lvl - 1));
  return Math.ceil(first * (Math.pow(r, n) - 1) / (r - 1));
}
// ---------- bảng giá riêng của đồng hành ----------
// Ba hàm dưới là ba hàm trên nhân `COMPANION_UP_COST_MUL`. Chúng phải đi
// thành bộ ba: giá một cấp, giá n cấp và số cấp mua được — lệch một cái là
// nút "MAX" tính ra số cấp mà ví không trả nổi.
/** Chi phí nâng đồng hành 1 cấp từ `lvl` lên `lvl+1`. */
export function companionCostAt(lvl: number): number {
  return Math.ceil(upgradeCostAt(lvl) * BAL.COMPANION_UP_COST_MUL);
}
/** Tổng chi phí nâng đồng hành `n` cấp liên tiếp. */
export function companionCostRange(lvl: number, n: number): number {
  return Math.ceil(upgradeCostRange(lvl, n) * BAL.COMPANION_UP_COST_MUL);
}
/** Số cấp đồng hành mua được tối đa với `gold`. */
export function companionLevelsAffordable(lvl: number, gold: number, cap: number): number {
  return levelsAffordable(lvl, gold / BAL.COMPANION_UP_COST_MUL, cap);
}

/** Số cấp mua được tối đa với `gold` — nghịch đảo của công thức trên. */
export function levelsAffordable(lvl: number, gold: number, cap: number): number {
  const r = BAL.UP_COST_RATE;
  const first = BAL.UP_COST0 * Math.pow(r, Math.max(0, lvl - 1));
  if (gold < first) return 0;
  const n = Math.floor(Math.log(1 + (gold * (r - 1)) / first) / Math.log(r));
  return Math.max(0, Math.min(cap, n));
}
