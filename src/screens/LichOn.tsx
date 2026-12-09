import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import {
  LICH,
  chamThe,
  hangThe,
  homNay,
  loadLich,
  onHomNay,
  saveLich,
  theTheoId,
  type ChamThe,
  type LichState,
} from '../engine/lichOn';
import { useEngine } from '../engine/useEngine';
import { C, F, shadow } from '../theme';

/** Thẻ quên được xem lại một lần ở cuối buổi, không chấm lần hai. */
const LAI = '#lai';

const bigBtn = (bg: string, color: string): CSSProperties => ({
  flex: 1,
  minWidth: 0,
  background: bg,
  color,
  border: `3px solid ${C.ink}`,
  borderRadius: 16,
  padding: '14px 10px',
  fontSize: 17,
  fontWeight: 800,
  cursor: 'pointer',
  fontFamily: F.ui,
  boxShadow: shadow(4),
});

const TIEU_DE = { on: 'Ôn lại hôm nay', moi: 'Từ mới HSK 3.0', them: 'Ôn thêm' } as const;

const nhan = (lv: number) => (lv === 0 ? 'Ngành nghệ thuật' : `HSK 3.0 · cấp ${lv}`);

/**
 * Lật thẻ: mặt trước chữ Hán, mặt sau pinyin + nghĩa + câu ví dụ.
 *
 * Từ mới chỉ có hai nút "Đã biết" / "Học từ này" — bắt người học tự chấm "nhớ" cho
 * một từ vừa thấy lần đầu là vô nghĩa. Từ ôn thì "Quên" / "Nhớ".
 */
export function LichOn() {
  const engine = useEngine();
  const ngay = homNay();
  const [kieu] = useState(() => engine.lichKieu);
  const [st, setSt] = useState<LichState>(loadLich);
  const [hang, setHang] = useState<string[]>(() => hangThe(loadLich(), ngay, engine.lichKieu));
  const [i, setI] = useState(0);
  const [lat, setLat] = useState(false);
  const [dem, setDem] = useState({ nho: 0, quen: 0, hoc: 0, biet: 0 });

  const entry = hang[i];
  const lai = !!entry && entry.endsWith(LAI);
  const id = entry ? entry.replace(LAI, '') : '';
  const the = theTheoId(id);
  const laMoi = !!entry && !lai && !st.the[id];
  const het = i >= hang.length;

  const latThe = useCallback(() => {
    if (!the || lat) return;
    setLat(true);
    if (engine.settings.autoPlayAudio) engine.say(the.h);
  }, [the, lat, engine]);

  const cham = useCallback(
    (kq: ChamThe | 'tiep') => {
      if (!the) return;
      if (kq !== 'tiep') {
        const n = chamThe(st, id, kq, ngay, LICH, Date.now());
        saveLich(n);
        setSt(n);
        setDem((d) => ({ ...d, [kq]: d[kq] + 1 }));
        if (kq === 'quen') setHang((h) => [...h, id + LAI]);
      }
      setI((x) => x + 1);
      setLat(false);
    },
    [the, st, id, ngay],
  );

  // Buổi 10 từ của thứ Tư xong là xong luôn món vui hôm đó.
  useEffect(() => {
    if (!het || kieu !== 'moi' || !hang.length) return;
    const cur = loadLich();
    if (!cur.vui[ngay]) saveLich({ ...cur, vui: { ...cur.vui, [ngay]: 1 } });
  }, [het, kieu, hang.length, ngay]);

  // Chuỗi chứ không phải mảng, để effect bàn phím không phải gắn lại mỗi lần vẽ.
  const traiKq: ChamThe | null = lai ? null : laMoi ? 'biet' : 'quen';
  const phaiKq: ChamThe | 'tiep' = lai ? 'tiep' : laMoi ? 'hoc' : 'nho';
  const NHAN: Record<ChamThe | 'tiep', string> = {
    biet: '👌 Đã biết rồi',
    hoc: '📌 Học từ này',
    quen: '😵 Quên rồi',
    nho: '😊 Nhớ',
    tiep: 'Tiếp →',
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || het) return;
      if (e.key === ' ' || (!lat && e.key === 'Enter')) {
        e.preventDefault();
        if (!lat) latThe();
        else cham(phaiKq);
        return;
      }
      if (!lat) return;
      if ((e.key === '1' || e.key === 'ArrowLeft') && traiKq) cham(traiKq);
      if (e.key === '2' || e.key === 'ArrowRight') cham(phaiKq);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [het, lat, latThe, cham, traiKq, phaiKq]);

  const conThem = het ? onHomNay(st, ngay).deMai : 0;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', padding: 'clamp(8px, 3vw, 24px)' }}>
      <div style={{ width: '100%', maxWidth: 560 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <button
            onClick={engine.goHome}
            style={{
              background: C.card,
              border: `2px solid ${C.ink}`,
              borderRadius: 12,
              padding: '6px 12px',
              fontWeight: 800,
              fontSize: 14,
              cursor: 'pointer',
              fontFamily: F.ui,
            }}
          >
            ← Trang chủ
          </button>
          <span style={{ fontSize: 16, fontWeight: 800, flex: 1 }}>{TIEU_DE[kieu]}</span>
          {!het && (
            <span style={{ fontSize: 14, fontWeight: 800, color: C.muted }}>
              {i + 1}/{hang.length}
            </span>
          )}
        </div>
        <div style={{ height: 8, background: C.track, borderRadius: 99, overflow: 'hidden', marginBottom: 14 }}>
          <div
            style={{
              width: (hang.length ? (Math.min(i, hang.length) / hang.length) * 100 : 100) + '%',
              height: '100%',
              background: 'linear-gradient(90deg,#e8a93c,#c94f38)',
              transition: 'width .3s',
            }}
          />
        </div>

        {het ? (
          <div
            style={{
              background: C.card,
              border: `3px solid ${C.ink}`,
              borderRadius: 24,
              boxShadow: shadow(6),
              padding: '28px 20px',
              textAlign: 'center',
              animation: 'pop .4s ease',
            }}
          >
            <div style={{ fontSize: 44 }}>🎉</div>
            <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0' }}>
              {hang.length ? 'Xong phần thẻ!' : 'Hôm nay không còn thẻ nào'}
            </div>
            {hang.length > 0 && (
              <div style={{ fontSize: 15, fontWeight: 700, color: C.body, lineHeight: 1.6 }}>
                {dem.nho > 0 && <>Nhớ {dem.nho} · </>}
                {dem.quen > 0 && <>Quên {dem.quen} · </>}
                {dem.hoc > 0 && <>Học mới {dem.hoc} · </>}
                {dem.biet > 0 && <>Đã biết {dem.biet} · </>}
                Từ quên sẽ quay lại vào ngày mai.
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
              <button className="lift lift-4" onClick={engine.goHome} style={{ ...bigBtn(C.ink, C.soft), flex: '0 1 auto', padding: '12px 22px' }}>
                Về trang chủ
              </button>
              {conThem > 0 && (
                <button
                  onClick={() => {
                    engine.lichKieu = 'them';
                    setHang(hangThe(st, ngay, 'them'));
                    setI(0);
                  }}
                  style={{ ...bigBtn(C.card, C.ink), flex: '0 1 auto', padding: '12px 22px' }}
                >
                  Ôn thêm {conThem} thẻ
                </button>
              )}
            </div>
          </div>
        ) : the ? (
          <div
            key={entry + i}
            style={{
              background: C.card,
              border: `3px solid ${C.ink}`,
              borderRadius: 24,
              boxShadow: shadow(6),
              padding: 'clamp(16px, 5vw, 28px) clamp(14px, 4vw, 24px)',
              textAlign: 'center',
              animation: 'fadeup .25s ease',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: '#fff',
                  background: laMoi ? C.red : lai ? C.purple : C.blue,
                  borderRadius: 99,
                  padding: '2px 10px',
                }}
              >
                {laMoi ? 'Từ mới' : lai ? 'Xem lại' : 'Ôn lại'}
              </span>
              <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, border: `1.5px solid ${C.edge}`, borderRadius: 99, padding: '1px 10px' }}>
                {nhan(the.lv)}
              </span>
            </div>

            <div
              style={{
                fontFamily: F.han,
                fontSize: the.h.length > 3 ? 'clamp(40px, 12vw, 60px)' : 'clamp(52px, 16vw, 78px)',
                fontWeight: 700,
                margin: '14px 0 6px',
                lineHeight: 1.15,
              }}
            >
              {the.h}
            </div>

            {!lat ? (
              <button
                className="lift lift-4"
                onClick={latThe}
                style={{ ...bigBtn(C.soft, C.ink), width: '100%', marginTop: 14 }}
              >
                Lật thẻ
              </button>
            ) : (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, color: C.red }}>
                  {the.p}{' '}
                  <button
                    onClick={() => engine.say(the.h)}
                    aria-label="Nghe từ"
                    style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', padding: 0 }}
                  >
                    🔊
                  </button>
                </div>
                <div style={{ fontSize: 19, fontWeight: 800, margin: '4px 0 12px' }}>{the.vi}</div>
                <div
                  style={{
                    background: C.soft,
                    border: `2px solid ${C.line}`,
                    borderRadius: 14,
                    padding: '10px 12px',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontFamily: F.han, fontSize: 19, lineHeight: 1.5 }}>
                    {the.ex}{' '}
                    <button
                      onClick={() => engine.say(the.ex)}
                      aria-label="Nghe câu ví dụ"
                      style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', padding: 0 }}
                    >
                      🔊
                    </button>
                  </div>
                  <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>{the.exP}</div>
                  <div style={{ fontSize: 14, color: C.body, fontWeight: 700, marginTop: 2 }}>{the.exVi}</div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                  {traiKq && (
                    <button className="lift lift-4" onClick={() => cham(traiKq)} style={bigBtn(C.card, C.ink)}>
                      {NHAN[traiKq]}
                    </button>
                  )}
                  <button className="lift lift-4" onClick={() => cham(phaiKq)} style={bigBtn(C.ink, C.soft)}>
                    {NHAN[phaiKq]}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}

        <p style={{ fontSize: 11.5, color: C.muted2, fontWeight: 600, textAlign: 'center', marginTop: 16, lineHeight: 1.5 }}>
          Mỗi thẻ tự hẹn ngày ôn theo trí nhớ của nó (FSRS). Phím: Space lật thẻ · 1 / 2 chọn.
          <br />
          Bảng từ HSK 3.0: bộ dữ liệu{' '}
          <a href="https://github.com/itsyujay/hsk3-vocabulary" target="_blank" rel="noreferrer">
            itsyujay/hsk3-vocabulary
          </a>{' '}
          (CC BY 4.0); nghĩa và câu dịch tiếng Việt do HSK Quest soạn.
        </p>
      </div>
    </div>
  );
}
