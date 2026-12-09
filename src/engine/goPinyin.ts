/**
 * Chấm pinyin GÕ TAY cho Đèn Lồng bậc 1 (nhìn chữ → gõ pinyin có thanh).
 *
 * Nhận cả hai kiểu gõ: số (`xue2xi2`, `peng2you`, `peng2you5`) và dấu (`xuéxí`).
 * Không cắt âm tiết: so phần chữ đã bỏ dấu, rồi so dãy thanh theo thứ tự, mỗi thanh
 * phải rơi đúng vào khúc chữ mà người gõ đặt nó (khúc = phần chữ trước con số).
 * Nhờ vậy `zhe4ge` khớp `zhège`, còn `zhe5ge4` thì không — dù cùng một dãy thanh [4].
 */

const MARKS: Record<string, string> = {
  a: 'āáǎà',
  e: 'ēéěè',
  i: 'īíǐì',
  o: 'ōóǒò',
  u: 'ūúǔù',
  ü: 'ǖǘǚǜ',
};

/** Dấu thanh → [chữ gốc, thanh]. Có cả n/m mang dấu cho 嗯 ǹg, 呣 ḿ. */
const LOOKUP: Record<string, [string, number]> = {
  ń: ['n', 2],
  ň: ['n', 3],
  ǹ: ['n', 4],
  ḿ: ['m', 2],
};
for (const [base, marked] of Object.entries(MARKS)) {
  [...marked].forEach((ch, i) => {
    LOOKUP[ch] = [base, i + 1];
  });
}

const BO_QUA = /[\s'’‘\-·.,，。]/;

export interface ThanhGo {
  /** 1–4. */
  tone: number;
  /** Khúc chữ (đã bỏ dấu) mà thanh này được phép rơi vào: [lo, hi). */
  lo: number;
  hi: number;
}

export interface Doc {
  /** Phần chữ, chữ thường, đã bỏ dấu; ü sau j/q/x/y viết thành u như trong sách. */
  chu: string;
  thanh: ThanhGo[];
  /** Có ký tự không thể là pinyin (chữ Hán, chữ Việt như ư/ơ/đ/ạ…) — bàn phím đang sai. */
  la: boolean;
}

/** Đọc một chuỗi pinyin, gõ số hay gõ dấu đều được. */
export function docPinyin(raw: string): Doc {
  const s = raw.normalize('NFC').toLowerCase().replace(/u:/g, 'ü');
  let chu = '';
  const thanh: ThanhGo[] = [];
  let khuc = 0;
  let la = false;
  for (const ch of s) {
    if (BO_QUA.test(ch)) continue;
    if (ch >= 'a' && ch <= 'z') {
      chu += ch === 'v' ? 'ü' : ch;
    } else if (ch === 'ü') {
      chu += ch;
    } else if (LOOKUP[ch]) {
      const [base, tone] = LOOKUP[ch];
      thanh.push({ tone, lo: chu.length, hi: chu.length + 1 });
      chu += base;
    } else if (ch >= '1' && ch <= '4') {
      if (chu.length > khuc) thanh.push({ tone: Number(ch), lo: khuc, hi: chu.length });
      khuc = chu.length;
    } else if (ch === '5' || ch === '0') {
      khuc = chu.length;
    } else {
      la = true;
    }
  }
  // Sách viết ju/qu/xu/yu (không chấm); người gõ hay gõ jv/xü — cùng một âm.
  chu = chu.replace(/([jqxy])ü/g, '$1u');
  return { chu, thanh, la };
}

export type KetQua =
  | { k: 'dung' }
  | { k: 'banPhim' }
  | { k: 'rong' }
  | { k: 'saiAm' }
  | { k: 'thieuThanh' }
  | { k: 'saiThanh'; go: number[]; dung: number[] };

/** Thanh đặt đúng chỗ, đúng thứ tự, không thừa không thiếu. */
function khopThanh(u: ThanhGo[], e: ThanhGo[]): boolean {
  if (u.length !== e.length) return false;
  return u.every((t, i) => t.tone === e[i].tone && e[i].lo >= t.lo && e[i].lo < t.hi);
}

/**
 * Chấm `raw` với pinyin của thẻ. Pinyin trong bảng từ có thể có nhiều cách đọc
 * (`shú/shóu`) — khớp một cách là đúng.
 */
export function chamPinyin(raw: string, dapAn: string): KetQua {
  const u = docPinyin(raw);
  if (u.la) return { k: 'banPhim' };
  if (!u.chu) return { k: 'rong' };
  const cach = dapAn.split('/').map(docPinyin);
  if (cach.some((e) => e.chu === u.chu && khopThanh(u.thanh, e.thanh))) return { k: 'dung' };
  const cungAm = cach.find((e) => e.chu === u.chu);
  if (!cungAm) return { k: 'saiAm' };
  if (!u.thanh.length && cungAm.thanh.length) return { k: 'thieuThanh' };
  return { k: 'saiThanh', go: u.thanh.map((t) => t.tone), dung: cungAm.thanh.map((t) => t.tone) };
}

/** Đặt dấu cho một khúc theo luật sách: a/e trước, rồi o trong "ou", rồi nguyên âm cuối. */
function datDau(khuc: string, tone: number): string {
  const at = (i: number) => {
    const base = khuc[i];
    const marked = MARKS[base]?.[tone - 1];
    return marked ? khuc.slice(0, i) + marked + khuc.slice(i + 1) : khuc;
  };
  const a = khuc.search(/[ae]/);
  if (a >= 0) return at(a);
  const ou = khuc.indexOf('ou');
  if (ou >= 0) return at(ou);
  for (let i = khuc.length - 1; i >= 0; i--) if ('iouü'.includes(khuc[i])) return at(i);
  const n = khuc.search(/[nm]/);
  if (n >= 0) {
    const m = khuc[n] === 'n' ? ['', 'ń', 'ň', 'ǹ'][tone - 1] : tone === 2 ? 'ḿ' : '';
    if (m) return khuc.slice(0, n) + m + khuc.slice(n + 1);
  }
  return khuc;
}

/** Xem trước lúc đang gõ: `xue2xi2` → `xuéxí`. Chỉ để hiển thị, không dùng để chấm. */
export function xemTruoc(raw: string): string {
  let out = '';
  let khuc = '';
  for (const ch of raw.toLowerCase()) {
    if (ch >= '1' && ch <= '4') {
      out += datDau(khuc, Number(ch));
      khuc = '';
    } else if (ch === '5' || ch === '0') {
      out += khuc;
      khuc = '';
    } else if (ch === ' ') {
      out += khuc + ' ';
      khuc = '';
    } else {
      khuc += ch === 'v' ? 'ü' : ch;
    }
  }
  return out + khuc;
}
