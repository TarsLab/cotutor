/** 平均分教具的单件实物。每件占 52 × 52，成组后仍能逐个点数。气球按每轮发放的顺序取色。 */
import type { SharingMaterial } from '../../schema/book-sharing-source.ts';
import type { ShareItem } from '../../schema/book-sharing-lesson.ts';

const teal = '#087970', ink = '#143f50';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function SharingPiece({ item, index }: { item: ShareItem; index: number }) {
  switch (item) {
    case '糖': return <g transform="rotate(-24)" stroke="#aa376a" strokeWidth="1.7">
      <path d="M-12 0L-22 -10L-23 10ZM12 0L22 10L23 -10Z" fill="#ffc1dc"/>
      <rect x="-14" y="-10" width="28" height="20" rx="8" fill="#ec6b9d"/>
      <path d="M-7 9L-1 -9M2 9L8 -9" stroke="#ffdfef" strokeWidth="4"/>
    </g>;
    case '饼干': return <g stroke="#995431" strokeWidth="1.7">
      <path d="M-18 23V-23L-12 -19L-6 -23L0 -19L6 -23L12 -19L18 -23V23L12 19L6 23L0 19L-6 23L-12 19Z" fill="#f5ae77"/>
      <rect x="-18" y="-14" width="36" height="28" fill="#fff5da"/>
      <circle r="11" fill="#e7b16d"/>
      <path d="M-4 -3h1M4 -4h1M1 3h1" strokeWidth="4" strokeLinecap="round"/>
    </g>;
    case '橘子': return <>
      <ellipse cy="3" rx="21" ry="19" fill="#ff973e" stroke="#c56721" strokeWidth="2"/>
      <path d="M0 -13Q-3 -23 17 -22Q11 -12 0 -13" fill="#549846"/>
      <path d="M-14 0Q-12 -6 -8 -7" stroke="#ffe3a9" strokeWidth="4" strokeLinecap="round" fill="none"/>
    </>;
    case '枫叶': return <g fill="#f5764b" stroke="#ba4019" strokeWidth="1.4">
      <path d="M-2 14L-15 16L-12 10L-24 1L-17 0L-19 -11L-6 -5L-7 -15L0 -24L6 -12L6 -5L20 -12L17 -1L24 3L12 11L14 16Z"/>
      <path d="M0 -13V23M-11 0L0 10L11 0" fill="none"/>
    </g>;
    case '小棒': return <rect transform="rotate(26)" x="-4" y="-23" width="8" height="46" rx="4" fill="#78c6a7" stroke={teal} strokeWidth="2"/>;
    case '杯子': return <g stroke="#a14e76" strokeWidth="2">
      <path d="M11 -9C28 -16 29 7 12 7" fill="none" strokeWidth="4"/>
      <path d="M-22 -14H16L11 12Q8 21 -10 17L-16 12Z" fill="#facadb"/>
      <ellipse cx="-3" cy="-14" rx="19" ry="5" fill="white"/>
    </g>;
    case '黄瓜': return <g transform="rotate(36)">
      <rect x="-7" y="-23" width="14" height="46" rx="7" fill="#72aa37" stroke="#356626" strokeWidth="1.8"/>
      <path d="M-2 -16V13" stroke="#afd477" strokeWidth="3"/>
    </g>;
    case '玉米': return <g transform="rotate(32)">
      <ellipse cy="-3" rx="11" ry="21" fill="#ffd542" stroke="#bd7916" strokeWidth="1.6"/>
      <path d="M0 -20V11M-9 -9H9M-9 -3H9" stroke="#e5a326" strokeWidth="2"/>
      <path d="M0 24Q-16 16 -15 -11L0 13L15 -11Q13 14 0 24" fill="#619531"/>
    </g>;
    case '风车': return <>
      <path d="M0 0V25" stroke="#9f7053" strokeWidth="3"/>
      {range(4).map(i => <path key={i} transform={'rotate(' + (90 * i + 20) + ')'} d="M0 0L-13 -19L5 -16L11 -5Z" fill={i % 2 ? '#fb8a28' : '#ffc043'} stroke="#d45417"/>)}
      <circle r="4" fill="#c34f23"/>
    </>;
    case '方块': return <g stroke="#664485" strokeWidth="1.6">
      <path d="M-22 -11L-11 -22H22L12 -11Z" fill="#f7e9ff"/>
      <path d="M12 -11L22 -22V11L12 22Z" fill="#9d78bc"/>
      <rect x="-22" y="-11" width="34" height="33" fill="#d6b8ed"/>
    </g>;
    case '桃': return <>
      <path d="M-19 14Q0 8 22 12Q5 31 -19 14" fill="#639645"/>
      <path d="M1 -23C-1 -15 -22 -13 -20 4C-18 24 18 24 20 4Q21 -7 1 -23Z" fill="#ffa4b5" stroke="#b6496a" strokeWidth="2"/>
      <path d="M0 -17Q13 1 3 14" stroke="#d76385" strokeWidth="2" fill="none"/>
    </>;
    case '灯笼': return <>
      <path d="M0 -24V24" stroke="#ce5f25" strokeWidth="3"/>
      <ellipse rx="21" ry="15" fill="#e53b3d" stroke="#a72726" strokeWidth="2"/>
      <ellipse rx="10" ry="15" fill="none" stroke="#ffd06c" strokeWidth="2"/>
      <path d="M-8 -15H8M-8 15H8" stroke="#ab511a" strokeWidth="5"/>
    </>;
    case '圆片': return <circle r="17" fill="#96ccf3" stroke="#2f6ba5" strokeWidth="2"/>;
    case '竹笋': return <g transform="rotate(20)">
      <path d="M0 -24Q-17 -9 -14 19Q0 24 14 19Q15 -6 0 -24Z" fill="#bedc8e" stroke="#457449" strokeWidth="2"/>
      <path d="M-14 13L8 -6M-8 -8L13 11M-8 20L12 4" stroke="#457449" strokeWidth="2"/>
    </g>;
    case '小鱼': return <g stroke="#b54b2f" strokeWidth="1.8" fill="#f6874d">
      <path d="M12 0L24 11V-11Z"/><ellipse cx="-4" rx="18" ry="12"/>
      <circle cx="-12" cy="-3" r="2.5" fill={ink} stroke="none"/>
    </g>;
    case '凳子': return <>
      {[-14, 0, 14].map(x => <path key={x} d={'M' + x + ' -8l' + x / 3 + ' 27'} stroke="#ce9225" strokeWidth="7" strokeLinecap="round"/>)}
      <ellipse cy="-11" rx="23" ry="9" fill="#ffda56" stroke="#bc7813" strokeWidth="2"/>
    </>;
    case '胡萝卜': return <g transform="rotate(15)">
      <path d="M-6 -21L0 -11V-23M0 -11L6 -21" stroke="#5d9c32" strokeWidth="5" strokeLinecap="round"/>
      <path d="M-11 -6Q0 -22 11 -6L0 24Z" fill="#ff8940" stroke="#be4d1b" strokeWidth="2"/>
    </g>;
    case '气球': return <>
      <path d="M0 9Q5 18 -3 24" fill="none" stroke={ink} strokeWidth="2"/>
      <ellipse cy="-6" rx="16" ry="18" fill={['#ffdf4a', '#fa7aa5', '#4ec3be'][index % 3]} stroke={ink} strokeWidth="1.5"/>
      <path d="M-10 -10L-6 -16" stroke="white" strokeWidth="4" strokeLinecap="round"/>
    </>;
    case '三角形': return <path d="M-21 16L0 -18L21 16Z" fill="#fa91cd" stroke="#bd5396" strokeWidth="2"/>;
    case '兔子': return <g fill="white" stroke="#875368" strokeWidth="1.8">
      {[-8, 8].map(x => <ellipse key={x} cx={x} cy="-10" rx="6" ry="15" fill="#ffe7ee"/>)}
      <ellipse cy="8" rx="19" ry="14"/><circle cx="-8" cy="6" r="2" fill={ink}/><circle cx="8" cy="6" r="2" fill={ink}/>
      <path d="M-3 11H3L0 14Z" fill="#ec80a0"/>
    </g>;
    case '花': return <>
      <path d="M0 0V24M0 19Q-10 9 -15 13Q-13 21 0 19" fill="#77ae48" stroke="#468a4b" strokeWidth="2"/>
      {range(6).map(i => <circle key={i} transform={'rotate(' + i * 60 + ' 0 -7)'} cx="11" cy="-7" r="8" fill="#df568c"/>)}
      <circle cy="-7" r="8" fill="#ffdd5e"/>
    </>;
  }
}

const at = (x: number, y: number, scale = 1) => 'translate(' + x + ' ' + y + ') scale(' + scale + ')';
/** 菠萝每一行对应一个盘子，石榴每一列是一组。答卷和跟学使用同一张 344 × 128 的图。 */
export function SharingFruit({ row, material }: { row: number; material: SharingMaterial['fruit'] }) {
  const [total, rows] = row ? material.pomegranates : material.pineapples;
  const cols = total / rows, dx = (row ? 288 : 180) / cols, dy = 112 / rows;
  const scale = Math.min(1, dx / 48, dy / 56);
  const y = (i: number) => 8 + (i + .5) * dy;
  return row === 0 ? <g>
    <rect width="344" height="127" rx="16" fill="#d7f5ec"/>
    {range(total).map(i => <g key={i} transform={at(18 + dx * (i % cols + .5), y(Math.floor(i / cols)), scale)}>
      <path d="M0 -10L-14 -26L-5 -22L0 -30L5 -22L14 -26Z" fill="#55913d"/>
      <ellipse cy="4" rx="16" ry="20" fill="#ffbc44" stroke="#b45d14" strokeWidth="2"/>
      <path d="M-14 -5L11 17M14 -5L-11 17M-14 5L8 -12M14 5L-8 -12" fill="none" stroke="#b45d14" strokeWidth="1.6"/>
    </g>)}
    {range(rows).map(i => <g key={i} transform={at(273, y(i), scale)}>
      <path d="M-70 0H-55M-61 -5L-55 0L-61 5" stroke={teal} strokeWidth="3" fill="none"/>
      <ellipse rx="44" ry="13" fill="white" stroke={teal} strokeWidth="2"/>
    </g>)}
  </g> : <g>
    <rect width="344" height="127" rx="16" fill="#fff4de"/>
    <rect x="28" y="6" width={dx} height="115" rx="18" fill="white" stroke="#d95c42" strokeWidth="3"/>
    {range(total).map(i => <g key={i} transform={at(28 + dx * (i % cols + .5), y(Math.floor(i / cols)), scale)}>
      <circle r="20" fill="#ee6455" stroke="#a72e2a" strokeWidth="2"/>
      <path d="M0 -13L-7 -25L0 -22L8 -25L4 -13" fill="#a72e2a"/>
      <path d="M-12 1L-9 -7" stroke="#ffc2aa" strokeWidth="4" strokeLinecap="round"/>
    </g>)}
  </g>;
}
