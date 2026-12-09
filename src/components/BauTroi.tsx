import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { Den } from '../engine/den';
import { F } from '../theme';

/**
 * Bầu trời đèn lồng: 842 từ HSK 3.0 xếp theo xoắn ốc góc vàng (137,5°) theo đúng thứ tự
 * học — từ học trước nằm ở lõi, bầu trời sáng dần ra ngoài.
 *
 * Độ sáng một đèn = khả năng còn nhớ từ đó lúc này (FSRS). Đèn tới hạn chập chờn.
 * Camera tự lùi theo số đèn đã thắp: ít đèn thì phóng to và ghi chữ Hán dưới mỗi đèn,
 * nhiều đèn thì thu nhỏ thành dải ngân hà.
 */

const GOC_VANG = Math.PI * (3 - Math.sqrt(5));

/** Màu theo độ sáng: than hồng → hổ phách → vàng trắng. */
function mau(R: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [0, [140, 52, 30]],
    [0.7, [214, 104, 46]],
    [0.85, [242, 165, 65]],
    [1, [255, 227, 163]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [r1, c1] = stops[i];
    if (R <= r1) {
      const [r0, c0] = stops[i - 1];
      const k = (R - r0) / (r1 - r0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as [number, number, number];
    }
  }
  return stops[stops.length - 1][1];
}

/** Sprite quầng sáng dựng sẵn theo 12 nấc màu — tô gradient từng đèn mỗi khung là quá nặng. */
function dungQuang(): HTMLCanvasElement[] {
  return Array.from({ length: 12 }, (_, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const [r, gg, b] = mau(i / 11);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${gg},${b},0.9)`);
    grad.addColorStop(0.25, `rgba(${r},${gg},${b},0.35)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  });
}

interface Diem {
  x: number;
  y: number;
  den: Den;
  pha: number;
}

export function BauTroi({ dens, cao = 460, sang }: { dens: Den[]; cao?: number; sang?: ReadonlySet<string> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<{ d: Den; x: number; y: number } | null>(null);
  const diemRef = useRef<Diem[]>([]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const soSang = useMemo(() => dens.filter((d) => d.R !== null).length, [dens]);
  // Khung nhìn ôm vừa phần đã thắp cộng một vành đèn chưa thắp phía ngoài.
  const nhin = Math.min(dens.length, Math.max(60, Math.round(soSang * 1.6 + 40)));

  const diem = useMemo((): Diem[] => {
    const cx = w / 2;
    const cy = cao / 2;
    const rx = w / 2 - 28;
    const ry = cao / 2 - 28;
    return dens.map((den, i) => {
      const r = Math.sqrt((i + 0.5) / nhin);
      const a = i * GOC_VANG;
      return { x: cx + rx * r * Math.cos(a), y: cy + ry * r * Math.sin(a), den, pha: (i * 2.399) % (Math.PI * 2) };
    });
  }, [dens, w, cao, nhin]);
  diemRef.current = diem;

  // Khoảng cách giữa hai đèn kề nhau ở rìa khung nhìn — đủ rộng thì ghi chữ.
  const ghiChu = Math.min(w, cao) / 2 / Math.sqrt(nhin) > 24;

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(cao * dpr);
    const g = c.getContext('2d')!;
    const quang = dungQuang();
    let raf = 0;

    const ve = (ms: number) => {
      const t = ms / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = g.createRadialGradient(w / 2, cao / 2, 0, w / 2, cao / 2, Math.max(w, cao) / 1.4);
      bg.addColorStop(0, '#1a2040');
      bg.addColorStop(1, '#080a16');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, cao);

      for (const p of diemRef.current) {
        if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > cao + 20) continue;
        // Trôi nhẹ như đèn thả trên trời — biên độ nhỏ để chuột vẫn bắt trúng.
        const x = p.x + Math.sin(t * 0.35 + p.pha) * 1.6;
        const y = p.y + Math.cos(t * 0.28 + p.pha * 1.3) * 1.6 - Math.sin(t * 0.5 + p.pha) * 0.8;
        const R = p.den.R;
        if (R === null) {
          g.globalAlpha = 0.22;
          g.fillStyle = '#c9c2b0';
          g.beginPath();
          g.arc(x, y, ghiChu ? 1.6 : 1.1, 0, Math.PI * 2);
          g.fill();
          continue;
        }
        const nhay = p.den.toiHan ? 0.55 + 0.45 * Math.abs(Math.sin(t * 2.6 + p.pha)) : 1;
        const vuaThap = sang?.has(p.den.the.id);
        const RR = vuaThap ? 1 : R;
        const size = (ghiChu ? 30 : 16) * (0.45 + 0.75 * RR) * (vuaThap ? 1 + 0.15 * Math.sin(t * 4 + p.pha) : 1);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = (0.3 + 0.7 * RR) * nhay;
        g.drawImage(quang[Math.round(RR * 11)], x - size, y - size, size * 2, size * 2);
        g.globalCompositeOperation = 'source-over';
        // Thân đèn: hình bầu dục hơi cao.
        const [r, gg, b] = mau(RR);
        g.globalAlpha = (0.55 + 0.45 * RR) * nhay;
        g.fillStyle = `rgb(${r},${gg},${b})`;
        g.beginPath();
        const k = ghiChu ? 4.2 : 2.2;
        g.ellipse(x, y, k * 0.8, k, 0, 0, Math.PI * 2);
        g.fill();
        if (ghiChu) {
          g.globalAlpha = 0.45 + 0.5 * RR;
          g.fillStyle = '#f6ead2';
          g.font = `600 12px ${F.han}`;
          g.textAlign = 'center';
          g.fillText(p.den.the.h, x, y + 20);
        }
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(ve);
    };
    raf = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(raf);
  }, [w, cao, ghiChu, sang]);

  const onMove = (e: MouseEvent) => {
    const rect = cv.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: Diem | null = null;
    let bd = ghiChu ? 22 : 12;
    for (const p of diemRef.current) {
      const d = Math.hypot(p.x - mx, p.y - my);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    setHover(best ? { d: best.den, x: best.x, y: best.y } : null);
  };

  return (
    <div ref={wrap} style={{ position: 'relative', width: '100%' }}>
      <canvas
        ref={cv}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        style={{ width: '100%', height: cao, display: 'block', borderRadius: 20, cursor: hover ? 'help' : 'default' }}
      />
      {hover && (
        <div
          style={{
            position: 'absolute',
            left: Math.min(w - 190, Math.max(0, hover.x + 14)),
            top: Math.max(0, hover.y - 20),
            width: 180,
            background: 'rgba(14,18,38,.94)',
            border: '1.5px solid #f2a541',
            borderRadius: 12,
            padding: '8px 10px',
            color: '#f6ead2',
            pointerEvents: 'none',
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1.4,
          }}
        >
          <div style={{ fontFamily: F.han, fontSize: 22 }}>{hover.d.the.h}</div>
          {hover.d.R === null ? (
            <div style={{ color: '#a3a0b8' }}>Chưa thắp — từ chưa học</div>
          ) : (
            <>
              <div style={{ color: '#f2a541', fontFamily: F.py }}>{hover.d.the.p}</div>
              <div>{hover.d.the.vi}</div>
              <div style={{ color: hover.d.toiHan ? '#ff8a6a' : '#b8e0a8', marginTop: 2 }}>
                Còn nhớ ~{Math.round(hover.d.R * 100)}%{hover.d.toiHan ? ' · tới lúc thắp lại' : ''}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
