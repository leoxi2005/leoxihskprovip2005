import { describe, expect, it } from 'vitest';
import { DAY_MS, doSang, khoangNgay, retr, review, type Grade } from './fsrs';

describe('FSRS-5', () => {
  it('hẹn ôn đúng lúc khả năng nhớ còn 90%', () => {
    for (const S of [0.5, 3, 12, 80]) expect(retr(S, S)).toBeCloseTo(0.9, 6);
    expect(khoangNgay(12.4)).toBe(12);
    expect(khoangNgay(0.3)).toBe(1);
    expect(khoangNgay(9999)).toBe(365);
  });

  it('đèn mờ dần theo thời gian', () => {
    const m = review(undefined, 3, 0);
    expect(doSang(m, 0)).toBe(1);
    expect(doSang(m, DAY_MS)).toBeGreaterThan(doSang(m, 5 * DAY_MS));
  });

  it('lần đầu: Quên < Khó < Được < Dễ', () => {
    const S = ([1, 2, 3, 4] as Grade[]).map((g) => review(undefined, g, 0).S);
    expect(S).toEqual([...S].sort((a, b) => a - b));
    expect(khoangNgay(S[2])).toBe(3);
  });

  it('ôn lại: chấm càng cao độ bền càng tăng; quên thì không bao giờ bền hơn trước', () => {
    const m = { S: 10, D: 5, t: 0 };
    const now = 10 * DAY_MS;
    const S = ([1, 2, 3, 4] as Grade[]).map((g) => review(m, g, now).S);
    expect(S[0]).toBeLessThan(m.S);
    expect(S[1]).toBeGreaterThan(m.S);
    expect(S[2]).toBeGreaterThan(S[1]);
    expect(S[3]).toBeGreaterThan(S[2]);
  });

  it('quên làm từ khó lên, nhớ dễ làm từ dễ xuống', () => {
    const m = { S: 10, D: 5, t: 0 };
    expect(review(m, 1, 10 * DAY_MS).D).toBeGreaterThan(5);
    expect(review(m, 4, 10 * DAY_MS).D).toBeLessThan(5);
  });

  it('ôn hai lần trong một ngày chỉ chỉnh nhẹ độ bền', () => {
    const m = { S: 3, D: 5, t: 0 };
    const S = review(m, 3, 60_000, true).S;
    expect(S).toBeGreaterThan(3);
    expect(S).toBeLessThan(3 * 1.5);
  });
});
