import { describe, expect, it } from 'vitest';
import { chamPinyin, docPinyin, xemTruoc } from './goPinyin';
import { TU } from './lichOn';

const k = (go: string, p: string) => chamPinyin(go, p).k;

describe('chấm pinyin gõ tay', () => {
  it('gõ số hay gõ dấu, có cách hay viết hoa đều được', () => {
    for (const go of ['xue2xi2', 'xuéxí', 'xue2 xi2', 'XUE2XI2', "xue2'xi2"]) expect(k(go, 'xuéxí')).toBe('dung');
  });

  it('thanh nhẹ: bỏ trống, gõ 5 hay 0 đều được', () => {
    for (const go of ['peng2you', 'peng2you5', 'peng2you0']) expect(k(go, 'péngyou')).toBe('dung');
  });

  it('thanh phải nằm đúng âm tiết', () => {
    expect(k('zhe4ge', 'zhège')).toBe('dung');
    expect(k('zhe5ge4', 'zhège')).toBe('saiThanh');
  });

  it('nói rõ sai thanh nào', () => {
    expect(chamPinyin('xue2xi1', 'xuéxí')).toEqual({ k: 'saiThanh', go: [2, 1], dung: [2, 2] });
    expect(k('xuexi', 'xuéxí')).toBe('thieuThanh');
    expect(k('xuesi2', 'xuéxí')).toBe('saiAm');
  });

  it('ü: gõ v được; ju/qu/xu/yu không phân biệt u và ü; lü ≠ lu', () => {
    expect(k('lv4', 'lǜ')).toBe('dung');
    expect(k('lu4', 'lǜ')).toBe('saiAm');
    expect(k('xv3', 'xǔ')).toBe('dung');
    expect(k('xu3', 'xǔ')).toBe('dung');
  });

  it('dữ liệu lạ trong bảng từ: nhiều cách đọc, gạch nối, nháy, ǹg, viết hoa', () => {
    expect(k('shou2', 'shú/shóu')).toBe('dung');
    expect(k('shu2', 'shú/shóu')).toBe('dung');
    expect(k('hong2lv4deng1', 'hóng-lǜdēng')).toBe('dung');
    expect(k('wan3an1', 'wǎn’ān')).toBe('dung');
    expect(k('ng4', 'ǹg')).toBe('dung');
    expect(k('han4zi4', 'Hànzì')).toBe('dung');
  });

  it('bàn phím sai (chữ Hán, chữ Việt) thì không chấm', () => {
    expect(k('学习', 'xuéxí')).toBe('banPhim');
    expect(k('xuẽxi', 'xuéxí')).toBe('banPhim');
    expect(k('ươ3', 'wǒ')).toBe('banPhim');
    expect(k('', 'xuéxí')).toBe('rong');
  });

  it('mọi pinyin trong bảng 842 từ đều đọc được và tự khớp chính nó', () => {
    for (const t of TU) {
      for (const p of t.p.split('/')) expect(docPinyin(p).la, t.h + ' ' + p).toBe(false);
      expect(k(t.p.split('/')[0], t.p), t.h).toBe('dung');
    }
  });

  it('xem trước: số thành dấu đặt đúng chỗ', () => {
    expect(xemTruoc('xue2xi2')).toBe('xuéxí');
    expect(xemTruoc('hao3')).toBe('hǎo');
    expect(xemTruoc('gou3')).toBe('gǒu');
    expect(xemTruoc('dui4')).toBe('duì');
    expect(xemTruoc('liu2')).toBe('liú');
    expect(xemTruoc('lv4')).toBe('lǜ');
    expect(xemTruoc('peng2you')).toBe('péngyou');
  });
});
