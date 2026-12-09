import { describe, expect, it } from 'vitest';
import {
  BAC2_TU,
  bauTroi,
  chamHan,
  chenLai,
  diemFsrs,
  goiYChu,
  hangLuyen,
  luaChonNghia,
  xepBuoi,
  type Luot,
} from './den';
import { DAY_MS } from './fsrs';
import { FRESH_LICH, LICH, TU, type LichState } from './lichOn';

const now = Date.parse('2026-12-14T12:00:00');
const fresh = (): LichState => structuredClone(FRESH_LICH);

/** Thẻ đã học với độ bền S, ôn lần cuối cách đây `truoc` ngày. */
function voi(st: LichState, id: string, S: number, truoc: number): LichState {
  return { ...st, the: { ...st.the, [id]: { s: 1, due: '2026-12-14', gap: '2026-12-01', fs: { S, D: 5, t: now - truoc * DAY_MS } } } };
}

describe('xếp buổi Đèn Lồng', () => {
  const [a, b, c, d, e, m1, m2] = TU.slice(0, 7).map((t) => t.id);
  let st = fresh();
  st = voi(st, a, 2, 2); // bậc 1, sáng 90%
  st = voi(st, b, 2, 8); // bậc 1, tối hơn
  st = voi(st, c, 3, 3); // bậc 1
  st = voi(st, d, BAC2_TU, BAC2_TU); // bậc 2
  st = voi(st, e, 20, 30); // bậc 2, tối hơn d
  const hang = xepBuoi(st, [a, b, c, d, e, m1, m2], now);

  it('đoán nghĩa từ mới → khối gõ pinyin → khối gõ chữ Hán', () => {
    const loai = hang.map((l) => (l.k === 'doan' ? 'doan' : 'bac' + l.bac));
    expect(loai.slice(0, 2)).toEqual(['doan', 'doan']);
    const cuoiBac1 = loai.lastIndexOf('bac1');
    const dauBac2 = loai.indexOf('bac2');
    expect(cuoiBac1).toBeLessThan(dauBac2);
    expect(hang).toHaveLength(5 + 2 * 2);
  });

  it('trong khối, đèn tối nhất đi trước', () => {
    const bac2 = hang.filter((l) => l.k === 'go' && l.bac === 2).map((l) => l.id);
    expect(bac2).toEqual([e, d]);
    const bac1Cu = hang.filter((l) => l.k === 'go' && l.bac === 1 && !l.moi).map((l) => l.id);
    expect(bac1Cu[0]).toBe(b);
  });

  it('từ mới được hỏi lại xen giữa thẻ ôn, không ngay sau lúc vừa xem', () => {
    const viTri = hang.findIndex((l) => l.k === 'go' && l.moi);
    expect(hang[viTri - 1].k).toBe('go');
  });

  it('học lại chèn cách vài thẻ nhưng không lọt sang khối bàn phím khác', () => {
    const h: Luot[] = [
      { k: 'go', id: a, bac: 1, lai: 0 },
      { k: 'go', id: b, bac: 1, lai: 0 },
      { k: 'go', id: d, bac: 2, lai: 0 },
    ];
    const moi = chenLai(h, 0, { k: 'go', id: a, bac: 1, lai: 1 }, 3);
    expect(moi.map((l) => l.id)).toEqual([a, b, a, d]);
    const cuoi = chenLai(h, 2, { k: 'go', id: d, bac: 2, lai: 1 }, 3);
    expect(cuoi.map((l) => l.id)).toEqual([a, b, d, d]);
  });
});

describe('luyện thêm khi hết thẻ tới hạn', () => {
  it('lấy đèn mờ nhất trước, kể cả chưa tới hạn, tối đa n đèn', () => {
    const [a, b, c] = TU.slice(0, 3).map((t) => t.id);
    let st = fresh();
    st = voi(st, a, 10, 1);
    st = voi(st, b, 2, 3);
    st = voi(st, c, 5, 2);
    expect(hangLuyen(st, now, 2)).toEqual([b, c]);
    expect(hangLuyen(fresh(), now)).toEqual([]);
  });
});

describe('cược và thang FSRS', () => {
  it('sai luôn là Quên; đúng thì cược càng chắc càng giãn xa', () => {
    expect(diemFsrs(false, 3, false)).toBe(1);
    expect([1, 2, 3].map((c) => diemFsrs(true, c as 1 | 2 | 3, false))).toEqual([2, 3, 4]);
  });

  it('từ vừa học vài phút trước không bao giờ được "Dễ"', () => {
    expect(diemFsrs(true, 3, true)).toBe(3);
    expect(diemFsrs(true, 1, true)).toBe(2);
  });
});

describe('đoán nghĩa từ mới', () => {
  it('bốn lựa chọn khác nhau, có đáp án, không đổi giữa các lần vẽ', () => {
    for (const t of TU.slice(0, 200)) {
      const { opts, ans } = luaChonNghia(t);
      expect(new Set(opts).size).toBe(4);
      expect(opts[ans]).toBe(t.vi);
      expect(luaChonNghia(t)).toEqual({ opts, ans });
    }
  });

  it('gợi ý bằng từ đã biết có chung chữ', () => {
    const moi = TU.find((t) => t.h === '投影仪')!;
    const daHoc = TU.find((t) => t.h === '投影映射')!;
    expect(goiYChu(fresh(), moi, { ...LICH, hsk2CuDaThuoc: false })).toEqual([]);
    const st = voi(fresh(), daHoc.id, 3, 1);
    const g = goiYChu(st, moi, { ...LICH, hsk2CuDaThuoc: false });
    expect(g.map((x) => x.chu)).toEqual(['投', '影']);
    expect(g[0].tu.h).toBe('投影映射');
  });
});

describe('gõ chữ Hán', () => {
  const t = TU.find((x) => x.lv === 3 && x.h.length === 2)!;
  const khac = TU.find((x) => x.h !== t.h && x.h.length === 2)!;
  it('đúng · từ khác trong bảng · chưa bật bộ gõ', () => {
    expect(chamHan(t.h, t).k).toBe('dung');
    expect(chamHan(' ' + t.h + '。', t).k).toBe('dung');
    expect(chamHan(khac.h, t)).toEqual({ k: 'gan', tu: khac });
    expect(chamHan('xuexi', t).k).toBe('banPhim');
    expect(chamHan('鬱', t).k).toBe('sai');
  });
});

describe('bầu trời', () => {
  it('đủ 842 đèn; đèn chưa học không có độ sáng', () => {
    const st = voi(fresh(), TU[0].id, 3, 1);
    const sky = bauTroi(st, now, '2026-12-14');
    expect(sky).toHaveLength(TU.length);
    expect(sky[0].R).toBeGreaterThan(0.9);
    expect(sky[0].toiHan).toBe(true);
    expect(sky[1].R).toBeNull();
  });
});
