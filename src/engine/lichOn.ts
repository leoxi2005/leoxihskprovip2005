/**
 * Lịch ôn mỗi ngày — thẻ "Hôm nay học gì".
 *
 * Mọi thứ thay đổi được (bài PREP, giai đoạn, món vui, mốc thưởng) nằm trong
 * `src/data/lich-on.json`; file này chỉ là phép tính trên dữ liệu đó cộng với tiến
 * độ lưu ở `localStorage` (`KEYS.lich`).
 *
 * Ba nguyên tắc người dùng đã chốt, đừng gỡ:
 * - **Không có ngày thi, không đếm ngược.** Ngày tháng trong lộ trình chỉ là nhịp gợi ý.
 * - **Bài là một hàng đợi, không phải lịch cứng.** Hôm nay chưa xong thì mai hiện tiếp;
 *   học nhanh thì bài sau tự kéo lên. Không có chữ "chậm tiến độ" ở đâu cả.
 * - **Mỗi ngày tối đa khoảng 30 phút.** Bài PREP lấy vừa ngân sách phút của ngày,
 *   thẻ ôn có trần, phần thừa để sang hôm sau.
 */
import CAP_JSON from '../data/hsk30-cap.json';
import LICH_JSON from '../data/lich-on.json';
import TU_JSON from '../data/tu-hsk30.json';
import { DAY_MS, initD, khoangNgay, review, type Grade, type Mem } from './fsrs';
import { KEYS, load, save, type SrsMap } from './storage';

// -- dữ liệu ------------------------------------------------------------------

export interface CheDo {
  ten: string;
  /** Tổng thời gian gợi ý, chỉ để hiển thị. */
  phut: string;
  /** Ngân sách phút cho bài PREP. */
  phutPrep?: number;
  /** Tuần học nhẹ: chỉ làm 1 mục của bài, không cần xong cả bài. */
  chiMotMuc?: boolean;
  /** Tết: không có bài PREP. */
  anPrep?: boolean;
  /** Món vui không bắt buộc. */
  vuiTuyChon?: boolean;
  tuMoi: number;
  onToiDa: number;
  tu?: string;
  den?: string;
}

export interface GiaiDoan {
  id: string;
  ten: string;
  tu: string;
  den: string;
  noiDung: string;
}

export interface Khoa {
  id: string;
  ten: string;
  giaiDoan: string;
  tong: number;
  daXongTruoc: number;
  donVi: string;
  gioiHanTuan?: number;
  /** Không phải khoá PREP — tự học theo gợi ý. */
  tuHoc?: boolean;
}

export interface Bai {
  id: string;
  khoa: string;
  ten: string;
  chiTiet?: string;
  phut: number;
}

export interface GoiY {
  ten: string;
  tim: string;
  o: 'youtube' | 'bilibili';
}

export interface MonVui {
  ten: string;
  phut: number;
  cachLam: string;
  goiY?: GoiY[];
  loai?: 'tu-moi' | 'thu-thach';
  soTu?: number;
}

export interface ThuThach {
  de: string;
  khung: string;
  goiY: string;
}

export interface LichData {
  ngayDaHoc: string[];
  diem: { moiNgay: number; thuThachChuNhat: number };
  mocThuong: number[];
  mucTieuTu: { hsk3: number; hsk4: number };
  hsk2CuDaThuoc: boolean;
  khoangOn: number[];
  cheDo: { thuong: CheDo; nhe: CheDo; tet: CheDo };
  loTrinh: GiaiDoan[];
  khoa: Khoa[];
  bai: Bai[];
  monVui: Record<string, MonVui>;
  monVuiTet: MonVui;
  thuThach: ThuThach[];
}

export interface TheTu {
  id: string;
  h: string;
  p: string;
  vi: string;
  /** Cấp HSK 3.0; 0 = từ ngành nghệ thuật. */
  lv: number;
  ex: string;
  exP: string;
  exVi: string;
}

export const LICH = LICH_JSON as unknown as LichData;
export const TU: TheTu[] = TU_JSON as TheTu[];
const CAP = CAP_JSON as Record<string, string[]>;

/** Bảng từ HSK 3.0 theo cấp, dùng để đếm số từ đã thuộc. */
export const CAP_TU: Record<1 | 2 | 3 | 4, string[]> = { 1: CAP['1'], 2: CAP['2'], 3: CAP['3'], 4: CAP['4'] };

const THE_BY_ID = new Map(TU.map((t) => [t.id, t]));
export const theTheoId = (id: string): TheTu | undefined => THE_BY_ID.get(id);

// -- ngày tháng (giờ máy, dạng YYYY-MM-DD) --------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const homNay = (): string => iso(new Date());
const parse = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const congNgay = (s: string, n: number): string => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
/** 0 = Chủ nhật … 6 = thứ Bảy. */
export const thu = (s: string): number => parse(s).getDay();
/** Thứ Hai của tuần chứa ngày `s`. */
export const dauTuan = (s: string): string => congNgay(s, -((thu(s) + 6) % 7));
const trongKhoang = (s: string, tu?: string, den?: string) => !!tu && !!den && s >= tu && s <= den;
/** "07/12" */
export const dm = (s: string): string => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

export const TEN_THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// -- tiến độ lưu trên máy -----------------------------------------------------------

export interface TheNho {
  /** Bậc trong `khoangOn`; bằng độ dài mảng nghĩa là đã qua hết các lần nhắc. */
  s: number;
  /** Ngày ôn kế tiếp; rỗng khi đã xong hết. */
  due: string;
  /** Ngày gặp lần đầu. */
  gap: string;
  /** Bấm "Đã biết" ngay từ lần đầu. */
  biet?: 1;
  /** Số lần quên. */
  quen?: number;
  /**
   * Trí nhớ FSRS (độ bền · độ khó · lúc ôn gần nhất). Thẻ chấm trước khi có FSRS chưa có
   * trường này — `nhoCua` suy ra từ bậc + ngày hẹn cũ, lượt chấm kế tiếp sẽ ghi vào.
   */
  fs?: Mem;
}

export interface LichState {
  v: 1;
  /** Ngày đã bấm "Xong hôm nay" → điểm của ngày đó. */
  ngay: Record<string, number>;
  /** Ngày Chủ nhật đã làm thử thách → điểm thưởng. */
  cn: Record<string, number>;
  /** Bài PREP đã xong → ngày xong. */
  bai: Record<string, string>;
  /** Ngày → bài đã làm một phần hôm đó (mai làm tiếp). */
  dang: Record<string, string>;
  /** Ngày đã làm món vui. */
  vui: Record<string, 1>;
  /** Ngày tự đánh dấu xong phần ôn thẻ. */
  on: Record<string, 1>;
  /** Thẻ flashcard đã gặp. */
  the: Record<string, TheNho>;
  /** Số từ mới đã mở trong ngày. */
  moi: { d: string; n: number };
  /** Số lượt ôn trong ngày. */
  daOn: { d: string; n: number };
  /** Mốc điểm → phần thưởng tự đặt. */
  thuong: Record<string, string>;
}

export const FRESH_LICH: LichState = {
  v: 1,
  ngay: {},
  cn: {},
  bai: {},
  dang: {},
  vui: {},
  on: {},
  the: {},
  moi: { d: '', n: 0 },
  daOn: { d: '', n: 0 },
  thuong: {},
};

export function loadLich(): LichState {
  const raw = load<Partial<LichState>>(KEYS.lich, {});
  return { ...FRESH_LICH, ...raw, v: 1 };
}

export const saveLich = (st: LichState): void => save(KEYS.lich, st);

// -- chế độ của ngày -------------------------------------------------------------

export type KieuNgay = 'thuong' | 'nhe' | 'tet';

export function kieuNgay(ngay: string, data: LichData = LICH): KieuNgay {
  if (trongKhoang(ngay, data.cheDo.tet.tu, data.cheDo.tet.den)) return 'tet';
  if (trongKhoang(ngay, data.cheDo.nhe.tu, data.cheDo.nhe.den)) return 'nhe';
  return 'thuong';
}

export const cheDoNgay = (ngay: string, data: LichData = LICH): CheDo => data.cheDo[kieuNgay(ngay, data)];

// -- bài PREP hôm nay ---------------------------------------------------------------

const khoaTheoId = (data: LichData) => new Map(data.khoa.map((k) => [k.id, k]));

/** Bài đầu tiên chưa xong — nơi người học đang đứng trong lộ trình. */
export function baiDangHoc(st: LichState, data: LichData = LICH): Bai | undefined {
  return data.bai.find((b) => !st.bai[b.id]);
}

/** Giai đoạn để hiển thị: Tết/tuần nhẹ theo ngày, còn lại theo bài đang học. */
export function giaiDoanHienTai(st: LichState, ngay: string, data: LichData = LICH): GiaiDoan {
  const k = kieuNgay(ngay, data);
  const byId = new Map(data.loTrinh.map((g) => [g.id, g]));
  if (k === 'tet') return byId.get('tet') ?? data.loTrinh[0];
  if (k === 'nhe') return byId.get('khoi-dong') ?? data.loTrinh[0];
  const head = baiDangHoc(st, data);
  if (!head) return data.loTrinh[data.loTrinh.length - 1];
  const gd = khoaTheoId(data).get(head.khoa)?.giaiDoan;
  return byId.get(gd ?? '') ?? data.loTrinh[0];
}

export interface PrepHomNay {
  /** Bài nên làm hôm nay (chưa xong). */
  lam: Bai[];
  /** Bài đã xong trong hôm nay. */
  daXong: Bai[];
  /** Bài đã làm một phần hôm nay, mai làm tiếp. */
  dang?: Bai;
  /** Vì sao hôm nay không có bài: Tết · đủ số bài của tuần · đã học hết lộ trình. */
  nghi?: 'tet' | 'gioi-han' | 'het';
  cheDo: CheDo;
}

/**
 * Bài PREP của ngày `ngay`.
 *
 * Chỉ xét bài cùng giai đoạn với bài đang học — nếu không, ngày khoá HSK 4 chạm giới
 * hạn 3 bài/tuần sẽ kéo đề luyện HSK 4 lên trước khi học xong khoá.
 * `them` cho phép lấy thêm bài vượt ngân sách phút khi người học tự bấm "Làm thêm".
 */
export function prepHomNay(st: LichState, ngay: string, data: LichData = LICH, them = 0): PrepHomNay {
  const cheDo = cheDoNgay(ngay, data);
  const byId = new Map(data.bai.map((b) => [b.id, b]));
  const daXong = data.bai.filter((b) => st.bai[b.id] === ngay);
  const dang = st.dang[ngay] ? byId.get(st.dang[ngay]) : undefined;
  if (cheDo.anPrep) return { lam: [], daXong, dang, nghi: 'tet', cheDo };

  const head = baiDangHoc(st, data);
  if (!head) return { lam: [], daXong, dang, nghi: 'het', cheDo };
  // Đã chọn "mai làm tiếp" thì phần PREP hôm nay coi như đủ.
  if (dang && !st.bai[dang.id] && !them) return { lam: [], daXong, dang, cheDo };

  const khoa = khoaTheoId(data);
  const gd = khoa.get(head.khoa)?.giaiDoan;
  const tuan = dauTuan(ngay);
  const trongTuan = (k: string) =>
    data.bai.filter((b) => b.khoa === k && st.bai[b.id] && st.bai[b.id]! >= tuan && st.bai[b.id]! <= ngay).length;

  // Những bài làm được, theo thứ tự, đã trừ bài vượt giới hạn tuần.
  const duoc: Bai[] = [];
  const daLay = new Map<string, number>();
  for (const b of data.bai) {
    if (st.bai[b.id] || khoa.get(b.khoa)?.giaiDoan !== gd) continue;
    const gioiHan = khoa.get(b.khoa)?.gioiHanTuan;
    const n = daLay.get(b.khoa) ?? 0;
    if (gioiHan && trongTuan(b.khoa) + n >= gioiHan) continue;
    daLay.set(b.khoa, n + 1);
    duoc.push(b);
  }

  // Lấy vừa ngân sách phút. Bài đầu tiên của ngày luôn được lấy dù dài hơn ngân sách —
  // nếu không, một bài 20 phút sẽ không bao giờ lọt vào ngày 15 phút.
  const budget = cheDo.phutPrep ?? 15;
  const toiDa = cheDo.chiMotMuc ? 1 : Infinity;
  let used = daXong.reduce((n, b) => n + b.phut, 0);
  let n = 0;
  while (n < duoc.length) {
    const lam = daXong.length + n;
    if (lam >= toiDa || (lam > 0 && used + duoc[n].phut > budget)) break;
    used += duoc[n].phut;
    n++;
  }
  const lam = duoc.slice(0, n + them);

  if (!lam.length && !daXong.length && !dang) return { lam, daXong, nghi: 'gioi-han', cheDo };
  return { lam, daXong, dang, cheDo };
}

// -- món vui -----------------------------------------------------------------------

/** Số tuần kể từ một mốc cố định — để gợi ý xoay vòng mỗi tuần một bài khác. */
const soTuan = (ngay: string) => Math.floor((parse(dauTuan(ngay)).getTime() - parse('2026-11-30').getTime()) / (7 * 864e5));
const soNgay = (ngay: string) => Math.round((parse(ngay).getTime() - parse('2026-12-01').getTime()) / 864e5);

const xoay = <T,>(arr: T[], i: number): T => arr[((i % arr.length) + arr.length) % arr.length];

export interface VuiHomNay {
  mon: MonVui;
  /** Gợi ý chính của hôm nay (đổi theo tuần). */
  chon?: GoiY;
  thuThach?: ThuThach;
  tuyChon: boolean;
}

export function vuiHomNay(ngay: string, data: LichData = LICH): VuiHomNay {
  const k = kieuNgay(ngay, data);
  if (k === 'tet') {
    const mon = data.monVuiTet;
    return { mon, chon: mon.goiY ? xoay(mon.goiY, soNgay(ngay)) : undefined, tuyChon: false };
  }
  const mon = data.monVui[String(thu(ngay))];
  return {
    mon,
    chon: mon.goiY?.length ? xoay(mon.goiY, soTuan(ngay)) : undefined,
    thuThach: mon.loai === 'thu-thach' ? xoay(data.thuThach, soTuan(ngay)) : undefined,
    tuyChon: !!data.cheDo[k].vuiTuyChon,
  };
}

export const linkTim = (g: GoiY): string =>
  g.o === 'bilibili'
    ? `https://search.bilibili.com/all?keyword=${encodeURIComponent(g.tim)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(g.tim)}`;

// -- flashcard: mỗi thẻ hẹn ôn theo trí nhớ FSRS của chính nó ------------------------

/** Số từ mới được mở trong ngày (cộng 10 từ của thứ Tư khi `tuMoiThem`). */
export function tuMoiNgay(ngay: string, tuMoiThem: boolean, data: LichData = LICH): number {
  const base = cheDoNgay(ngay, data).tuMoi;
  if (!tuMoiThem || kieuNgay(ngay, data) === 'tet') return base;
  return base + (data.monVui[String(thu(ngay))]?.soTu ?? 0);
}

export const moiDaMo = (st: LichState, ngay: string) => (st.moi.d === ngay ? st.moi.n : 0);
export const daOnHomNay = (st: LichState, ngay: string) => (st.daOn.d === ngay ? st.daOn.n : 0);

/** Thẻ tới hạn ôn, hạn cũ nhất trước. */
export function theDenHan(st: LichState, ngay: string): string[] {
  return Object.entries(st.the)
    .filter(([, t]) => t.due && t.due <= ngay)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0))
    .map(([id]) => id);
}

/** Từ chưa gặp, theo đúng thứ tự trong `tu-hsk30.json`. */
export const theChuaGap = (st: LichState): TheTu[] => TU.filter((t) => !st.the[t.id]);

export interface OnHomNay {
  /** Thẻ tới hạn còn ôn được hôm nay (đã trừ trần). */
  denHan: number;
  /** Tới hạn nhưng vượt trần — để mai. */
  deMai: number;
  /** Từ mới còn mở được hôm nay. */
  moiCon: number;
  xong: boolean;
}

export function onHomNay(st: LichState, ngay: string, data: LichData = LICH): OnHomNay {
  const cd = cheDoNgay(ngay, data);
  const tatCa = theDenHan(st, ngay).length;
  const conTran = Math.max(0, cd.onToiDa - daOnHomNay(st, ngay));
  const denHan = Math.min(tatCa, conTran);
  const moiCon = Math.min(theChuaGap(st).length, Math.max(0, cd.tuMoi - moiDaMo(st, ngay)));
  return { denHan, deMai: tatCa - denHan, moiCon, xong: !!st.on[ngay] || (denHan === 0 && moiCon === 0) };
}

/** Hàng thẻ cho một buổi lật thẻ. */
export function hangThe(st: LichState, ngay: string, kieu: 'on' | 'moi' | 'them', data: LichData = LICH): string[] {
  const cd = cheDoNgay(ngay, data);
  const due = theDenHan(st, ngay);
  if (kieu === 'them') return due;
  const moi = theChuaGap(st).map((t) => t.id);
  if (kieu === 'moi') {
    const n = Math.max(0, tuMoiNgay(ngay, true, data) - moiDaMo(st, ngay));
    return moi.slice(0, n);
  }
  const conTran = Math.max(0, cd.onToiDa - daOnHomNay(st, ngay));
  const n = Math.max(0, cd.tuMoi - moiDaMo(st, ngay));
  return [...due.slice(0, conTran), ...moi.slice(0, n)];
}

export type ChamThe = 'nho' | 'quen' | 'hoc' | 'biet';

/** Giữa trưa của ngày `ngay` — mốc giờ mặc định khi chỉ biết ngày (test, dữ liệu cũ). */
const trua = (ngay: string): number => parse(ngay).getTime() + DAY_MS / 2;

/**
 * Trí nhớ của một thẻ. Thẻ cũ (chấm theo 1 · 3 · 7 · 14 · 30 trước khi có FSRS) được suy
 * ra: độ bền = khoảng đang chờ ở bậc của nó, lần ôn gần nhất = ngày hẹn trừ khoảng đó.
 * Hai mốc này đúng nghĩa của FSRS — lúc hẹn ôn là lúc khả năng nhớ còn 90%.
 */
export function nhoCua(t: TheNho, data: LichData = LICH): Mem {
  if (t.fs) return t.fs;
  const K = data.khoangOn;
  const tong = K.reduce((a, b) => a + b, 0);
  const bac = Math.min(t.s, K.length - 1);
  const S = t.s < K.length ? K[t.s] : K[K.length - 1] * 2;
  const lanCuoi = t.due ? congNgay(t.due, -K[bac]) : congNgay(t.gap, tong);
  const D = t.biet ? initD(4) : t.quen ? Math.min(10, initD(3) + t.quen) : initD(3);
  return { S, D, t: trua(lanCuoi) };
}

/**
 * Chấm một thẻ bằng thang FSRS (1 Quên · 2 Khó · 3 Được · 4 Dễ). Trả về state mới.
 *
 * `s` vẫn giữ nghĩa cũ — số lần nhớ liên tiếp, quên thì về 0 — vì "đã thuộc"
 * (`daThuoc`) và bộ đếm 1.000 / 2.000 từ đọc nó. Ngày hẹn thì do FSRS quyết.
 */
export function chamFsrs(
  st: LichState,
  id: string,
  g: Grade,
  ngay: string,
  now: number = trua(ngay),
  data: LichData = LICH,
): LichState {
  const K = data.khoangOn;
  const cu = st.the[id];
  let moi: TheNho;
  let moiN = moiDaMo(st, ngay);
  let onN = daOnHomNay(st, ngay);
  if (!cu) {
    moiN++;
    const fs = review(undefined, g, now);
    const hen = congNgay(ngay, khoangNgay(fs.S));
    // Thẻ mới mà "Dễ" ngay lần đầu = đã biết từ trước.
    moi = g === 4 ? { s: K.length - 1, due: hen, gap: ngay, biet: 1, fs } : { s: 0, due: hen, gap: ngay, fs };
  } else {
    onN++;
    const truoc = nhoCua(cu, data);
    const cungNgay = iso(new Date(truoc.t)) === ngay;
    const fs = review(truoc, g, now, cungNgay);
    const hen = congNgay(ngay, khoangNgay(fs.S));
    if (g === 1) {
      // Quên thì mất luôn dấu "Đã biết": phải nhớ lại đủ lần mới tính là thuộc.
      const { biet: _biet, ...rest } = cu;
      moi = { ...rest, s: 0, due: hen, quen: (cu.quen ?? 0) + 1, fs };
    } else {
      // Nhớ lại trong cùng ngày vừa học/ôn chưa phải là nhớ qua đêm — không tính vào chuỗi
      // "thuộc", không thì luyện thêm ba lần một buổi là từ nào cũng thành đã thuộc.
      moi = { ...cu, s: cungNgay ? cu.s : Math.min(K.length, cu.s + 1), due: hen, fs };
    }
  }
  return {
    ...st,
    the: { ...st.the, [id]: moi },
    moi: { d: ngay, n: moiN },
    daOn: { d: ngay, n: onN },
  };
}

/** Lật thẻ → thang FSRS. "Học từ này" là lần gặp đầu nên tính như Quên. */
const DIEM_LAT: Record<ChamThe, Grade> = { quen: 1, hoc: 1, nho: 3, biet: 4 };

/** Chấm một thẻ ở màn lật thẻ. Từ mới bấm "Nhớ"/"Đã biết" đều là đã biết từ trước. */
export function chamThe(
  st: LichState,
  id: string,
  kq: ChamThe,
  ngay: string,
  data: LichData = LICH,
  now?: number,
): LichState {
  const g: Grade = !st.the[id] && kq === 'nho' ? 4 : DIEM_LAT[kq];
  return chamFsrs(st, id, g, ngay, now, data);
}

/** Thuộc = đã qua lần nhắc 7 ngày (đang chờ mốc 14 ngày trở đi), hoặc bấm "Đã biết". */
export const daThuoc = (t: TheNho | undefined, data: LichData = LICH): boolean =>
  !!t && (t.biet === 1 || t.s >= Math.min(3, data.khoangOn.length));

// -- điểm, streak --------------------------------------------------------------------

export function ngayDaXong(st: LichState, data: LichData = LICH): Set<string> {
  return new Set([...data.ngayDaHoc, ...Object.keys(st.ngay)]);
}

export function tongDiem(st: LichState, data: LichData = LICH): number {
  const seeded = data.ngayDaHoc.filter((d) => !(d in st.ngay)).length * data.diem.moiNgay;
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  return seeded + sum(st.ngay) + sum(st.cn);
}

export interface Streak {
  hienTai: number;
  daiNhat: number;
}

/** Hôm nay chưa tick thì streak vẫn còn sống tới hết ngày — chỉ đứt khi bỏ trọn một ngày. */
export function streak(st: LichState, ngay: string, data: LichData = LICH): Streak {
  const days = ngayDaXong(st, data);
  let d = days.has(ngay) ? ngay : congNgay(ngay, -1);
  let hienTai = 0;
  while (days.has(d)) {
    hienTai++;
    d = congNgay(d, -1);
  }
  let daiNhat = 0;
  let run = 0;
  let prev = '';
  for (const x of [...days].sort()) {
    run = prev && congNgay(prev, 1) === x ? run + 1 : 1;
    daiNhat = Math.max(daiNhat, run);
    prev = x;
  }
  return { hienTai, daiNhat: Math.max(daiNhat, hienTai) };
}

// -- tiến độ khoá, số từ đã thuộc -------------------------------------------------------

export interface TienDoKhoa {
  khoa: Khoa;
  xong: number;
  pct: number;
}

export function tienDoKhoa(st: LichState, data: LichData = LICH): TienDoKhoa[] {
  return data.khoa.map((k) => {
    const xong = Math.min(k.tong, k.daXongTruoc + data.bai.filter((b) => b.khoa === k.id && st.bai[b.id]).length);
    return { khoa: k, xong, pct: k.tong ? Math.round((xong / k.tong) * 100) : 0 };
  });
}

export interface TuDaThuoc {
  hsk3: number;
  hsk4: number;
}

/**
 * Đếm trên bảng từ HSK 3.0 (cấp 1–3 cho mốc 1.000, cấp 1–4 cho mốc 2.000).
 *
 * Một từ tính là thuộc khi: thẻ ở đây đã thuộc, HOẶC đã thuộc ở phần luyện cũ của app
 * (cả hai làn SRS từ hộp 3 trở lên — đúng định nghĩa "Đã thuộc" ở trang chủ), HOẶC
 * là từ HSK 1–2 cũ khi `hsk2CuDaThuoc` bật (bài kiểm tra cuối khoá HSK 2 được 97 điểm).
 */
export function tuDaThuoc(
  st: LichState,
  srs: SrsMap,
  levelOf: ReadonlyMap<string, number>,
  data: LichData = LICH,
): TuDaThuoc {
  const thuoc = new Set<string>();
  for (const [id, t] of Object.entries(st.the)) {
    const the = THE_BY_ID.get(id);
    if (the && daThuoc(t, data)) thuoc.add(the.h);
  }
  const ok = (h: string): boolean => {
    if (thuoc.has(h)) return true;
    if (data.hsk2CuDaThuoc && (levelOf.get(h) ?? 9) <= 2) return true;
    return (srs['w:' + h]?.box ?? 0) >= 3 && (srs['w:' + h + '#r']?.box ?? 0) >= 3;
  };
  const dem = (lv: (1 | 2 | 3 | 4)[]) => lv.reduce((n, l) => n + CAP_TU[l].filter(ok).length, 0);
  return { hsk3: dem([1, 2, 3]), hsk4: dem([1, 2, 3, 4]) };
}
