/**
 * FSRS-5 — mô hình trí nhớ của Đèn Lồng Ký Ức và của thẻ "Hôm nay học gì".
 *
 * Mỗi từ mang ba con số thay cho một bậc cố định:
 *   S (độ bền)   số ngày để khả năng nhớ tụt từ 100% xuống 90%.
 *   D (độ khó)   1–10, từ khó thì mỗi lần nhớ đúng S tăng ít hơn.
 *   R (độ sáng)  xác suất còn nhớ NGAY LÚC NÀY, tính từ S và số ngày đã trôi qua.
 *
 * Hẹn ôn đúng lúc R chạm 90% — vì thế khoảng cách mỗi từ một khác, chứ không phải
 * 1 · 3 · 7 · 14 · 30 cho mọi từ. Trọng số là bộ mặc định của FSRS-5 (open-spaced-repetition),
 * khớp trên hàng trăm triệu lượt ôn thật; chưa đủ dữ liệu riêng của bạn để tự khớp lại.
 */

export const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11,
  0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81;
export const DAY_MS = 864e5;

/** Quên = 1 · Khó = 2 · Được = 3 · Dễ = 4. */
export type Grade = 1 | 2 | 3 | 4;

export interface Mem {
  /** Độ bền, ngày. */
  S: number;
  /** Độ khó 1–10. */
  D: number;
  /** Lúc ôn gần nhất, ms. */
  t: number;
}

/** Mức nhớ muốn giữ: ôn lại khi R tụt tới đây. */
export const GIU = 0.9;
export const MAX_NGAY = 365;

const clampD = (d: number) => Math.min(10, Math.max(1, d));

/** Xác suất còn nhớ sau `days` ngày với độ bền `S`. Bằng đúng 0.9 khi days = S. */
export const retr = (S: number, days: number): number => Math.pow(1 + (FACTOR * Math.max(0, days)) / S, DECAY);

/** R của một từ tại thời điểm `now`. */
export const doSang = (m: Mem, now: number): number => retr(m.S, (now - m.t) / DAY_MS);

export const initS = (g: Grade): number => W[g - 1];
export const initD = (g: Grade): number => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);

export function nextD(D: number, g: Grade): number {
  const delta = -W[6] * (g - 3);
  const damped = D + (delta * (10 - D)) / 9;
  return clampD(W[7] * initD(4) + (1 - W[7]) * damped);
}

function sRecall(D: number, S: number, R: number, g: Grade): number {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
}

function sForget(D: number, S: number, R: number): number {
  const f = W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R));
  return Math.min(S, f);
}

/** Ôn lại trong cùng ngày: R gần như 100% nên không phải bằng chứng nhớ lâu, chỉ chỉnh nhẹ. */
const sShort = (S: number, g: Grade): number => S * Math.exp(W[17] * (g - 3 + W[18]));

/**
 * Chấm một lượt. `cungNgay` = lần ôn trước rơi vào cùng ngày lịch — khi đó dùng công thức
 * ngắn hạn của FSRS-5 thay vì công thức nhớ/quên.
 */
export function review(m: Mem | undefined, g: Grade, now: number, cungNgay = false): Mem {
  if (!m) return { S: initS(g), D: initD(g), t: now };
  const D = nextD(m.D, g);
  if (cungNgay) return { S: Math.max(0.1, sShort(m.S, g)), D, t: now };
  const R = doSang(m, now);
  const S = g === 1 ? sForget(m.D, m.S, R) : sRecall(m.D, m.S, R, g);
  return { S: Math.max(0.1, S), D, t: now };
}

/** Số ngày tới lần ôn kế, sao cho lúc đó R ≈ GIU. Ít nhất 1 ngày, nhiều nhất MAX_NGAY. */
export const khoangNgay = (S: number): number =>
  Math.min(MAX_NGAY, Math.max(1, Math.round((S / FACTOR) * (Math.pow(GIU, 1 / DECAY) - 1))));
