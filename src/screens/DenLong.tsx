import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { BauTroi } from '../components/BauTroi';
import { HinhTu } from '../components/HinhTu';
import {
  CACH_LAI,
  CACH_LAI_RUNG,
  MAX_LAI,
  bauTroi,
  cachNgay,
  chamHan,
  chamHinh,
  chenLai,
  coHinh,
  diemFsrs,
  goiYChu,
  hangLuyen,
  luaChonNghia,
  xepBuoi,
  xuCuoc,
  type Bac,
  type Cuoc,
  type KetQuaHan,
  type Luot,
} from '../engine/den';
import { doSang } from '../engine/fsrs';
import { chamPinyin, xemTruoc, type KetQua } from '../engine/goPinyin';
import {
  chamFsrs,
  hangThe,
  homNay,
  loadLich,
  nhoCua,
  onHomNay,
  saveLich,
  theTheoId,
  type LichState,
  type TheTu,
} from '../engine/lichOn';
import { toneName } from '../engine/pinyin';
import { useEngine, useGameState } from '../engine/useEngine';
import { C, F, shadow } from '../theme';

/** Bảng màu ban đêm của màn này; thẻ vẫn là giấy kem viền mực như phần còn lại của app. */
const N = { bg: '#0e1226', chu: '#f6ead2', mo: '#a9a6c2', vang: '#f2a541', hong: '#ff8a6a', xanh: '#b8e0a8' };

type Pha = 'sanh' | 'hoc' | 'xong';
type Buoc = 'doiPhim' | 'chon' | 'lo' | 'go' | 'cuoc' | 'kq';

interface KQ {
  dung: boolean;
  ct: KetQua | KetQuaHan;
  go: string;
  xu: number;
  hen: number | null;
  rung: boolean;
  /** Bấm "Không nhớ": xem đáp án luôn, không cược, không mất xu. */
  khong?: boolean;
}

/** Nhật ký buổi, một dòng mỗi từ — cho bảng tổng kết. */
interface NK {
  the: TheTu;
  /** Lần chấm đầu đúng hay sai; null = mới chỉ đoán nghĩa. */
  dau: boolean | null;
  rung: boolean;
  lai: number;
  hen: number | null;
  moi: boolean;
}

const nut = (bg: string, color: string, big = false): CSSProperties => ({
  background: bg,
  color,
  border: `3px solid ${C.ink}`,
  borderRadius: 16,
  padding: big ? '14px 22px' : '10px 16px',
  fontSize: big ? 18 : 15,
  fontWeight: 800,
  cursor: 'pointer',
  fontFamily: F.ui,
  boxShadow: shadow(4),
});

const the_: CSSProperties = {
  background: C.card,
  border: `3px solid ${C.ink}`,
  borderRadius: 24,
  boxShadow: `6px 6px 0 #000`,
  padding: 'clamp(16px, 4vw, 28px) clamp(14px, 4vw, 26px)',
  textAlign: 'center',
  color: C.ink,
};

const chip = (bg: string): CSSProperties => ({
  fontSize: 12,
  fontWeight: 800,
  color: '#fff',
  background: bg,
  borderRadius: 99,
  padding: '2px 10px',
});

const CUOC: { c: Cuoc; icon: string; ten: string }[] = [
  { c: 1, icon: '🤔', ten: 'Đoán thôi' },
  { c: 2, icon: '🙂', ten: 'Khá chắc' },
  { c: 3, icon: '😎', ten: 'Chắc chắn' },
];

/** Một chiếc đèn cho từ đang hỏi: sáng theo trí nhớ, bùng lên khi đúng, rung khi chắc mà sai. */
function DenNho({ R, tt }: { R: number | null; tt: 'cho' | 'sang' | 'tat' | 'rung' }) {
  const r = tt === 'sang' ? 1 : tt === 'tat' || tt === 'rung' ? 0.15 : (R ?? 0.5);
  const glow = 8 + 34 * r;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', margin: '-4px 0 6px' }}>
      <div
        key={tt}
        style={{
          width: 30,
          height: 38,
          borderRadius: '45% 45% 40% 40%',
          border: `2.5px solid ${C.ink}`,
          background: `radial-gradient(circle at 50% 45%, rgba(255,236,180,${0.35 + 0.65 * r}), rgba(214,104,46,${0.25 + 0.75 * r}))`,
          boxShadow: `0 0 ${glow}px ${glow / 3}px rgba(242,165,65,${0.15 + 0.6 * r})`,
          transition: 'all .5s ease',
          animation: tt === 'rung' ? 'shake .45s ease 2' : tt === 'sang' ? 'pop .4s ease' : undefined,
        }}
      />
    </div>
  );
}

/**
 * Đèn Lồng Ký Ức — ôn cùng hàng thẻ với "Lật thẻ" nhưng tự gõ ra từ (xem `engine/den.ts`).
 */
export function DenLong() {
  const engine = useEngine();
  useGameState(); // vẽ lại khi số vàng đổi
  const ngay = homNay();
  const [st, setSt] = useState<LichState>(loadLich);
  const [pha, setPha] = useState<Pha>('sanh');
  const [hang, setHang] = useState<Luot[]>([]);
  const [qi, setQi] = useState(0);
  const [buoc, setBuoc] = useState<Buoc>('go');
  const [phim, setPhim] = useState<Bac | 0>(0);
  const [go, setGo] = useState('');
  const [nhac, setNhac] = useState('');
  const [daGan, setDaGan] = useState(false);
  /** Đã bấm xem nghĩa ở thẻ hình — đúng thì chỉ tính là "Khó". */
  const [xemNghia, setXemNghia] = useState(false);
  const [chon, setChon] = useState(-1);
  const [kq, setKq] = useState<KQ | null>(null);
  const [nk, setNk] = useState<Record<string, NK>>({});
  const [xuBuoi, setXuBuoi] = useState(0);
  /** Buổi luyện thêm: không tính vào số lượt ôn của ngày, để không ăn trần thẻ tới hạn. */
  const [luyen, setLuyen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [cao] = useState(() => Math.round(Math.min(520, Math.max(300, window.innerHeight * 0.52))));

  const l = pha === 'hoc' ? hang[qi] : undefined;
  const the = l ? theTheoId(l.id) : undefined;
  const on = onHomNay(st, ngay);
  const dens = useMemo(() => bauTroi(st, Date.now(), ngay), [st, ngay]);

  // -- chuyển lượt -----------------------------------------------------------------

  const datLuot = useCallback((x: Luot | undefined, p: Bac | 0) => {
    setGo('');
    setNhac('');
    setDaGan(false);
    setXemNghia(false);
    setKq(null);
    setChon(-1);
    if (!x) {
      setPha('xong');
      return;
    }
    if (x.k === 'doan') setBuoc('chon');
    else setBuoc(x.bac !== p ? 'doiPhim' : 'go');
  }, []);

  const batDau = (kieu: 'on' | 'them' | 'luyen') => {
    const ids = kieu === 'luyen' ? hangLuyen(st, Date.now()) : hangThe(st, ngay, kieu);
    const h = xepBuoi(st, ids, Date.now());
    if (!h.length) return;
    setLuyen(kieu === 'luyen');
    setHang(h);
    setQi(0);
    setPhim(0);
    setNk({});
    setXuBuoi(0);
    setPha('hoc');
    datLuot(h[0], 0);
  };

  const tiep = () => {
    const n = qi + 1;
    setQi(n);
    datLuot(hang[n], phim);
  };

  // -- đoán nghĩa từ mới -------------------------------------------------------------

  const luaChon = useMemo(() => (the && l?.k === 'doan' ? luaChonNghia(the) : null), [the, l]);
  const goiY = useMemo(() => (the && l?.k === 'doan' ? goiYChu(st, the) : []), [the, l, st]);

  const doan = (i: number) => {
    if (buoc !== 'chon' || !the || !luaChon) return;
    setChon(i);
    setBuoc('lo');
    engine.say(the.h);
    setNk((m) => ({ ...m, [the.id]: { the, dau: null, rung: false, lai: 0, hen: null, moi: true } }));
  };

  // -- gõ ---------------------------------------------------------------------------

  const cham = (s: string): KetQua | KetQuaHan =>
    l?.k === 'go' && the ? (l.hinh ? chamHinh(s, the) : l.bac === 1 ? chamPinyin(s, the.p) : chamHan(s, the)) : { k: 'sai' };

  const ketQua = (cuoc: Cuoc, khong = false) => {
    if (l?.k !== 'go' || !the) return;
    const r: KetQua | KetQuaHan = khong ? { k: 'sai' } : cham(go);
    const dung = r.k === 'dung';
    let hen: number | null = null;
    let xu = 0;
    if (l.lai === 0) {
      const diem = dung && xemNghia ? 2 : diemFsrs(dung, cuoc, !!l.moi);
      const cham2 = chamFsrs(st, l.id, diem, ngay, Date.now());
      const st2 = luyen ? { ...cham2, daOn: st.daOn } : cham2;
      saveLich(st2);
      setSt(st2);
      hen = cachNgay(ngay, st2.the[l.id].due);
      xu = khong ? 0 : engine.betCoins(xuCuoc(dung, cuoc));
      setXuBuoi((x) => x + xu);
    }
    const rung = !dung && !khong && l.lai === 0 && cuoc === 3;
    if (!dung && l.lai < MAX_LAI) {
      const lai = { ...l, lai: l.lai + 1, ...(rung || l.rung ? { rung: true as const } : {}) };
      setHang((h) => chenLai(h, qi, lai, rung ? CACH_LAI_RUNG : CACH_LAI));
    }
    setNk((m) => {
      const cu = m[the.id];
      return {
        ...m,
        [the.id]:
          l.lai === 0
            ? { the, dau: dung, rung, lai: 0, hen, moi: !!l.moi }
            : { ...(cu ?? { the, dau: false, rung: false, hen: null, moi: false }), lai: (cu?.lai ?? 0) + 1 },
      };
    });
    if (!khong) engine.sfx(dung);
    setTimeout(() => engine.say(the.h), 380);
    setKq({ dung, ct: r, go: khong ? '' : go, xu, hen, rung, ...(khong ? { khong } : {}) });
    setGo('');
    setNhac('');
    setBuoc('kq');
  };

  /** Không nhớ ra: hiện đáp án + đọc lên ngay, tính là Quên, rồi gõ lại một lần. */
  const khongNho = () => {
    if (l?.k !== 'go' || buoc !== 'go') return;
    ketQua(1, true);
  };

  const enter = () => {
    if (l?.k !== 'go' || !the) return;
    if (buoc === 'go') {
      const r = cham(go);
      // Enter lần đầu khi ô trống chỉ nhắc, lần hai mới xem đáp án — tránh lỡ tay.
      if (r.k === 'rong') return nhac === 'rong' ? khongNho() : setNhac('rong');
      if (r.k === 'banPhim') return setNhac(l.hinh ? 'kb0' : l.bac === 1 ? 'kb1' : 'kb2');
      if (r.k === 'gan' && !daGan) {
        setDaGan(true);
        setNhac('gan:' + r.tu.h + '|' + r.tu.vi);
        setGo('');
        return;
      }
      if (l.lai === 0) {
        input.current?.blur();
        setBuoc('cuoc');
        return;
      }
      ketQua(2);
      return;
    }
    if (buoc === 'kq' && kq) {
      if (kq.dung) return tiep();
      if (cham(go).k === 'dung') return tiep();
      setNhac('golai');
    }
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    enter();
  };

  // -- bàn phím ngoài ô gõ -----------------------------------------------------------

  const keyRef = useRef<(e: globalThis.KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if (e.repeat) return;
    const el = e.target as HTMLElement | null;
    if (el && el.tagName === 'INPUT') return;
    if (pha === 'sanh' && e.key === 'Enter') {
      e.preventDefault();
      return batDau(on.denHan + on.moiCon > 0 ? 'on' : 'luyen');
    }
    if (pha === 'xong' && e.key === 'Enter') {
      e.preventDefault();
      return setPha('sanh');
    }
    if (pha !== 'hoc') return;
    if (buoc === 'doiPhim' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (l?.k === 'go') {
        setPhim(l.bac);
        setBuoc('go');
      }
      return;
    }
    // preventDefault: không thì chính phím số này rơi vào ô gõ vừa được focus ở thẻ sau.
    if (buoc === 'chon' && luaChon && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      return doan(Number(e.key) - 1);
    }
    if (buoc === 'lo' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return tiep();
    }
    if (buoc === 'cuoc' && /^[1-3]$/.test(e.key)) {
      e.preventDefault();
      return ketQua(Number(e.key) as Cuoc);
    }
    if (buoc === 'kq' && kq?.dung && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return tiep();
    }
  };
  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  useEffect(() => {
    if (buoc === 'go' || (buoc === 'kq' && kq && !kq.dung)) input.current?.focus();
  }, [buoc, qi, kq]);

  // -- vẽ -----------------------------------------------------------------------------

  const xu = engine.coins();
  const khung = (children: ReactNode, rong = 640) => (
    <div style={{ minHeight: '100vh', background: `radial-gradient(ellipse at 50% 0%, #1d2550, ${N.bg} 70%)`, color: N.chu }}>
      <div style={{ maxWidth: rong, margin: '0 auto', padding: 'clamp(10px, 3vw, 24px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <button onClick={engine.goHome} style={{ ...nut(C.card, C.ink), padding: '6px 12px', fontSize: 14, boxShadow: 'none', border: `2px solid ${C.ink}` }}>
            ← Trang chủ
          </button>
          <span style={{ fontSize: 18, fontWeight: 800, flex: 1 }}>🏮 Đèn Lồng Ký Ức</span>
          {pha === 'hoc' && (
            <span style={{ fontSize: 14, fontWeight: 800, color: N.mo }}>
              {Math.min(qi + 1, hang.length)}/{hang.length}
            </span>
          )}
          <span style={{ fontSize: 15, fontWeight: 800, color: N.vang }}>🪙 {xu}</span>
        </div>
        {pha === 'hoc' && (
          <div style={{ height: 6, background: '#262c4d', borderRadius: 99, overflow: 'hidden', marginBottom: 16 }}>
            <div
              style={{
                width: (hang.length ? (qi / hang.length) * 100 : 0) + '%',
                height: '100%',
                background: 'linear-gradient(90deg,#d6682e,#ffe3a3)',
                transition: 'width .3s',
              }}
            />
          </div>
        )}
        {children}
      </div>
    </div>
  );

  // ---- sảnh: bầu trời --------------------------------------------------------------
  if (pha === 'sanh') {
    const sang = dens.filter((d) => d.R !== null && !d.toiHan).length;
    const sapTat = dens.filter((d) => d.toiHan).length;
    const chua = dens.filter((d) => d.R === null).length;
    const co = on.denHan + on.moiCon;
    const soDaHoc = dens.length - chua;
    return khung(
      <>
        <BauTroi dens={dens} cao={cao} />
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'center', margin: '14px 0 6px', fontWeight: 800 }}>
          <span style={{ color: '#ffe3a3' }}>● {sang} đèn đang sáng</span>
          <span style={{ color: N.hong }}>● {sapTat} đèn sắp tắt</span>
          <span style={{ color: N.mo }}>· {chua}/{dens.length} chưa thắp</span>
        </div>
        <div style={{ ...the_, maxWidth: 640, margin: '14px auto 0' }}>
          {co > 0 ? (
            <>
              <div style={{ fontSize: 17, fontWeight: 800 }}>
                Hôm nay: {on.denHan > 0 && <>{on.denHan} đèn cần thắp lại</>}
                {on.denHan > 0 && on.moiCon > 0 && ' · '}
                {on.moiCon > 0 && <>{on.moiCon} đèn mới</>}
              </div>
              <button className="lift lift-4" onClick={() => batDau('on')} style={{ ...nut(C.ink, C.soft, true), marginTop: 12 }}>
                🏮 Thắp đèn →
              </button>
            </>
          ) : soDaHoc > 0 ? (
            <>
              <div style={{ fontSize: 17, fontWeight: 800 }}>Hôm nay hết đèn tới hạn ✨</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.body, marginTop: 4 }}>
                Muốn gõ thêm thì luyện những đèn mờ nhất — không bắt buộc, không ảnh hưởng lịch hôm nay.
              </div>
              <button className="lift lift-4" onClick={() => batDau('luyen')} style={{ ...nut(C.ink, C.soft, true), marginTop: 12 }}>
                🏮 Luyện thêm {Math.min(15, soDaHoc)} đèn →
              </button>
            </>
          ) : (
            <div style={{ fontSize: 17, fontWeight: 800 }}>Chưa có đèn nào — học từ mới ở "Hôm nay học gì" trước nhé.</div>
          )}
          {on.deMai > 0 && (
            <div style={{ marginTop: 10 }}>
              <button onClick={() => batDau('them')} style={{ ...nut(C.card, C.ink), boxShadow: 'none' }}>
                Thắp thêm {on.deMai} đèn (không bắt buộc)
              </button>
            </div>
          )}
          <div style={{ textAlign: 'left', fontSize: 13.5, fontWeight: 700, color: C.body, lineHeight: 1.65, marginTop: 16 }}>
            <div>
              <b>Bậc 1</b> · nhìn hình → tự gõ từ (chữ Hán hoặc pinyin). Từ chưa có hình thì nhìn chữ Hán → gõ pinyin có thanh (<code>xue2xi2</code> hoặc <code>xuéxí</code>).
            </div>
            <div>
              <b>Bậc 2</b> · đọc nghĩa tiếng Việt → tự gõ chữ Hán. Từ lên bậc 2 khi bạn đã nhớ nó bền từ 7 ngày.
            </div>
            <div>
              <b>Cược 1–3 xu</b> trước khi xem đáp án. Chắc chắn mà sai thì từ đó quay lại sớm hơn.
            </div>
            <div>
              <b>Sai thì gõ lại đáp án</b>, rồi từ đó quay lại sau vài thẻ — tới khi bạn tự nhớ ra mới thôi.
            </div>
            <div style={{ color: C.muted, marginTop: 6 }}>
              Đèn mờ dần theo đúng tốc độ bạn quên từng từ; tới lúc còn ~90% thì nó chập chờn đòi thắp lại. Rê chuột lên đèn để xem.
            </div>
          </div>
        </div>
      </>,
      1100,
    );
  }

  // ---- tổng kết ---------------------------------------------------------------------
  if (pha === 'xong') {
    const dong = Object.values(nk);
    const cham_ = dong.filter((d) => d.dau !== null);
    const dauDung = cham_.filter((d) => d.dau).length;
    const rung = dong.filter((d) => d.rung);
    const sang = new Set(cham_.map((d) => d.the.id));
    return khung(
      <>
        <div style={{ ...the_, animation: 'pop .4s ease' }}>
          <div style={{ fontSize: 40 }}>🏮</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Đã thắp lại {cham_.length} đèn</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.body, marginTop: 4 }}>
            Đúng ngay lần đầu {dauDung}/{cham_.length} · Vàng {xuBuoi >= 0 ? '+' : ''}
            {xuBuoi} 🪙
          </div>
          {rung.length > 0 && (
            <div style={{ background: C.badBg, border: `2px solid ${C.red}`, borderRadius: 14, padding: '10px 12px', marginTop: 14, textAlign: 'left' }}>
              <div style={{ fontWeight: 800, color: C.badInk }}>😱 Chắc chắn mà sai — đáng nhớ nhất hôm nay:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                {rung.map((d) => (
                  <span key={d.the.id} style={{ fontWeight: 800 }}>
                    <span style={{ fontFamily: F.han, fontSize: 20 }}>{d.the.h}</span> {d.the.vi}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div style={{ marginTop: 14, textAlign: 'left' }}>
            {cham_.map((d) => (
              <div key={d.the.id} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '5px 0', borderBottom: `1.5px dashed ${C.line}` }}>
                <span style={{ width: 22 }}>{d.dau ? '✅' : d.rung ? '😱' : '↻'}</span>
                <span style={{ fontFamily: F.han, fontSize: 20, minWidth: 70 }}>{d.the.h}</span>
                <span style={{ flex: 1, fontWeight: 700, fontSize: 14, color: C.body }}>{d.the.vi}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: d.dau ? C.okInk : C.badInk, whiteSpace: 'nowrap' }}>
                  hẹn {d.hen ?? 1} ngày
                </span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12.5, color: C.muted, fontWeight: 700, marginTop: 10 }}>
            Mỗi từ tự hẹn ngày gặp lại theo trí nhớ của chính nó — nhớ chắc thì xa, chập chờn thì gần.
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            <button className="lift lift-4" onClick={() => setPha('sanh')} style={nut(C.ink, C.soft)}>
              Xem bầu trời
            </button>
            <button onClick={engine.goHome} style={{ ...nut(C.card, C.ink), boxShadow: 'none' }}>
              Về trang chủ
            </button>
          </div>
        </div>
        <div style={{ marginTop: 18 }}>
          <BauTroi dens={dens} cao={Math.round(cao * 0.7)} sang={sang} />
        </div>
      </>,
    );
  }

  // ---- đang học -----------------------------------------------------------------------
  if (!l || !the) return khung(null);

  if (buoc === 'doiPhim' && l.k === 'go') {
    return khung(
      <div style={{ ...the_, animation: 'fadeup .25s ease' }}>
        <div style={{ fontSize: 40 }}>⌨️</div>
        <div style={{ fontSize: 21, fontWeight: 800, marginTop: 4 }}>
          {l.bac === 1 ? 'Bậc 1 · Nhìn hình hoặc chữ → gõ từ' : 'Bậc 2 · Đọc nghĩa → gõ chữ Hán'}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.body, lineHeight: 1.6, margin: '10px 0 16px' }}>
          {l.bac === 1 ? (
            <>
              Gõ pinyin thì chuyển bàn phím sang <b>ABC</b>, thanh gõ bằng số sau mỗi âm: <code>xue2xi2</code> → xuéxí.
              <br />
              Thẻ có hình thì gõ chữ Hán bằng bộ gõ tiếng Trung cũng được.
            </>
          ) : (
            <>
              Bật bộ gõ <b>tiếng Trung (Pinyin)</b> rồi gõ chữ Hán như khi nhắn tin.
              <br />
              Đây cũng là cách gõ ở phần Viết của đề HSK trên máy.
            </>
          )}
        </div>
        <button
          className="lift lift-4"
          onClick={() => {
            setPhim(l.bac);
            setBuoc('go');
          }}
          style={nut(C.ink, C.soft, true)}
        >
          Sẵn sàng (Enter)
        </button>
      </div>,
    );
  }

  if (l.k === 'doan' && luaChon) {
    const lo = buoc === 'lo';
    return khung(
      <div key={qi} style={{ ...the_, animation: 'fadeup .25s ease' }}>
        <DenNho R={null} tt={lo ? 'sang' : 'cho'} />
        <span style={chip(C.red)}>Đèn mới · đoán trước khi xem</span>
        <div style={{ fontFamily: F.han, fontSize: the.h.length > 3 ? 52 : 72, fontWeight: 700, margin: '12px 0 6px', lineHeight: 1.15 }}>{the.h}</div>
        {!lo && (
          <>
            {goiY.length > 0 ? (
              <div style={{ background: C.soft, border: `2px solid ${C.line}`, borderRadius: 14, padding: '8px 12px', textAlign: 'left', marginBottom: 12 }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: C.muted }}>Manh mối từ chữ bạn đã biết</div>
                {goiY.map((g) => (
                  <div key={g.chu} style={{ fontSize: 15, fontWeight: 700 }}>
                    <span style={{ fontFamily: F.han, fontSize: 19, color: C.red }}>{g.chu}</span> như trong{' '}
                    <span style={{ fontFamily: F.han, fontSize: 17 }}>{g.tu.h}</span> — {g.tu.vi}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 13.5, fontWeight: 700, color: C.muted, marginBottom: 12 }}>Chưa có chữ nào quen — cứ đoán theo cảm giác.</div>
            )}
            <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>Đoán xem nghĩa là gì? Sai cũng không sao — đoán trước rồi mới xem thì nhớ lâu hơn.</div>
          </>
        )}
        <div style={{ display: 'grid', gap: 8 }}>
          {luaChon.opts.map((o, i) => {
            const dung = i === luaChon.ans;
            const bg = !lo ? C.card : dung ? C.okBg : i === chon ? C.badBg : C.card;
            return (
              <button
                key={i}
                onClick={() => doan(i)}
                disabled={lo}
                style={{
                  ...nut(bg, C.ink),
                  boxShadow: 'none',
                  border: `2.5px solid ${lo && dung ? C.green : C.ink}`,
                  textAlign: 'left',
                  fontSize: 15.5,
                  opacity: lo && !dung && i !== chon ? 0.5 : 1,
                  cursor: lo ? 'default' : 'pointer',
                }}
              >
                <span style={{ color: C.muted }}>{i + 1}.</span> {o}
              </button>
            );
          })}
        </div>
        {lo && (
          <div style={{ marginTop: 14, animation: 'fadeup .25s ease' }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: chon === luaChon.ans ? C.okInk : C.badInk }}>
              {chon === luaChon.ans ? '🎯 Đoán trúng!' : 'Đoán trật — giờ thì bạn sẽ nhớ nó hơn đấy.'}
            </div>
            <HinhTu h={the.h} />
            <Mat the={the} />
            <div style={{ fontSize: 13.5, fontWeight: 800, color: C.purple, marginTop: 10 }}>
              {coHinh(the.id)
                ? 'Nhìn kỹ hình này — lát nữa chỉ còn hình, bạn tự gõ lại từ (chữ Hán hoặc pinyin).'
                : 'Lát nữa bạn sẽ phải tự gõ pinyin của từ này — nhìn kỹ thanh điệu.'}
            </div>
            <button className="lift lift-4" onClick={tiep} style={{ ...nut(C.ink, C.soft), marginTop: 12 }}>
              Tiếp (Enter)
            </button>
          </div>
        )}
      </div>,
    );
  }

  if (l.k !== 'go') return khung(null);

  const mem = st.the[l.id] && l.lai === 0 && !kq ? nhoCua(st.the[l.id]) : null;
  const R = mem ? doSang(mem, Date.now()) : null;
  const tt = kq ? (kq.dung ? 'sang' : kq.rung ? 'rung' : 'tat') : 'cho';
  const bac1 = l.bac === 1;
  const hinh = !!l.hinh;
  const laHan = /\p{Script=Han}/u.test(go);
  const fontGo = hinh ? (laHan ? F.han : F.py) : bac1 ? F.py : F.han;

  return khung(
    <div key={qi + ':' + l.lai} style={{ ...the_, animation: 'fadeup .25s ease' }}>
      <DenNho R={R} tt={tt} />
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={chip(hinh ? C.green : bac1 ? C.blue : C.purple)}>
          {hinh ? '🖼️ Nhìn hình · gõ từ' : bac1 ? 'Bậc 1 · gõ pinyin' : 'Bậc 2 · gõ chữ Hán'}
        </span>
        {l.lai > 0 && <span style={chip(l.rung ? C.red : C.ochre)}>{l.rung ? '😱 Học lại' : '↻ Học lại'}</span>}
        {l.moi && l.lai === 0 && <span style={chip(C.red)}>Từ vừa học</span>}
        {R !== null && !kq && (
          <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, border: `1.5px solid ${C.edge}`, borderRadius: 99, padding: '1px 10px' }}>
            Đèn còn sáng {Math.round(R * 100)}%
          </span>
        )}
      </div>

      {hinh ? (
        <div>
          <HinhTu h={the.h} />
          {buoc !== 'kq' && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.muted }}>
              {[...the.h].length} chữ ·{' '}
              {xemNghia ? (
                <b style={{ color: C.ink, fontSize: 16 }}>{the.vi}</b>
              ) : buoc === 'go' ? (
                <button
                  onClick={() => {
                    setXemNghia(true);
                    input.current?.focus();
                  }}
                  style={{ background: 'none', border: 'none', color: C.purple, fontWeight: 800, fontSize: 13.5, cursor: 'pointer', padding: 0, fontFamily: F.ui }}
                >
                  💡 Gợi ý nghĩa
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : bac1 ? (
        <div style={{ fontFamily: F.han, fontSize: the.h.length > 3 ? 52 : 72, fontWeight: 700, margin: '12px 0 4px', lineHeight: 1.15 }}>{the.h}</div>
      ) : (
        <div style={{ margin: '14px 0 6px' }}>
          <div style={{ fontSize: 'clamp(22px, 5vw, 30px)', fontWeight: 800, lineHeight: 1.3 }}>{the.vi}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, marginTop: 4 }}>
            {the.lv === 0 ? 'Ngành nghệ thuật' : `HSK 3.0 · cấp ${the.lv}`} · {[...the.h].length} chữ
          </div>
        </div>
      )}

      {buoc !== 'kq' && (
        <>
          <input
            ref={input}
            value={go}
            onChange={(e) => {
              setGo(e.target.value);
              if (nhac.startsWith('kb') || nhac === 'rong') setNhac('');
            }}
            onKeyDown={onInputKey}
            readOnly={buoc === 'cuoc'}
            placeholder={hinh ? 'gõ chữ Hán hoặc pinyin' : bac1 ? 'gõ pinyin, vd: xue2xi2' : '输入汉字…'}
            aria-label={hinh ? 'Gõ từ trong hình' : bac1 ? 'Gõ pinyin' : 'Gõ chữ Hán'}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              fontFamily: fontGo,
              fontSize: fontGo === F.han ? 38 : 30,
              fontWeight: 700,
              textAlign: 'center',
              padding: '10px 12px',
              border: `3px solid ${C.ink}`,
              borderRadius: 16,
              background: buoc === 'cuoc' ? C.panel : '#fff',
              outline: 'none',
              marginTop: 10,
            }}
          />
          {bac1 && go && !laHan && /[0-5]/.test(go) && (
            <div style={{ fontFamily: F.py, fontSize: 24, fontWeight: 700, color: C.blue, marginTop: 6 }}>{xemTruoc(go)}</div>
          )}
          <Nhac nhac={nhac} />
          {buoc === 'go' && (
            <>
              <button
                className="lift lift-4"
                onClick={khongNho}
                style={{ ...nut(C.card, C.ink), padding: '7px 16px', fontSize: 14, marginTop: 12, boxShadow: shadow(3) }}
              >
                🙈 Không nhớ — xem đáp án
              </button>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: C.muted, marginTop: 8 }}>Enter để chốt · Esc về trang chủ</div>
            </>
          )}
        </>
      )}

      {buoc === 'cuoc' && (
        <div style={{ marginTop: 14, animation: 'fadeup .2s ease' }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>Bạn chắc cỡ nào? Cược vàng đi</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {CUOC.map((c) => (
              <button key={c.c} className="lift lift-4" onClick={() => ketQua(c.c)} style={{ ...nut(c.c === 3 ? C.ink : C.card, c.c === 3 ? C.soft : C.ink), flex: 1, padding: '10px 6px' }}>
                <div style={{ fontSize: 22 }}>{c.icon}</div>
                <div style={{ fontSize: 14 }}>
                  {c.c}. {c.ten}
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.8 }}>±{c.c} 🪙</div>
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: C.muted, marginTop: 8 }}>Phím 1 · 2 · 3 — chắc càng nhiều, nhớ đúng thì từ càng được hẹn xa.</div>
        </div>
      )}

      {buoc === 'kq' && kq && (
        <div style={{ marginTop: 8, animation: 'fadeup .25s ease' }}>
          <div style={{ fontSize: 19, fontWeight: 800, color: kq.khong ? C.ink : kq.dung ? C.okInk : C.badInk }}>
            {kq.khong ? '🙈 Không sao — nhìn kỹ, nghe đọc, rồi gõ lại' : kq.dung ? '✨ Đúng — đèn sáng lại!' : kq.rung ? '😱 Chắc chắn mà sai!' : 'Chưa đúng — đèn chập chờn'}
            {kq.xu !== 0 && (
              <span style={{ marginLeft: 8, color: kq.xu > 0 ? C.gold : C.badInk }}>
                {kq.xu > 0 ? '+' : ''}
                {kq.xu} 🪙
              </span>
            )}
          </div>
          {!kq.dung && !kq.khong && <ChiTiet kq={kq} />}
          {kq.rung && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.body, marginTop: 4 }}>
              Lỗi mình tưởng chắc lại là lỗi được sửa nhớ lâu nhất — từ này sẽ quay lại sớm hơn.
            </div>
          )}
          <Mat the={the} />
          {kq.hen !== null && (
            <div style={{ fontSize: 13.5, fontWeight: 800, color: kq.dung ? C.okInk : C.muted, marginTop: 8 }}>
              {kq.dung ? `Hẹn gặp lại sau ${kq.hen} ngày` : `Ngày mai gặp lại${l.lai < MAX_LAI ? ', và lát nữa trong buổi này' : ''}`}
            </div>
          )}
          {kq.dung ? (
            <button className="lift lift-4" onClick={tiep} style={{ ...nut(C.ink, C.soft), marginTop: 12 }}>
              Tiếp (Enter)
            </button>
          ) : (
            <>
              <div style={{ fontSize: 14, fontWeight: 800, marginTop: 12 }}>Gõ lại đáp án đúng để khắc vào trí nhớ:</div>
              <input
                ref={input}
                value={go}
                onChange={(e) => setGo(e.target.value)}
                onKeyDown={onInputKey}
                placeholder={hinh ? `${the.h} hoặc ${the.p}` : bac1 ? the.p : the.h}
                aria-label="Gõ lại đáp án"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  fontFamily: fontGo,
                  fontSize: 26,
                  fontWeight: 700,
                  textAlign: 'center',
                  padding: '8px 12px',
                  border: `3px solid ${C.ink}`,
                  borderRadius: 14,
                  background: '#fff',
                  outline: 'none',
                  marginTop: 6,
                }}
              />
              {bac1 && go && !laHan && /[0-5]/.test(go) && (
                <div style={{ fontFamily: F.py, fontSize: 19, fontWeight: 700, color: C.blue, marginTop: 4 }}>{xemTruoc(go)}</div>
              )}
              <Nhac nhac={nhac} />
              <button onClick={tiep} style={{ background: 'none', border: 'none', color: C.muted, fontWeight: 700, fontSize: 12.5, cursor: 'pointer', marginTop: 6, fontFamily: F.ui }}>
                bỏ qua →
              </button>
            </>
          )}
        </div>
      )}
    </div>,
  );
}

/** Mặt sau của thẻ: pinyin, nghĩa, câu ví dụ, nút nghe. */
function Mat({ the }: { the: TheTu }) {
  const engine = useEngine();
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontFamily: F.han, fontSize: 30, fontWeight: 700 }}>
        {the.h}{' '}
        <span style={{ fontFamily: F.py, fontSize: 21, color: C.red, fontWeight: 700 }}>{the.p}</span>{' '}
        <button onClick={() => engine.say(the.h)} aria-label="Nghe từ" style={{ background: 'none', border: 'none', fontSize: 19, cursor: 'pointer', padding: 0 }}>
          🔊
        </button>
      </div>
      <div style={{ fontSize: 17, fontWeight: 800 }}>{the.vi}</div>
      {the.ex && (
        <div style={{ background: C.soft, border: `2px solid ${C.line}`, borderRadius: 14, padding: '8px 12px', textAlign: 'left', marginTop: 8 }}>
          <div style={{ fontFamily: F.han, fontSize: 18, lineHeight: 1.5 }}>
            {the.ex}{' '}
            <button onClick={() => engine.say(the.ex)} aria-label="Nghe câu" style={{ background: 'none', border: 'none', fontSize: 15, cursor: 'pointer', padding: 0 }}>
              🔊
            </button>
          </div>
          <div style={{ fontFamily: F.py, fontSize: 12.5, color: C.muted, fontWeight: 500 }}>{the.exP}</div>
          <div style={{ fontSize: 13.5, color: C.body, fontWeight: 700 }}>{the.exVi}</div>
        </div>
      )}
    </div>
  );
}

/** Vì sao sai — nói cụ thể đúng chỗ sai, không chỉ "sai rồi". */
function ChiTiet({ kq }: { kq: KQ }) {
  const ct = kq.ct;
  let msg = '';
  if (ct.k === 'saiThanh') {
    const k = ct.dung.findIndex((t, i) => ct.go[i] !== t);
    msg =
      `Đúng âm, sai thanh: bạn gõ ${ct.go.join('-') || 'không thanh'}, đúng là ${ct.dung.join('-')}.` +
      (k >= 0 ? ` Thanh thứ ${k + 1} là ${toneName(ct.dung[k])}.` : '');
  } else if (ct.k === 'thieuThanh') msg = 'Đúng âm nhưng thiếu thanh — gõ số 1–4 ngay sau mỗi âm.';
  else if (ct.k === 'saiAm') msg = `Sai âm — bạn gõ "${kq.go}".`;
  else if (ct.k === 'gan') msg = `«${ct.tu.h}» (${ct.tu.vi}) gần nghĩa, nhưng đáp án là một từ khác.`;
  else msg = `Bạn gõ «${kq.go || '…'}».`;
  return <div style={{ fontSize: 14.5, fontWeight: 700, color: C.body, marginTop: 4 }}>{msg}</div>;
}

function Nhac({ nhac }: { nhac: string }) {
  if (!nhac) return null;
  let msg = '';
  if (nhac === 'kb0') msg = '⌨️ Chưa đọc được — gõ pinyin bằng bàn phím ABC, hoặc chữ Hán bằng bộ gõ tiếng Trung.';
  else if (nhac === 'kb1') msg = '⌨️ Có vẻ bộ gõ tiếng Việt / tiếng Trung đang bật — chuyển sang ABC rồi gõ lại.';
  else if (nhac === 'kb2') msg = '⌨️ Chưa thấy chữ Hán — bật bộ gõ tiếng Trung (Pinyin) rồi gõ lại.';
  else if (nhac === 'golai') msg = 'Chưa khớp — gõ lại y như đáp án nhé.';
  else if (nhac === 'rong') msg = 'Không nhớ ra? Nhấn Enter lần nữa để xem đáp án.';
  else if (nhac.startsWith('gan:')) {
    const [h, vi] = nhac.slice(4).split('|');
    msg = `«${h}» (${vi}) gần nghĩa nhưng là từ khác. Thử lại một lần — không mất vàng.`;
  }
  return <div style={{ fontSize: 14, fontWeight: 800, color: nhac === 'rong' ? C.body : C.badInk, marginTop: 8 }}>{msg}</div>;
}
