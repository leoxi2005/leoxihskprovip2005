/**
 * Vẽ hình minh hoạ cho một từ từ dòng mô tả trong `data/hinh.ts` — emoji và sơ đồ SVG,
 * không có file ảnh nào. Khung 320 × 200, co giãn theo bề ngang.
 */
import type { ReactNode } from 'react';
import { HINH } from '../data/hinh';
import { C } from '../theme';

const W = 320;
const H = 200;
const EMOJI = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const VANG = '#f2a541';
const MUI_TEN = '#e0553d';
const NEN = ['#fdf3dc', '#e6f0fa', '#e8f5e3', '#fde8e1', '#efe9fb'];

const laEmoji = (s: string) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s);

function bam(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// -- mảnh ghép -------------------------------------------------------------------------

function E({ x, y, s, c, lat }: { x: number; y: number; s: number; c: string; lat?: boolean }) {
  return (
    <text
      x={0}
      y={0}
      fontSize={s}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily={EMOJI}
      transform={`translate(${x} ${y})${lat ? ' scale(-1 1)' : ''}`}
    >
      {c}
    </text>
  );
}

function Chu({ x, y, s, c, mau = C.ink }: { x: number; y: number; s: number; c: string; mau?: string }) {
  return (
    <text x={x} y={y} fontSize={s} fontWeight={800} textAnchor="middle" dominantBaseline="central" fill={mau} fontFamily="system-ui,-apple-system,sans-serif">
      {c}
    </text>
  );
}

/** Mũi tên thẳng, hoặc cong khi có điểm uốn `q`. */
function MuiTen({ a, b, q }: { a: [number, number]; b: [number, number]; q?: [number, number] }) {
  const tu = q ?? a;
  const ang = Math.atan2(b[1] - tu[1], b[0] - tu[0]);
  const d = 14;
  const p1 = [b[0] - d * Math.cos(ang - 0.45), b[1] - d * Math.sin(ang - 0.45)];
  const p2 = [b[0] - d * Math.cos(ang + 0.45), b[1] - d * Math.sin(ang + 0.45)];
  const path = q ? `M${a[0]},${a[1]} Q${q[0]},${q[1]} ${b[0]},${b[1]}` : `M${a[0]},${a[1]} L${b[0]},${b[1]}`;
  return (
    <g>
      <path d={path} stroke={MUI_TEN} strokeWidth={5} fill="none" strokeLinecap="round" />
      <polygon points={`${b[0]},${b[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`} fill={MUI_TEN} />
    </g>
  );
}

/** Người nói — vòng vàng nét đứt để biết "mình" đứng đâu. */
function Minh({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={31} fill="#fff7e0" stroke={VANG} strokeWidth={3} strokeDasharray="6 4" />
      <E x={x} y={y} s={44} c="🙋" />
    </g>
  );
}

/** Vầng sáng sau vật được hỏi tới. */
const Sang = ({ x, y, r = 30 }: { x: number; y: number; r?: number }) => (
  <circle cx={x} cy={y} r={r} fill={VANG} opacity={0.38} stroke={VANG} strokeWidth={3} />
);

const Dat = () => <line x1={8} y1={176} x2={W - 8} y2={176} stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.5} />;

const ChuThich = () => (
  <text x={12} y={H - 10} fontSize={12} fontWeight={700} fill={C.muted} fontFamily="system-ui,-apple-system,sans-serif">
    🙋 = mình (người nói)
  </text>
);

// -- sơ đồ -----------------------------------------------------------------------------

function SoDoDi({ huong, ve }: { huong: string; ve: string }) {
  const lai = ve === 'lai';
  const nodes: ReactNode[] = [];
  if (huong === 'len' || huong === 'xuong') {
    const bac = 'M8,176 L88,176 L88,152 L136,152 L136,128 L184,128 L184,104 L232,104 L232,80 L312,80';
    nodes.push(<path key="b" d={bac} stroke={C.ink} strokeWidth={3} fill="none" strokeLinejoin="round" />);
    const len = huong === 'len';
    // lên mà "lai" thì mình ở trên; xuống mà "lai" thì mình ở dưới.
    const minhTren = len === lai;
    if (minhTren) {
      nodes.push(<Minh key="m" x={280} y={52} />);
      nodes.push(len ? <E key="n" x={55} y={152} s={50} c="🚶" lat /> : <E key="n" x={230} y={58} s={50} c="🚶" />);
      nodes.push(len ? <MuiTen key="a" a={[88, 128]} b={[240, 58]} /> : <MuiTen key="a" a={[205, 78]} b={[70, 150]} />);
    } else {
      nodes.push(<Minh key="m" x={40} y={148} />);
      nodes.push(len ? <E key="n" x={110} y={128} s={50} c="🚶" lat /> : <E key="n" x={270} y={56} s={50} c="🚶" />);
      nodes.push(len ? <MuiTen key="a" a={[138, 104]} b={[262, 56]} /> : <MuiTen key="a" a={[240, 66]} b={[95, 138]} />);
    }
  } else if (huong === 'vao' || huong === 'ra') {
    nodes.push(
      <g key="nha" stroke={C.ink} strokeWidth={3} fill="none" strokeLinejoin="round">
        <rect x={180} y={86} width={122} height={90} fill="#fff" stroke="none" opacity={0.7} />
        <path d="M168,88 L241,40 L314,88" />
        <path d="M180,120 L180,86 L302,86 L302,176" />
        <path d="M180,120 L160,128" />
      </g>,
    );
    const vao = huong === 'vao';
    // vào + lai: mình ở trong; ra + lai: mình ở ngoài.
    const minhTrong = vao === lai;
    if (minhTrong) {
      nodes.push(<Minh key="m" x={268} y={146} />);
      nodes.push(vao ? <E key="n" x={60} y={150} s={50} c="🚶" lat /> : <E key="n" x={225} y={150} s={50} c="🚶" />);
      nodes.push(vao ? <MuiTen key="a" a={[88, 152]} b={[232, 152]} /> : <MuiTen key="a" a={[200, 152]} b={[60, 152]} />);
    } else {
      nodes.push(<Minh key="m" x={40} y={146} />);
      nodes.push(vao ? <E key="n" x={95} y={150} s={50} c="🚶" lat /> : <E key="n" x={265} y={150} s={50} c="🚶" />);
      nodes.push(vao ? <MuiTen key="a" a={[122, 152]} b={[262, 152]} /> : <MuiTen key="a" a={[238, 152]} b={[78, 152]} />);
    }
  } else if (huong === 'qua') {
    nodes.push(<path key="s" d="M150,176 C140,140 175,120 162,90" stroke="#7fb8e6" strokeWidth={18} fill="none" opacity={0.8} strokeLinecap="round" />);
    if (lai) {
      nodes.push(<Minh key="m" x={282} y={146} />);
      nodes.push(<E key="n" x={45} y={150} s={50} c="🚶" lat />);
      nodes.push(<MuiTen key="a" a={[72, 138]} q={[160, 40]} b={[250, 132]} />);
    } else {
      nodes.push(<Minh key="m" x={38} y={146} />);
      nodes.push(<E key="n" x={88} y={150} s={50} c="🚶" lat />);
      nodes.push(<MuiTen key="a" a={[112, 136]} q={[190, 40]} b={[282, 140]} />);
    }
  } else if (huong === 've') {
    if (lai) {
      nodes.push(<E key="h" x={282} y={118} s={60} c="🏠" />);
      nodes.push(<Minh key="m" x={228} y={150} />);
      nodes.push(<E key="n" x={48} y={150} s={50} c="🚶" lat />);
      nodes.push(<path key="d" d="M268,90 Q160,20 60,120" stroke={C.muted} strokeWidth={3} strokeDasharray="7 6" fill="none" />);
      nodes.push(<MuiTen key="a" a={[76, 152]} b={[192, 152]} />);
    } else {
      nodes.push(<E key="o" x={40} y={112} s={52} c="🏢" />);
      nodes.push(<Minh key="m" x={92} y={150} />);
      nodes.push(<E key="h" x={282} y={118} s={60} c="🏠" />);
      nodes.push(<E key="n" x={150} y={150} s={50} c="🚶" lat />);
      nodes.push(<path key="d" d="M270,88 Q190,18 110,110" stroke={C.muted} strokeWidth={3} strokeDasharray="7 6" fill="none" />);
      nodes.push(<MuiTen key="a" a={[176, 152]} b={[248, 152]} />);
    }
  }
  return (
    <>
      <Dat />
      {nodes}
      <ChuThich />
    </>
  );
}

function SoDoChi({ xa, loai }: { xa: string; loai: string }) {
  const GAN = 112;
  const XA = 262;
  const hoi = xa === 'hoi';
  const tx = xa === 'gan' ? GAN : XA;
  const nodes: ReactNode[] = [];
  const vat = loai === 'kieu' ? '🤸' : '🍎';

  if (loai === 'ben') {
    nodes.push(<line key="v" x1={185} y1={70} x2={185} y2={176} stroke={C.muted} strokeWidth={2.5} strokeDasharray="6 5" />);
    if (!hoi) nodes.push(<rect key="r" x={xa === 'gan' ? 70 : 192} y={70} width={xa === 'gan' ? 110 : 120} height={104} rx={14} fill={VANG} opacity={0.35} />);
    nodes.push(<E key="t1" x={GAN} y={140} s={52} c="🌳" />);
    nodes.push(<E key="t2" x={XA} y={140} s={52} c="🌳" />);
  } else if (loai === 'cho') {
    for (const x of [GAN, XA]) {
      if (!hoi && x === tx) nodes.push(<ellipse key={'g' + x} cx={x} cy={172} rx={40} ry={11} fill={VANG} opacity={0.55} />);
      nodes.push(<E key={'p' + x} x={x} y={144} s={50} c="📍" />);
    }
  } else if (loai === 'nhieu') {
    for (const x of [GAN, XA]) {
      if (!hoi && x === tx) nodes.push(<rect key={'s' + x} x={x - 46} y={104} width={92} height={70} rx={16} fill={VANG} opacity={0.38} stroke={VANG} strokeWidth={3} />);
      nodes.push(<E key={'a' + x} x={x - 22} y={156} s={36} c={vat} />);
      nodes.push(<E key={'b' + x} x={x + 22} y={156} s={36} c={vat} />);
      nodes.push(<E key={'c' + x} x={x} y={127} s={36} c={vat} />);
    }
  } else {
    for (const x of [GAN, XA]) {
      if (!hoi && x === tx) nodes.push(<Sang key={'s' + x} x={x} y={148} />);
      nodes.push(<E key={'v' + x} x={x} y={146} s={48} c={vat} />);
    }
  }

  if (hoi) {
    nodes.push(<Chu key="q1" x={GAN} y={84} s={34} c="?" mau={MUI_TEN} />);
    nodes.push(<Chu key="q2" x={XA} y={84} s={34} c="?" mau={MUI_TEN} />);
    nodes.push(<E key="q" x={40} y={92} s={30} c="❓" />);
  } else {
    const yDich = loai === 'ben' ? 82 : 112;
    nodes.push(<MuiTen key="a" a={[64, 124]} q={[(64 + tx) / 2, 50]} b={[tx - 6, yDich]} />);
  }

  return (
    <>
      <Dat />
      <Minh x={38} y={148} />
      {nodes}
      <ChuThich />
    </>
  );
}

function SoDoViTri({ vt }: { vt: string }) {
  const nodes: ReactNode[] = [];
  if (vt === 'tren' || vt === 'duoi') {
    nodes.push(
      <g key="ban" stroke={C.ink} strokeWidth={4} strokeLinecap="round">
        <line x1={84} y1={98} x2={236} y2={98} strokeWidth={7} />
        <line x1={100} y1={98} x2={100} y2={176} />
        <line x1={220} y1={98} x2={220} y2={176} />
      </g>,
    );
    const y = vt === 'tren' ? 70 : 152;
    nodes.push(<Sang key="s" x={160} y={y} r={26} />);
    nodes.push(<E key="b" x={160} y={y} s={36} c="⚽" />);
  } else if (vt === 'trong' || vt === 'ngoai') {
    nodes.push(<rect key="h" x={92} y={92} width={136} height={84} rx={6} fill="#d9a066" opacity={0.35} stroke={C.ink} strokeWidth={3.5} />);
    const [x, y] = vt === 'trong' ? [160, 136] : [272, 152];
    nodes.push(<Sang key="s" x={x} y={y} r={26} />);
    nodes.push(<E key="b" x={x} y={y} s={36} c="⚽" />);
  } else if (vt === 'truoc' || vt === 'sau') {
    nodes.push(<E key="c" x={34} y={130} s={52} c="🏪" />);
    const xs = [96, 168, 240];
    const dich = vt === 'truoc' ? xs[0] : xs[2];
    nodes.push(<Sang key="s" x={dich} y={142} r={34} />);
    xs.forEach((x) => nodes.push(<E key={'p' + x} x={x} y={142} s={58} c="🚶" />));
    nodes.push(<MuiTen key="a" a={[280, 70]} b={[110, 70]} />);
  } else if (vt === 'canh') {
    nodes.push(<E key="h" x={150} y={118} s={86} c="🏠" />);
    nodes.push(<Sang key="s" x={240} y={140} r={32} />);
    nodes.push(<E key="p" x={240} y={140} s={54} c="🧍" />);
    nodes.push(<MuiTen key="a" a={[290, 74]} b={[252, 112]} />);
  }
  return (
    <>
      <Dat />
      {nodes}
    </>
  );
}

// -- hình emoji -------------------------------------------------------------------------

function Hang({ items, y, max, rong = W - 24 }: { items: string[]; y: number; max: number; rong?: number }) {
  const be = (it: string, s: number) => (laEmoji(it) ? s : s * 0.42 * [...it].length + s * 0.12);
  const gap = 0.16;
  let s = max;
  const tong = (k: number) => items.reduce((a, it) => a + be(it, k), 0) + gap * k * (items.length - 1);
  while (s > 18 && tong(s) > rong) s -= 2;
  let x = (W - tong(s)) / 2;
  return (
    <>
      {items.map((it, i) => {
        const w = be(it, s);
        const cx = x + w / 2;
        x += w + gap * s;
        return laEmoji(it) ? <E key={i} x={cx} y={y} s={s} c={it} /> : <Chu key={i} x={cx} y={y} s={s * 0.7} c={it} />;
      })}
    </>
  );
}

function Canh({ spec }: { spec: string }) {
  const [tren, duoi] = spec.split(' / ').map((p) => p.trim().split(/\s+/).filter(Boolean));
  if (!duoi?.length) return <Hang items={tren} y={H / 2} max={tren.length === 1 ? 112 : 88} />;
  return (
    <>
      <Hang items={tren} y={80} max={tren.length === 1 ? 92 : 76} />
      <Hang items={duoi} y={160} max={44} />
    </>
  );
}

/** Nội dung hình theo dòng mô tả. Xuất riêng để test vẽ được mọi dòng. */
export function NoiDungHinh({ spec }: { spec: string }) {
  if (spec.startsWith('@')) {
    const [loai, a = '', b = ''] = spec.slice(1).split(':');
    if (loai === 'di') return <SoDoDi huong={a} ve={b} />;
    if (loai === 'chi') return <SoDoChi xa={a} loai={b} />;
    if (loai === 'vt') return <SoDoViTri vt={a} />;
  }
  return <Canh spec={spec} />;
}

/** Hình của từ `h`; null nếu từ chưa có hình. */
export function HinhTu({ h, maxW = 360 }: { h: string; maxW?: number }) {
  const spec = HINH[h];
  if (!spec) return null;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Hình gợi nhớ"
      style={{ width: '100%', maxWidth: maxW, display: 'block', margin: '8px auto 4px' }}
    >
      <rect x={1.5} y={1.5} width={W - 3} height={H - 3} rx={20} fill={NEN[bam(h) % NEN.length]} stroke={C.ink} strokeWidth={3} />
      <NoiDungHinh spec={spec} />
    </svg>
  );
}
