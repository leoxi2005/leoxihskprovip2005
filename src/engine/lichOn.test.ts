import { describe, expect, it } from 'vitest';
import {
  CAP_TU,
  FRESH_LICH,
  LICH,
  TU,
  chamThe,
  congNgay,
  daThuoc,
  dauTuan,
  giaiDoanHienTai,
  hangThe,
  kieuNgay,
  nhoCua,
  onHomNay,
  prepHomNay,
  streak,
  thu,
  tienDoKhoa,
  tongDiem,
  tuDaThuoc,
  vuiHomNay,
  type LichState,
} from './lichOn';
import { doSang } from './fsrs';

const fresh = (): LichState => structuredClone(FRESH_LICH);
/** Đánh dấu xong mọi bài đứng trước bài `id`, vào một ngày đã xa. */
const xongToiTruoc = (st: LichState, id: string): LichState => {
  const bai = { ...st.bai };
  for (const b of LICH.bai) {
    if (b.id === id) break;
    bai[b.id] = '2026-01-01';
  }
  return { ...st, bai };
};

describe('dữ liệu lich-on.json', () => {
  it('bài có id duy nhất và thuộc một khoá có thật', () => {
    const ids = LICH.bai.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const khoa = new Set(LICH.khoa.map((k) => k.id));
    for (const b of LICH.bai) expect(khoa.has(b.khoa), b.id).toBe(true);
  });

  it('mỗi khoá trỏ tới một giai đoạn có thật, và hàng đợi đi đúng thứ tự giai đoạn', () => {
    const order = LICH.loTrinh.map((g) => g.id);
    const gd = new Map(LICH.khoa.map((k) => [k.id, k.giaiDoan]));
    for (const k of LICH.khoa) expect(order, k.id).toContain(k.giaiDoan);
    const idx = LICH.bai.map((b) => order.indexOf(gd.get(b.khoa)!));
    for (let i = 1; i < idx.length; i++) expect(idx[i], LICH.bai[i].id).toBeGreaterThanOrEqual(idx[i - 1]);
  });

  it('số bài trong hàng đợi + bài đã xong trước = tổng số bài của khoá', () => {
    for (const k of LICH.khoa) {
      const n = LICH.bai.filter((b) => b.khoa === k.id).length;
      expect(k.daXongTruoc + n, k.id).toBe(k.tong);
    }
  });

  it('HSK 3 bắt đầu từ bài 8 và có đủ tới bài kiểm tra cuối khoá', () => {
    const hsk3 = LICH.bai.filter((b) => b.khoa === 'hsk3');
    expect(hsk3[0].ten).toBe('HSK 3 · Bài 8');
    expect(hsk3[0].chiTiet).toContain('Chủ đề 4');
    expect(hsk3.at(-1)!.chiTiet).toContain('cuối khoá');
  });

  it('có món vui cho đủ 7 ngày trong tuần', () => {
    for (let d = 0; d < 7; d++) expect(LICH.monVui[String(d)], String(d)).toBeTruthy();
  });

  it('không có ngày thi, đếm ngược hay lời giục giã', () => {
    const raw = JSON.stringify(LICH).toLowerCase();
    for (const bad of ['ngày thi', 'đếm ngược', 'chậm tiến độ', 'đăng ký thi', 'hạn chót']) {
      // "không phải hạn chót" là câu trấn an, được phép; mọi chỗ khác thì không.
      expect(raw.replace(/không phải hạn chót/g, '').includes(bad), bad).toBe(false);
    }
  });

  it('thẻ flashcard đủ chữ Hán, pinyin, nghĩa Việt và câu ví dụ', () => {
    const ids = TU.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TU) {
      expect(t.h && t.p && t.vi && t.ex && t.exVi, t.id).toBeTruthy();
      expect(/[A-Za-z]/.test(t.h), t.id).toBe(false);
    }
    // 22 từ ngành nghệ thuật đi trước.
    expect(TU.slice(0, 22).every((t) => t.lv === 0)).toBe(true);
    expect(TU.some((t) => t.h === '投影映射')).toBe(true);
  });

  it('bảng HSK 3.0 cấp 1–4 đủ cỡ mốc 1.000 và 2.000 từ', () => {
    const n = (lv: (1 | 2 | 3 | 4)[]) => lv.reduce((s, l) => s + CAP_TU[l].length, 0);
    expect(n([1, 2, 3])).toBeGreaterThan(990);
    expect(n([1, 2, 3, 4])).toBeGreaterThan(1980);
  });
});

describe('ngày tháng', () => {
  it('7/12/2026 là thứ Hai, 13/12 là Chủ nhật', () => {
    expect(thu('2026-12-07')).toBe(1);
    expect(thu('2026-12-13')).toBe(0);
    expect(dauTuan('2026-12-13')).toBe('2026-12-07');
    expect(congNgay('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('tuần thi TOEIC học nhẹ, Tết nghỉ PREP, còn lại là ngày thường', () => {
    expect(kieuNgay('2026-12-07')).toBe('nhe');
    expect(kieuNgay('2026-12-13')).toBe('nhe');
    expect(kieuNgay('2026-12-14')).toBe('thuong');
    expect(kieuNgay('2027-01-27')).toBe('tet');
    expect(kieuNgay('2027-02-14')).toBe('tet');
    expect(kieuNgay('2027-02-15')).toBe('thuong');
  });
});

describe('bài PREP hôm nay', () => {
  it('hôm nay (tuần TOEIC): HSK 3 bài 8, chỉ 1 mục', () => {
    const p = prepHomNay(fresh(), '2026-12-07');
    expect(p.lam.map((b) => b.id)).toEqual(['hsk3-08']);
    expect(p.cheDo.chiMotMuc).toBe(true);
    expect(giaiDoanHienTai(fresh(), '2026-12-07').id).toBe('khoi-dong');
  });

  it('ngày thường lấy khoảng 1 bài (15 phút)', () => {
    const p = prepHomNay(fresh(), '2026-12-14');
    expect(p.lam.map((b) => b.id)).toEqual(['hsk3-08']);
    expect(giaiDoanHienTai(fresh(), '2026-12-14').id).toBe('hsk3');
  });

  it('bài chưa xong tự dời sang hôm sau; xong rồi thì bài kế tiếp lên', () => {
    expect(prepHomNay(fresh(), '2026-12-15').lam[0].id).toBe('hsk3-08');
    const st = { ...fresh(), bai: { 'hsk3-08': '2026-12-14' } };
    expect(prepHomNay(st, '2026-12-15').lam[0].id).toBe('hsk3-09');
  });

  it('xong bài của hôm nay thì không dồn thêm, trừ khi tự bấm "Làm thêm"', () => {
    const st = { ...fresh(), bai: { 'hsk3-08': '2026-12-14' } };
    const p = prepHomNay(st, '2026-12-14');
    expect(p.daXong.map((b) => b.id)).toEqual(['hsk3-08']);
    expect(p.lam).toEqual([]);
    expect(p.nghi).toBeUndefined();
    expect(prepHomNay(st, '2026-12-14', LICH, 1).lam.map((b) => b.id)).toEqual(['hsk3-09']);
  });

  it('"mai làm tiếp" giữ bài lại cho hôm sau', () => {
    const st = { ...fresh(), dang: { '2026-12-14': 'hsk3-08' } };
    const today = prepHomNay(st, '2026-12-14');
    expect(today.lam).toEqual([]);
    expect(today.dang?.id).toBe('hsk3-08');
    expect(prepHomNay(st, '2026-12-15').lam[0].id).toBe('hsk3-08');
  });

  it('Tết không có bài PREP, chỉ ôn thẻ + 1 video/bài hát', () => {
    const p = prepHomNay(fresh(), '2027-02-01');
    expect(p.nghi).toBe('tet');
    expect(p.lam).toEqual([]);
    expect(vuiHomNay('2027-02-01').mon.ten).toBe(LICH.monVuiTet.ten);
    expect(onHomNay(fresh(), '2027-02-01').moiCon).toBe(10);
  });

  it('khoá HSK 4 tối đa 3 bài mỗi tuần, không kéo đề luyện HSK 4 lên trước', () => {
    let st = xongToiTruoc(fresh(), 'hsk4-12');
    // Tuần 12/4/2027: thứ Hai, Ba, Tư mỗi ngày một bài.
    st = { ...st, bai: { ...st.bai, 'hsk4-12': '2027-04-12', 'hsk4-13': '2027-04-13', 'hsk4-14': '2027-04-14' } };
    const thu5 = prepHomNay(st, '2027-04-15');
    expect(thu5.nghi).toBe('gioi-han');
    expect(thu5.lam).toEqual([]);
    // Sang tuần mới thì bài kế tiếp quay lại.
    expect(prepHomNay(st, '2027-04-19').lam[0].id).toBe('hsk4-15');
  });

  it('đủ 2 đề luyện HSK 3 trong tuần thì hôm sau làm HSKK Sơ cấp', () => {
    let st = xongToiTruoc(fresh(), 'hsk3-ld-01');
    st = { ...st, bai: { ...st.bai, 'hsk3-ld-01': '2027-03-15', 'hskk-sc-01': '2027-03-16', 'hskk-sc-02': '2027-03-16', 'hsk3-ld-02': '2027-03-17' } };
    const p = prepHomNay(st, '2027-03-18');
    expect(p.lam.map((b) => b.khoa)).toEqual(['hskk-sc']);
  });

  it('học hết lộ trình thì báo xong, không báo lỗi', () => {
    const bai = Object.fromEntries(LICH.bai.map((b) => [b.id, '2026-01-01']));
    expect(prepHomNay({ ...fresh(), bai }, '2027-07-01').nghi).toBe('het');
  });
});

describe('flashcard — hẹn ôn theo FSRS', () => {
  const d0 = '2026-12-14';

  it('từ mới học hôm nay thì mai ôn, rồi mỗi lần nhớ khoảng cách giãn ra', () => {
    const id = TU[0].id;
    let st = chamThe(fresh(), id, 'hoc', d0);
    expect(st.the[id].due).toBe(congNgay(d0, 1));
    let d = st.the[id].due;
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      st = chamThe(st, id, 'nho', d);
      gaps.push(Math.round((Date.parse(st.the[id].due) - Date.parse(d)) / 864e5));
      d = st.the[id].due;
    }
    // Bộ trọng số mặc định FSRS-5, ôn đúng hạn và lần nào cũng "Nhớ".
    expect(gaps).toEqual([2, 6, 15, 36, 82]);
    expect(daThuoc(st.the[id])).toBe(true);
    // Thẻ không bao giờ "hết hạn" như lịch cũ — từ đã thuộc vẫn được hẹn rất xa.
    expect(st.the[id].due).not.toBe('');
  });

  it('thuộc sau ba lần nhớ liên tiếp, như trước', () => {
    const id = TU[0].id;
    let st = chamThe(fresh(), id, 'hoc', d0);
    for (let i = 0; i < 3; i++) {
      expect(daThuoc(st.the[id])).toBe(false);
      st = chamThe(st, id, 'nho', st.the[id].due);
    }
    expect(daThuoc(st.the[id])).toBe(true);
  });

  it('nhớ lại ngay trong ngày vừa học không tính vào chuỗi "thuộc"', () => {
    const id = TU[0].id;
    let st = chamThe(fresh(), id, 'hoc', d0);
    for (let i = 0; i < 3; i++) st = chamThe(st, id, 'nho', d0);
    expect(st.the[id].s).toBe(0);
    expect(daThuoc(st.the[id])).toBe(false);
    expect(st.the[id].due).toBe(congNgay(d0, 1));
  });

  it('thẻ chấm theo lịch cũ được suy ra trí nhớ: tới hạn đúng lúc còn ~90%', () => {
    const t = { s: 2, due: '2026-12-20', gap: '2026-12-09' };
    const m = nhoCua(t);
    expect(m.S).toBe(LICH.khoangOn[2]);
    expect(doSang(m, Date.parse('2026-12-20T12:00:00'))).toBeCloseTo(0.9, 2);
  });

  it('quên thì quay về mốc 1 ngày', () => {
    const id = TU[0].id;
    let st = chamThe(fresh(), id, 'hoc', d0);
    st = chamThe(st, id, 'nho', congNgay(d0, 1));
    st = chamThe(st, id, 'quen', congNgay(d0, 4));
    expect(st.the[id].s).toBe(0);
    expect(st.the[id].due).toBe(congNgay(d0, 5));
    expect(st.the[id].quen).toBe(1);
  });

  it('"Đã biết" hẹn kiểm tra lại sau ~16 ngày; quên lúc đó thì mất dấu thuộc', () => {
    const id = TU[0].id;
    let st = chamThe(fresh(), id, 'biet', d0);
    expect(st.the[id].due).toBe(congNgay(d0, 16));
    expect(daThuoc(st.the[id])).toBe(true);
    st = chamThe(st, id, 'quen', congNgay(d0, 16));
    expect(daThuoc(st.the[id])).toBe(false);
    // Quên một từ từng nhớ chắc: độ bền tụt còn ~3 ngày (không về 0 như từ chưa từng biết).
    expect(st.the[id].due).toBe(congNgay(d0, 19));
  });

  it('mỗi ngày thường 3 từ mới; thứ Tư mở thêm 10', () => {
    expect(onHomNay(fresh(), d0).moiCon).toBe(3);
    expect(hangThe(fresh(), '2026-12-16', 'moi')).toHaveLength(13);
    let st = fresh();
    for (const id of hangThe(st, d0, 'on')) st = chamThe(st, id, 'hoc', d0);
    expect(onHomNay(st, d0)).toMatchObject({ moiCon: 0, denHan: 0, xong: true });
  });

  it('thẻ tới hạn có trần mỗi ngày, phần thừa để mai', () => {
    const the: LichState['the'] = {};
    for (const t of TU.slice(0, 55)) the[t.id] = { s: 1, due: '2026-12-10', gap: '2026-12-01' };
    const o = onHomNay({ ...fresh(), the }, d0);
    expect(o.denHan).toBe(LICH.cheDo.thuong.onToiDa);
    expect(o.deMai).toBe(55 - LICH.cheDo.thuong.onToiDa);
  });
});

describe('streak và điểm', () => {
  it('5/12 và 6/12 đã tính sẵn; tick hôm nay thành 3 ngày', () => {
    expect(streak(fresh(), '2026-12-07')).toEqual({ hienTai: 2, daiNhat: 2 });
    expect(tongDiem(fresh())).toBe(20);
    const st = { ...fresh(), ngay: { '2026-12-07': 10 } };
    expect(streak(st, '2026-12-07')).toEqual({ hienTai: 3, daiNhat: 3 });
    expect(tongDiem(st)).toBe(30);
  });

  it('bỏ trọn một ngày thì streak đứt, nhưng streak dài nhất vẫn giữ', () => {
    const st = { ...fresh(), ngay: { '2026-12-07': 10, '2026-12-08': 10 } };
    expect(streak(st, '2026-12-10')).toEqual({ hienTai: 0, daiNhat: 4 });
  });

  it('thử thách Chủ nhật được thêm 20 điểm', () => {
    const st = { ...fresh(), ngay: { '2026-12-13': 10 }, cn: { '2026-12-13': 20 } };
    expect(tongDiem(st)).toBe(50);
  });
});

describe('tiến độ', () => {
  it('khoá HSK 3 bắt đầu ở 7/46 bài', () => {
    const k = tienDoKhoa(fresh()).find((x) => x.khoa.id === 'hsk3')!;
    expect(k.xong).toBe(7);
    expect(k.pct).toBe(15);
  });

  it('đếm từ đã thuộc theo bảng HSK 3.0', () => {
    const h = CAP_TU[3][0];
    const card = TU.find((t) => t.h === h);
    const none = tuDaThuoc(fresh(), {}, new Map(), { ...LICH, hsk2CuDaThuoc: false });
    expect(none).toEqual({ hsk3: 0, hsk4: 0 });
    // Từ cũ đã thuộc ở cả hai làn SRS của app.
    const srs = { ['w:' + CAP_TU[1][0]]: { box: 3, due: 0 }, ['w:' + CAP_TU[1][0] + '#r']: { box: 4, due: 0 } };
    expect(tuDaThuoc(fresh(), srs, new Map(), { ...LICH, hsk2CuDaThuoc: false }).hsk3).toBe(1);
    // Từ HSK 1–2 cũ được tính sẵn khi bật cờ.
    expect(tuDaThuoc(fresh(), {}, new Map([[CAP_TU[1][0], 1]])).hsk4).toBe(1);
    if (card) {
      const st = chamThe(fresh(), card.id, 'biet', '2026-12-14');
      expect(tuDaThuoc(st, {}, new Map(), { ...LICH, hsk2CuDaThuoc: false }).hsk3).toBe(1);
    }
  });
});
