import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LEVEL_OF } from '../data';
import { downloadBackup, restoreBackup } from '../engine/backupFile';
import {
  LICH,
  TEN_THU,
  dm,
  giaiDoanHienTai,
  homNay,
  kieuNgay,
  linkTim,
  loadLich,
  moiDaMo,
  onHomNay,
  prepHomNay,
  saveLich,
  streak,
  thu,
  tienDoKhoa,
  tongDiem,
  tuDaThuoc,
  tuMoiNgay,
  vuiHomNay,
  type Bai,
  type LichState,
} from '../engine/lichOn';
import { useEngine, useGameState } from '../engine/useEngine';
import { C, F, shadow } from '../theme';

const btn = (bg: string, color: string, big = false): CSSProperties => ({
  background: bg,
  color,
  border: `2px solid ${C.ink}`,
  borderRadius: 12,
  padding: big ? '12px 18px' : '8px 14px',
  fontSize: big ? 16 : 13.5,
  fontWeight: 800,
  cursor: 'pointer',
  fontFamily: F.ui,
  lineHeight: 1.25,
});

const linkBtn: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: C.muted,
  fontSize: 12,
  fontWeight: 700,
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: F.ui,
};

const small: CSSProperties = { fontSize: 12.5, color: C.muted2, fontWeight: 600, lineHeight: 1.5 };

function Bar({ pct, color = C.green }: { pct: number; color?: string }) {
  return (
    <div style={{ height: 8, background: C.track, borderRadius: 99, overflow: 'hidden', marginTop: 4 }}>
      <div style={{ width: Math.min(100, pct) + '%', height: '100%', background: color, transition: 'width .3s' }} />
    </div>
  );
}

function Tile({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div
      style={{
        flex: '1 1 0',
        minWidth: 0,
        background: C.soft,
        border: `2px solid ${C.ink}`,
        borderRadius: 14,
        padding: '6px 4px',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 20, fontWeight: 800, color, lineHeight: 1.2 }}>{value}</div>
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 800,
          color: C.muted,
          textTransform: 'uppercase',
          letterSpacing: '.03em',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </div>
    </div>
  );
}

/** Một bước trong ngày. Xong thì viền xanh, chưa xong thì viền mực. */
function Buoc({
  so,
  tieuDe,
  phut,
  xong,
  phu,
  children,
}: {
  so: string;
  tieuDe: string;
  phut: string;
  xong: boolean;
  phu?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        border: `2px solid ${xong ? C.green : C.ink}`,
        background: xong ? C.okBg : C.card,
        borderRadius: 16,
        padding: '12px 14px',
        marginTop: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 16, fontWeight: 800, color: xong ? C.okInk : C.ink }}>
          {xong ? '✅' : so} {tieuDe}
        </span>
        <span style={{ fontSize: 12, fontWeight: 800, color: C.muted }}>~{phut}</span>
        {phu && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: C.muted,
              border: `1.5px solid ${C.edge}`,
              borderRadius: 99,
              padding: '0 8px',
            }}
          >
            {phu}
          </span>
        )}
      </div>
      <div style={{ marginTop: 6 }}>{children}</div>
    </div>
  );
}

function Mo({ tieuDe, children }: { tieuDe: string; children: ReactNode }) {
  return (
    <details style={{ marginTop: 10, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
      <summary style={{ fontSize: 14, fontWeight: 800, color: C.body, cursor: 'pointer', padding: '4px 0' }}>
        {tieuDe}
      </summary>
      <div style={{ marginTop: 6 }}>{children}</div>
    </details>
  );
}

/**
 * "Hôm nay học gì" — đứng đầu trang chủ, chỗ thẻ đếm ngược ngày thi cũ.
 *
 * Không có ngày thi, không đếm ngược, không câu nào kiểu "bạn đang chậm": lộ trình
 * là hàng đợi tự dời (xem `lichOn.ts`), nên thẻ chỉ cần trả lời đúng một câu — hôm nay
 * làm gì, khoảng bao lâu.
 */
export function HomNay() {
  const engine = useEngine();
  useGameState();
  const [st, setSt] = useState<LichState>(loadLich);
  const [them, setThem] = useState(0);
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const ngay = homNay();
  const up = (n: LichState) => {
    saveLich(n);
    setSt(n);
  };

  const kieu = kieuNgay(ngay);
  const gd = giaiDoanHienTai(st, ngay);
  const on = onHomNay(st, ngay);
  const prep = prepHomNay(st, ngay, LICH, them);
  const vui = vuiHomNay(ngay);
  const sk = streak(st, ngay);
  const diem = tongDiem(st);
  const xongNgay = ngay in st.ngay;
  const laCN = thu(ngay) === 0 && kieu !== 'tet';
  const daThuThach = ngay in st.cn;
  const moc = LICH.mocThuong.find((m) => m > diem);
  const tu = tuDaThuoc(st, engine.srs, LEVEL_OF);
  const khoa = tienDoKhoa(st);
  const cheDo = prep.cheDo;

  const prepXong = !!prep.nghi || prep.daXong.length > 0 || !!prep.dang;
  const laTuMoi = vui.mon.loai === 'tu-moi' && kieu !== 'tet';
  const vuiXong = !!st.vui[ngay] || (laTuMoi && moiDaMo(st, ngay) >= tuMoiNgay(ngay, true));

  const tickBai = (b: Bai) => up({ ...st, bai: { ...st.bai, [b.id]: ngay } });
  const boTickBai = (b: Bai) => {
    const bai = { ...st.bai };
    delete bai[b.id];
    up({ ...st, bai });
  };
  const lamTiep = (b: Bai) => up({ ...st, dang: { ...st.dang, [ngay]: b.id } });
  const boLamTiep = () => {
    const dang = { ...st.dang };
    delete dang[ngay];
    up({ ...st, dang });
  };
  const toggleVui = () => {
    const v = { ...st.vui };
    if (v[ngay]) delete v[ngay];
    else v[ngay] = 1;
    up({ ...st, vui: v });
  };
  const xongHomNay = () => {
    up({ ...st, ngay: { ...st.ngay, [ngay]: LICH.diem.moiNgay } });
    engine.burst(80);
  };
  const boXong = () => {
    const n = { ...st.ngay };
    delete n[ngay];
    up({ ...st, ngay: n });
  };
  const xongThuThach = () => {
    up({ ...st, cn: { ...st.cn, [ngay]: LICH.diem.thuThachChuNhat }, vui: { ...st.vui, [ngay]: 1 } });
    engine.burst(60);
  };
  const boThuThach = () => {
    const cn = { ...st.cn };
    delete cn[ngay];
    up({ ...st, cn });
  };

  const tuHoc = (b: Bai) => LICH.khoa.find((k) => k.id === b.khoa)?.tuHoc;

  return (
    <section
      style={{
        textAlign: 'left',
        background: C.card,
        border: `3px solid ${C.ink}`,
        borderRadius: 20,
        boxShadow: shadow(5),
        padding: 'clamp(12px, 3.5vw, 18px)',
        marginBottom: 18,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>📅 Hôm nay học gì</h2>
        <span style={{ fontSize: 14, fontWeight: 800, color: C.muted }}>
          {TEN_THU[thu(ngay)]} · {dm(ngay)}
        </span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.body, marginTop: 4, lineHeight: 1.5 }}>
        {kieu === 'thuong' ? 'Khoảng' : cheDo.ten + ' ·'} {cheDo.phut} phút hôm nay. Không cần vội — mỗi
        ngày một chút là đủ.
      </div>

      <div style={{ display: 'flex', gap: 6, margin: '12px 0 4px' }}>
        <Tile value={`🔥 ${sk.hienTai}`} label="Streak" color={C.red} />
        <Tile value={String(sk.daiNhat)} label="Dài nhất" color={C.blue} />
        <Tile value={String(diem)} label="Điểm" color={C.gold} />
        <Tile value={moc ? String(moc - diem) : '🏆'} label={moc ? `tới ${moc}` : 'Đủ 4 mốc'} color={C.green} />
      </div>

      {/* ① Ôn lại */}
      <Buoc so="①" tieuDe="Ôn lại flashcard" phut="5 phút" xong={on.xong}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: C.body, lineHeight: 1.5 }}>
          {on.denHan + on.moiCon > 0 ? (
            <>
              {on.denHan > 0 && <b>{on.denHan} thẻ tới hạn ôn</b>}
              {on.denHan > 0 && on.moiCon > 0 && ' · '}
              {on.moiCon > 0 && <b>{on.moiCon} từ mới HSK 3.0</b>}. Mỗi từ được hẹn ôn đúng lúc bạn sắp quên nó.
              Lật thẻ, hoặc thắp đèn: tự gõ pinyin / chữ Hán thay vì lật.
            </>
          ) : (
            'Xong phần ôn hôm nay. Mai có thẻ mới.'
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
          {on.denHan + on.moiCon > 0 && (
            <button className="lift lift-4" onClick={() => engine.openDen('on')} style={btn('#1d2550', '#ffe3a3')}>
              🏮 Thắp đèn (tự gõ) →
            </button>
          )}
          {on.denHan + on.moiCon > 0 && (
            <button className="lift lift-4" onClick={() => engine.openLich('on')} style={btn(C.ink, C.soft)}>
              Lật thẻ →
            </button>
          )}
          {on.denHan + on.moiCon === 0 && (
            <button onClick={() => engine.openDen('on')} style={btn(C.card, C.ink)}>
              🏮 Luyện thêm bằng Đèn Lồng (tự gõ) →
            </button>
          )}
          {on.deMai > 0 && (
            <button onClick={() => engine.openLich('them')} style={btn(C.card, C.ink)}>
              Ôn thêm {on.deMai} thẻ (không bắt buộc)
            </button>
          )}
        </div>
      </Buoc>

      {/* ② Bài PREP */}
      {prep.nghi === 'tet' ? (
        <Buoc so="②" tieuDe="Nghỉ PREP dịp Tết 🧧" phut="0 phút" xong>
          <div style={small}>Không học bài mới trên PREP tới hết {dm(LICH.cheDo.tet.den ?? ngay)}. Chỉ ôn thẻ và xem một video.</div>
        </Buoc>
      ) : (
        <Buoc
          so="②"
          tieuDe={prep.lam[0] && tuHoc(prep.lam[0]) ? 'Tự học' : 'Bài PREP'}
          phut={`${cheDo.phutPrep ?? 15} phút`}
          xong={prepXong && !prep.lam.length}
          phu={cheDo.chiMotMuc ? 'chỉ 1 mục' : undefined}
        >
          {prep.daXong.map((b) => (
            <div key={b.id} style={{ fontSize: 13.5, fontWeight: 700, color: C.okInk, margin: '2px 0' }}>
              ✅ {b.ten}{' '}
              <button onClick={() => boTickBai(b)} style={linkBtn}>
                bỏ tick
              </button>
            </div>
          ))}
          {prep.dang && !prep.lam.length && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.body, margin: '2px 0' }}>
              ⏸ {prep.dang.ten}: hôm nay làm được một phần, mai làm tiếp.{' '}
              <button onClick={boLamTiep} style={linkBtn}>
                bỏ
              </button>
            </div>
          )}
          {prep.lam.map((b) => (
            <div key={b.id} style={{ padding: '6px 0', borderTop: prep.daXong.length ? `1px solid ${C.line}` : undefined }}>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{b.ten}</div>
              {b.chiTiet && <div style={{ ...small, color: C.body }}>{b.chiTiet}</div>}
              {cheDo.chiMotMuc && (
                <div style={small}>Tuần thi TOEIC: chỉ cần làm 1 mục còn thiếu của bài này.</div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                {cheDo.chiMotMuc ? (
                  <>
                    <button className="lift lift-4" onClick={() => lamTiep(b)} style={btn(C.ink, C.soft)}>
                      ✅ Xong 1 mục hôm nay
                    </button>
                    <button onClick={() => tickBai(b)} style={btn(C.card, C.ink)}>
                      Bài này xong hẳn rồi
                    </button>
                  </>
                ) : (
                  <>
                    <button className="lift lift-4" onClick={() => tickBai(b)} style={btn(C.ink, C.soft)}>
                      ✅ Đã xong
                    </button>
                    <button onClick={() => lamTiep(b)} style={btn(C.card, C.ink)}>
                      ⏸ Làm một phần, mai làm tiếp
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {prep.nghi === 'gioi-han' && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.body, lineHeight: 1.5 }}>
              Tuần này đã đủ số bài rồi. Hôm nay ôn từ vựng thay cho bài mới.
              <div style={{ marginTop: 6 }}>
                <button className="lift lift-4" onClick={engine.startSession} style={btn(C.ink, C.soft)}>
                  Ôn 1 phiên trong HSK Quest →
                </button>
              </div>
            </div>
          )}
          {prep.nghi === 'het' && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.okInk }}>
              🎉 Bạn đã đi hết lộ trình. Muốn thêm bài thì thêm vào <code>lich-on.json</code>.
            </div>
          )}
          {!prep.nghi && !prep.lam.length && (
            <button onClick={() => setThem(them + 1)} style={{ ...linkBtn, marginTop: 6 }}>
              Còn sức? Làm thêm bài kế tiếp
            </button>
          )}
        </Buoc>
      )}

      {/* ③ Món vui */}
      <Buoc
        so="③"
        tieuDe={`Món vui · ${vui.mon.ten}`}
        phut={`${vui.mon.phut} phút`}
        xong={vuiXong}
        phu={vui.tuyChon ? 'tuỳ chọn' : undefined}
      >
        <div style={{ fontSize: 13.5, fontWeight: 600, color: C.body, lineHeight: 1.5 }}>{vui.mon.cachLam}</div>
        {vui.chon && (
          <div style={{ marginTop: 6, fontSize: 14, fontWeight: 800 }}>
            Gợi ý tuần này:{' '}
            <a href={linkTim(vui.chon)} target="_blank" rel="noreferrer">
              {vui.chon.ten} ↗
            </a>
          </div>
        )}
        {vui.mon.goiY && vui.mon.goiY.length > 1 && (
          <div style={{ ...small, marginTop: 4 }}>
            Hoặc:{' '}
            {vui.mon.goiY
              .filter((g) => g !== vui.chon)
              .map((g, i) => (
                <span key={g.ten}>
                  {i > 0 && ' · '}
                  <a href={linkTim(g)} target="_blank" rel="noreferrer">
                    {g.ten}
                  </a>
                </span>
              ))}
          </div>
        )}
        {vui.thuThach && (
          <div
            style={{
              marginTop: 8,
              background: C.soft,
              border: `2px dashed ${C.ochre}`,
              borderRadius: 12,
              padding: '8px 12px',
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 800 }}>🎤 {vui.thuThach.de}</div>
            <div style={{ fontFamily: F.han, fontSize: 18, margin: '4px 0', color: C.red }}>{vui.thuThach.khung}</div>
            <div style={small}>{vui.thuThach.goiY}</div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
          {laTuMoi && !vuiXong && (
            <button className="lift lift-4" onClick={() => engine.openLich('moi')} style={btn(C.ink, C.soft)}>
              Học {vui.mon.soTu} từ mới →
            </button>
          )}
          {laCN &&
            (daThuThach ? (
              <span style={{ fontSize: 13.5, fontWeight: 800, color: C.okInk }}>
                ✅ Đã làm thử thách · +{LICH.diem.thuThachChuNhat} điểm{' '}
                <button onClick={boThuThach} style={linkBtn}>
                  bỏ
                </button>
              </span>
            ) : (
              <button className="lift lift-4" onClick={xongThuThach} style={btn(C.ochre, C.ink)}>
                ✅ Đã làm thử thách (+{LICH.diem.thuThachChuNhat} điểm)
              </button>
            ))}
          {!laTuMoi && !laCN && (
            <button onClick={toggleVui} style={btn(vuiXong ? C.okBg : C.card, vuiXong ? C.okInk : C.ink)}>
              {vuiXong ? '✅ Đã xong món vui' : 'Xong món vui'}
            </button>
          )}
        </div>
      </Buoc>

      <div style={{ marginTop: 14, textAlign: 'center' }}>
        {xongNgay ? (
          <div style={{ fontSize: 16, fontWeight: 800, color: C.okInk }}>
            🎉 Hôm nay xong rồi · +{st.ngay[ngay]} điểm{' '}
            <button onClick={boXong} style={linkBtn}>
              bỏ đánh dấu
            </button>
          </div>
        ) : (
          <button
            className="lift lift-5"
            onClick={xongHomNay}
            style={{
              ...btn(on.xong && prepXong && vuiXong ? C.green : C.ink, '#fff', true),
              border: `3px solid ${C.ink}`,
              boxShadow: shadow(4),
              width: '100%',
              maxWidth: 380,
            }}
          >
            ✅ Xong hôm nay (+{LICH.diem.moiNgay} điểm)
          </button>
        )}
      </div>

      <Mo tieuDe="📈 Tiến độ các khoá và số từ đã thuộc">
        <div style={{ fontSize: 13, fontWeight: 800, color: C.body }}>
          Từ đã thuộc (chuẩn HSK 3.0)
        </div>
        {(
          [
            ['HSK 3', tu.hsk3, LICH.mucTieuTu.hsk3],
            ['HSK 4', tu.hsk4, LICH.mucTieuTu.hsk4],
          ] as const
        ).map(([ten, n, tong]) => (
          <div key={ten} style={{ margin: '6px 0' }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {ten}: <b>{n}</b> / {tong.toLocaleString('vi-VN')} từ
            </div>
            <Bar pct={(n / tong) * 100} color={C.blue} />
          </div>
        ))}
        <div style={small}>
          Tính cả từ đã thuộc ở các chế độ ôn của HSK Quest
          {LICH.hsk2CuDaThuoc ? ' và từ HSK 1–2 (bài kiểm tra cuối khoá HSK 2 được 97 điểm)' : ''}.
        </div>
        <div style={{ fontSize: 13, fontWeight: 800, color: C.body, marginTop: 10 }}>Khoá PREP</div>
        {khoa.map((k) => (
          <div key={k.khoa.id} style={{ margin: '6px 0' }}>
            <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 160 }}>{k.khoa.ten}</span>
              <span style={{ color: C.muted }}>
                {k.xong}/{k.khoa.tong} {k.khoa.donVi} · {k.pct}%
              </span>
            </div>
            <Bar pct={k.pct} />
          </div>
        ))}
      </Mo>

      <Mo tieuDe="🎁 Mốc thưởng">
        <div style={small}>Tự đặt phần thưởng cho mỗi mốc. Mỗi ngày xong +{LICH.diem.moiNgay}, thử thách Chủ nhật +{LICH.diem.thuThachChuNhat}.</div>
        {LICH.mocThuong.map((m) => (
          <div key={m} style={{ margin: '8px 0' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 800, minWidth: 92, color: diem >= m ? C.okInk : C.ink }}>
                {diem >= m ? '🏆' : '🎯'} {m.toLocaleString('vi-VN')}
              </span>
              <input
                value={st.thuong[m] ?? ''}
                onChange={(e) => up({ ...st, thuong: { ...st.thuong, [m]: e.target.value } })}
                placeholder="Phần thưởng của bạn…"
                aria-label={`Phần thưởng mốc ${m} điểm`}
                style={{
                  flex: 1,
                  minWidth: 150,
                  fontFamily: F.ui,
                  fontSize: 14,
                  fontWeight: 700,
                  padding: '6px 10px',
                  borderRadius: 10,
                  border: `2px solid ${C.edge}`,
                  background: C.card,
                  color: C.ink,
                }}
              />
            </div>
            <Bar pct={(diem / m) * 100} color={C.ochre} />
          </div>
        ))}
      </Mo>

      <Mo tieuDe="🗺️ Lộ trình tới lúc đi du học">
        <div style={small}>
          Ngày tháng chỉ là nhịp gợi ý, không phải hạn chót. Học nhanh hay chậm, bài chưa xong tự dời sang hôm
          sau.
        </div>
        {LICH.loTrinh.map((g) => (
          <div
            key={g.id}
            style={{
              margin: '8px 0',
              padding: '6px 10px',
              borderLeft: `4px solid ${g.id === gd.id ? C.red : C.line}`,
              background: g.id === gd.id ? C.soft : 'transparent',
              borderRadius: 6,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 800, color: g.id === gd.id ? C.ink : C.body }}>
              {g.id === gd.id ? '👉 ' : ''}
              {g.ten} <span style={{ color: C.muted, fontWeight: 700 }}>· {dm(g.tu)} – {dm(g.den)}</span>
            </div>
            <div style={{ ...small, color: g.id === gd.id ? C.body : C.muted2 }}>{g.noiDung}</div>
          </div>
        ))}
      </Mo>

      <Mo tieuDe="💾 Sao lưu tiến độ">
        <div style={small}>
          Tiến độ, streak và điểm chỉ nằm trong trình duyệt này. Thỉnh thoảng tải tệp sao lưu về, đổi máy thì nạp
          lại.
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <button onClick={() => setMsg(downloadBackup())} style={btn(C.green, '#fff')}>
            ⬇️ Tải tệp sao lưu
          </button>
          <button onClick={() => file.current?.click()} style={btn(C.card, C.ink)}>
            ⬆️ Nạp tệp sao lưu
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const res = await restoreBackup(f);
              setMsg(res.msg);
              if (res.ok) {
                engine.init();
                setSt(loadLich());
              }
            }}
          />
        </div>
        {msg && <div style={{ ...small, color: C.body, marginTop: 6 }}>{msg}</div>}
      </Mo>
    </section>
  );
}
