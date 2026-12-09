/**
 * Đèn Lồng Ký Ức — ôn thẻ HSK 3.0 bằng cách TỰ GÕ ra từ, không lật thẻ.
 *
 * Bốn nguyên tắc lấy từ nghiên cứu, mỗi cái là một phần của buổi:
 * 1. **Nhớ chủ động (retrieval practice)** — không có lựa chọn để nhận ra, phải tự gõ:
 *    bậc 1 nhìn chữ → gõ pinyin có thanh; bậc 2 đọc nghĩa → gõ chữ Hán bằng bộ gõ.
 *    Từ lên bậc 2 khi trí nhớ đã bền ≥ 7 ngày (khó dần theo độ vững — "desirable difficulty").
 * 2. **Giãn cách theo FSRS** — đèn sáng = xác suất còn nhớ; tới hạn là lúc tụt về 90%.
 * 3. **Học lại liên tiếp (successive relearning)** — sai thì gõ lại đáp án đúng, rồi
 *    từ đó quay lại sau vài thẻ, tới khi tự nhớ đúng được một lần mới rời buổi.
 * 4. **Cược độ chắc chắn (hypercorrection)** — chắc chắn mà sai là lỗi được sửa nhớ
 *    lâu nhất, nên nó quay lại sớm hơn và được nêu tên ở cuối buổi.
 * Thêm: từ mới được ĐOÁN nghĩa trước khi xem (pretesting), gợi ý bằng chữ đã biết.
 * Từ có hình (`data/hinh.ts`) thì bậc 1 hỏi bằng hình: nhìn hình → gõ chữ Hán hoặc pinyin
 * (hình + chữ + tiếng cùng lúc — "dual coding").
 *
 * Mọi hàm ở đây thuần — màn hình `DenLong.tsx` chỉ giữ state và vẽ.
 */
import { HINH } from '../data/hinh';
import { DAY_MS, doSang, type Grade, type Mem } from './fsrs';
import { chamPinyin, type KetQua } from './goPinyin';
import { LICH, TU, nhoCua, theTheoId, type LichData, type LichState, type TheTu } from './lichOn';

export type Bac = 1 | 2;

/** Độ bền (ngày) từ đó trở lên thì thẻ được hỏi ở bậc 2. */
export const BAC2_TU = 7;
/** Sai thì quay lại sau ngần này thẻ; chắc chắn mà sai thì sớm hơn. */
export const CACH_LAI = 3;
export const CACH_LAI_RUNG = 2;
/** Học lại trong buổi tối đa ngần này lần — quá nữa thì để mai, đừng ép. */
export const MAX_LAI = 3;

export type Luot =
  /** Từ mới: đoán nghĩa trước khi được xem. */
  | { k: 'doan'; id: string }
  /**
   * Tự gõ. `lai` = lần gặp lại trong buổi (0 là lần chấm FSRS). `hinh` = bậc 1 hỏi bằng
   * hình thay vì chữ — gõ chữ Hán hay pinyin đều được.
   */
  | { k: 'go'; id: string; bac: Bac; moi?: true; lai: number; rung?: true; hinh?: true };

/** 1 = đoán, 2 = khá chắc, 3 = chắc chắn. */
export type Cuoc = 1 | 2 | 3;

export const bacCua = (m: Mem): Bac => (m.S >= BAC2_TU ? 2 : 1);

/** Từ này đã có hình vẽ chưa. */
export const coHinh = (id: string): boolean => {
  const t = theTheoId(id);
  return !!t && !!HINH[t.h];
};
const voiHinh = (id: string) => (coHinh(id) ? { hinh: true as const } : {});

/**
 * Xếp một buổi từ danh sách thẻ (đúng hàng của `hangThe`, để buổi gõ và buổi lật
 * tính chung trần mỗi ngày).
 *
 * Thứ tự: đoán nghĩa từ mới → khối bậc 1 (gõ pinyin) → khối bậc 2 (gõ chữ Hán). Hai
 * khối tách hẳn vì mỗi khối cần một bàn phím, đổi qua đổi lại từng thẻ là cực hình.
 * Trong khối, đèn tối nhất đi trước. Từ mới được hỏi lại xen giữa các thẻ ôn — cách
 * vài thẻ, không ngay sau lúc vừa xem.
 */
export function xepBuoi(st: LichState, ids: string[], now: number, data: LichData = LICH): Luot[] {
  const moi = ids.filter((id) => !st.the[id] && theTheoId(id));
  const cu = ids
    .filter((id) => st.the[id])
    .map((id) => ({ id, m: nhoCua(st.the[id], data) }))
    .sort((a, b) => doSang(a.m, now) - doSang(b.m, now));
  const bac1 = cu.filter((x) => bacCua(x.m) === 1).map((x): Luot => ({ k: 'go', id: x.id, bac: 1, lai: 0, ...voiHinh(x.id) }));
  const bac2 = cu.filter((x) => bacCua(x.m) === 2).map((x): Luot => ({ k: 'go', id: x.id, bac: 2, lai: 0 }));

  const hoiMoi: Luot[] = moi.map((id) => ({ k: 'go', id, bac: 1, moi: true, lai: 0, ...voiHinh(id) }));
  const khoi1: Luot[] = [];
  bac1.forEach((l, i) => {
    khoi1.push(l);
    if (i % 2 === 1 && hoiMoi.length) khoi1.push(hoiMoi.shift()!);
  });
  khoi1.push(...hoiMoi);

  return [...moi.map((id): Luot => ({ k: 'doan', id })), ...khoi1, ...bac2];
}

/**
 * Luyện thêm khi hôm nay đã hết thẻ tới hạn: những đèn mờ nhất trong số từ đã học, kể
 * cả chưa tới hạn. Ôn sớm FSRS chỉ cộng ít độ bền (R còn cao) — có ích, không hại lịch.
 */
export function hangLuyen(st: LichState, now: number, n = 15, data: LichData = LICH): string[] {
  return Object.keys(st.the)
    .filter((id) => theTheoId(id))
    .map((id) => ({ id, R: doSang(nhoCua(st.the[id], data), now) }))
    .sort((a, b) => a.R - b.R)
    .slice(0, n)
    .map((x) => x.id);
}

/**
 * Chèn lượt học lại vào hàng, cách `cach` thẻ — nhưng không vượt sang khối của bàn
 * phím khác. Trả về hàng mới.
 */
export function chenLai(hang: Luot[], qi: number, l: Extract<Luot, { k: 'go' }>, cach: number): Luot[] {
  let pos = qi + 1;
  let buoc = 0;
  while (pos < hang.length && buoc < cach) {
    const x = hang[pos];
    if (x.k !== 'go' || x.bac !== l.bac) break;
    pos++;
    buoc++;
  }
  return [...hang.slice(0, pos), l, ...hang.slice(pos)];
}

/** Thẻ ôn: sai = Quên; đúng thì cược càng chắc, FSRS giãn càng xa. */
export function diemFsrs(dung: boolean, cuoc: Cuoc, moi: boolean): Grade {
  if (!dung) return 1;
  // Từ vừa gặp vài phút trước mà gõ đúng vẫn chưa phải bằng chứng nhớ lâu.
  if (moi) return cuoc === 3 ? 3 : 2;
  return cuoc === 1 ? 2 : cuoc === 2 ? 3 : 4;
}

/** Xu thắng/thua của một lượt cược. */
export const xuCuoc = (dung: boolean, cuoc: Cuoc): number => (dung ? cuoc : -cuoc);

// -- gợi ý cho từ mới -------------------------------------------------------------

export interface GoiYChu {
  chu: string;
  tu: TheTu;
}

/**
 * Với mỗi chữ của từ mới, tìm một từ bạn ĐÃ biết có chứa chữ đó — để đoán nghĩa từ
 * mảnh đã quen thay vì đoán mò. "Đã biết" = thẻ đã gặp, cộng từ HSK 1–2 khi
 * `hsk2CuDaThuoc` bật.
 */
export function goiYChu(st: LichState, the: TheTu, data: LichData = LICH): GoiYChu[] {
  const biet = TU.filter(
    (t) => t.h !== the.h && (st.the[t.id] || (data.hsk2CuDaThuoc && (t.lv === 1 || t.lv === 2))),
  );
  const out: GoiYChu[] = [];
  for (const chu of new Set(the.h)) {
    if (!/\p{Script=Han}/u.test(chu)) continue;
    const hit = biet.filter((t) => t.h.includes(chu)).sort((a, b) => a.h.length - b.h.length)[0];
    if (hit) out.push({ chu, tu: hit });
    if (out.length >= 3) break;
  }
  return out;
}

// -- bốn lựa chọn khi đoán nghĩa ---------------------------------------------------

/** FNV-1a — để bốn lựa chọn của một từ không đổi mỗi lần vẽ lại. */
function bam(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function tron<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Bốn nghĩa: một đúng, ba nhiễu cùng cấp (đủ gần để phải nghĩ). Trả kèm vị trí đúng. */
export function luaChonNghia(the: TheTu): { opts: string[]; ans: number } {
  const seed = bam(the.id);
  const pool = TU.filter((t) => t.id !== the.id && t.vi !== the.vi && t.h !== the.h);
  const cungCap = pool.filter((t) => t.lv === the.lv);
  const nhieu = tron(cungCap.length >= 3 ? cungCap : pool, seed)
    .slice(0, 3)
    .map((t) => t.vi);
  const opts = tron([the.vi, ...nhieu], seed ^ 0x9e3779b9);
  return { opts, ans: opts.indexOf(the.vi) };
}

// -- bậc 2: gõ chữ Hán -------------------------------------------------------------

export type KetQuaHan = { k: 'dung' } | { k: 'banPhim' } | { k: 'gan'; tu: TheTu } | { k: 'sai' };

const chiHan = (s: string) => [...s].filter((c) => /\p{Script=Han}/u.test(c)).join('');

/**
 * Chấm chữ Hán gõ cho bậc 2. Gõ ra một từ KHÁC có trong bảng (thường là từ gần nghĩa)
 * thì trả `gan` — màn hình cho gõ lại một lần, không tính sai: câu hỏi chỉ đưa nghĩa
 * tiếng Việt nên hai từ đồng nghĩa đều là câu trả lời có lý.
 */
export function chamHan(raw: string, the: TheTu): KetQuaHan {
  const go = chiHan(raw);
  if (!go) return { k: 'banPhim' };
  if (go === chiHan(the.h)) return { k: 'dung' };
  const tu = TU.find((t) => t.h === go);
  return tu ? { k: 'gan', tu } : { k: 'sai' };
}

// -- bậc 1 có hình: gõ chữ Hán hoặc pinyin -------------------------------------------

/**
 * Chấm câu trả lời cho thẻ hỏi bằng hình. Có chữ Hán thì chấm chữ Hán, không thì chấm
 * pinyin. Hai từ vẽ chung một hình (这里 / 这儿) đều tính đúng. Gõ ra pinyin của một từ
 * khác trong bảng thì trả `gan` để màn hình cho gõ lại một lần, như với chữ Hán.
 */
export function chamHinh(raw: string, the: TheTu): KetQua | KetQuaHan {
  const spec = HINH[the.h];
  const cungHinh = TU.filter((t) => t.h !== the.h && spec && HINH[t.h] === spec);
  if (chiHan(raw)) {
    const r = chamHan(raw, the);
    return r.k === 'gan' && cungHinh.some((t) => t.h === r.tu.h) ? { k: 'dung' } : r;
  }
  const r = chamPinyin(raw, the.p);
  if (r.k === 'dung' || r.k === 'rong' || r.k === 'banPhim') return r;
  if (cungHinh.some((t) => chamPinyin(raw, t.p).k === 'dung')) return { k: 'dung' };
  const khac = TU.find((t) => t.h !== the.h && chamPinyin(raw, t.p).k === 'dung');
  return khac ? { k: 'gan', tu: khac } : r;
}

// -- bầu trời ----------------------------------------------------------------------

export interface Den {
  the: TheTu;
  /** Độ sáng 0–1 lúc này; null = chưa thắp (chưa học). */
  R: number | null;
  /** Tới hạn hôm nay hoặc đã quá hạn. */
  toiHan: boolean;
}

/** Toàn bộ 842 đèn theo thứ tự học, đèn chưa học để null. */
export function bauTroi(st: LichState, now: number, ngay: string, data: LichData = LICH): Den[] {
  return TU.map((the) => {
    const t = st.the[the.id];
    if (!t) return { the, R: null, toiHan: false };
    return { the, R: doSang(nhoCua(t, data), now), toiHan: !!t.due && t.due <= ngay };
  });
}

/** Số ngày từ `tu` tới `den` (YYYY-MM-DD). */
export const cachNgay = (tu: string, den: string): number => Math.round((Date.parse(den) - Date.parse(tu)) / DAY_MS);
