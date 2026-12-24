/**
 * 数量关系的随手板书。每个框装一份，手指经过的每一份和配音共用同一组位置。
 * 点图从同一幅图里圈行或圈列，自评只翻开回忆卡，不替孩子涂花或写评语。
 */
import { dotGrid, groupCenter, type Bundle, type RelationPicture } from '../../schema/book-relation-steps.ts';

const ink = '#154450', teal = '#0b7d70', tint = '#d6f3e9', amber = '#b24b0a', gold = '#ffebbb';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const lit = (fraction: number, n: number) => fraction < 0 ? 0 : 1 + Math.round(fraction * (n - 1));

function Unit({ item }: { item: string }) {
  switch (item) {
    case '袜子': return <g transform="rotate(12)">
      {[0, 1].map(i => <g key={i} transform={at(i * 13 - 5, i * 5 - 2)}>
        <path d="M-4 -22H13V8Q13 20 3 20H-14Q-24 20 -21 8L-4 2Z" fill={i ? '#57c8c0' : '#2f9491'} stroke={teal} strokeWidth="2"/>
        <path d="M-3 -15H12M-3 -9H12" stroke="#fff" strokeWidth="3"/>
      </g>)}
    </g>;
    case '钱': return <><circle r="23" fill="#ffd563" stroke="#da931e" strokeWidth="3"/><text y="10" fontSize="30" fill="#845100">¥</text></>;
    case '皮球': return <>
      <circle r="23" fill="#f9da75" stroke={ink} strokeWidth="2"/>
      <path d="M-18 -14Q0 -11 22 4A23 23 0 0 1 -4 23Q-3 5 -18 -14" fill="#458dd4"/>
      <path d="M-18 -14Q-10 -2 -20 10A23 23 0 0 1 -18 -14" fill="#f36c59"/>
    </>;
    case '毽子': return <g stroke={teal} strokeWidth="2">
      {[-27, 0, 27].map(a => <path key={a} transform={'rotate(' + a + ' 0 15)'}
        d="M0 15Q-17 -11 0 -25Q17 -11 0 15" fill="#bde4da"/>)}
      <rect x="-9" y="10" width="18" height="12" rx="4" fill="#ef9750"/>
    </g>;
    case '羽毛球': return <g transform="rotate(-34)" stroke={ink} strokeWidth="2">
      <path d="M-10 -9H10L20 18H-20Z" fill="white"/>
      <path d="M-6 -9L-10 18M0 -9V18M6 -9L10 18M-15 8H15"/>
      <path d="M-10 -9V-14A10 10 0 0 1 10 -14V-9Z" fill="#ffd25a"/>
    </g>;
    case '足球': return <g fill={ink} stroke={ink} strokeWidth="2">
      <circle r="23" fill="#fff"/>
      <path d="M0 -10L10 -3L6 8H-6L-10 -3Z"/>
      {range(5).map(i => <path key={i} transform={'rotate(' + i * 72 + ')'} d="M0 -10V-18L-6 -22H6L0 -18"/>)}
    </g>;
    case '毛巾': return <g transform="rotate(-9)">
      <rect x="-23" y="-15" width="46" height="30" rx="4" fill="#f6acca" stroke="#b14a7c" strokeWidth="2"/>
      <path d="M-16 -14V14M-10 -14V14M13 -14V14" stroke="#fff" strokeWidth="3"/>
    </g>;
    case '茶杯': case '水杯': return <g stroke="#246790" strokeWidth="2.5">
      <path d="M14 -8C30 -11 28 10 15 10" fill="none"/>
      <path d="M-20 -15H17L14 13Q14 18 9 18H-11Q-16 18 -16 13Z" fill="#94d5f4"/>
      <ellipse cx="-1.5" cy="-15" rx="18.5" ry="4.5" fill="#fff"/>
    </g>;
    case '帽子': return <g stroke="#875287" strokeWidth="2">
      <ellipse rx="25" ry="10" cy="9" fill="#d699d2"/>
      <path d="M-17 7Q-19 -20 0 -20Q19 -20 17 7Q0 13 -17 7" fill="#f8d5f3"/>
      <path d="M-16 1Q0 7 16 1" fill="none" strokeWidth="5"/>
    </g>;
    case '拖把': return <g transform="rotate(20)">
      <path d="M0 -24V7" stroke="#a36436" strokeWidth="5" strokeLinecap="round"/>
      {[-14, -7, 0, 7, 14].map(x => <path key={x} d={'M0 4L' + x + ' 21'} stroke="#419bb5" strokeWidth="5" strokeLinecap="round"/>)}
    </g>;
    case '笔': return <g transform="rotate(10)">
      <path d="M-7 -10L0 -24L7 -10V23H-7Z" fill="#ffd25a" stroke="#874c21" strokeWidth="2"/>
      <path d="M-4 -17L0 -24L4 -17Z" fill={ink}/><path d="M-6 16H6" stroke="#d45442" strokeWidth="5"/>
    </g>;
    case '葫芦': return <>
      <path d="M0 -18V-24" stroke="#924827" strokeWidth="4"/>
      <path d="M-6 -1C-23 -26 23 -26 6 -1C28 18 -28 18 -6 -1" fill="#f4a523" stroke="#b46410" strokeWidth="2"/>
    </>;
    case '点': return <circle r="17" fill={teal}/>;
    case '小蛋糕': return <>
      <path d="M-21 -2H21L16 19H-16Z" fill="#f5af57" stroke="#b45b2c" strokeWidth="2"/>
      <path d="M-22 0Q-25 -13 -10 -12Q0 -25 10 -12Q25 -13 22 0Z" fill="#ffaaba"/>
      <circle cy="-18" r="6" fill="#d9473f"/>
    </>;
    default: return <text y="7" fontSize={Math.min(24, 54 / item.length)} fill={ink}>{item}</text>;
  }
}

function Pack({ group, width, compact, active, alt }: {
  group: Bundle; width: number; compact: boolean; active: boolean; alt: boolean;
}) {
  const { item, size, label } = group;
  const color = alt ? amber : teal, fill = active ? alt ? gold : tint : '#f5f8fa';
  if (item === '一段') return <>
    <rect x={-width / 2} y="-32" width={width} height="64" fill={fill} stroke={color} strokeWidth="3"/>
    <text y="12" fill={ink} fontSize="38">{label}</text>
  </>;
  const h = compact ? 110 : 196;
  // 五支笔要能逐支数，笔尖并排伸出筒口。不能按五个正方形等比缩小整支笔。
  const holder = item === '笔' && size > 1;
  const vertical = item === '葫芦' && size > 1;
  const side = Math.min(compact ? 64 : 98, vertical ? (h - 12) / size : (width - 12) / size);
  const y = label ? compact ? -16 : -19 : 0;
  return <g>
    <rect x={4 - width / 2} y={-h / 2} width={width - 8} height={h} fill={fill}
      stroke={active ? color : '#b2c9cc'} strokeWidth="3" rx={18}/>
    {vertical && <path d={'M0 ' + (5 - h / 2) + 'V' + (h / 2 - 5)} stroke="#c24231" strokeWidth="3"/>}
    {holder ? <g transform={'scale(' + Math.min((width - 20) / Math.max(96, 18 * size), (h - 12) / 110) + ')'}>
      {range(size).map(i => <g key={i} transform={at((i - (size - 1) / 2) * 18, -23)}>
        <path d="M-6 33V-18L0 -31L6 -18V33Z" fill="#ffcf57" stroke="#925121" strokeWidth="2"/>
        <path d="M-3 -24L0 -31L3 -24Z" fill={ink}/>
      </g>)}
      <path d="M-46 1H46L40 48Q39 53 33 53H-33Q-39 53 -40 48Z" fill="#71bddd" stroke="#216991" strokeWidth="3"/>
      <path d="M-44 12H44M-42 39H42" stroke="#dcf9ff" strokeWidth="5"/>
    </g> : range(size).map(i => {
      const pos = (i - (size - 1) / 2) * side;
      return <g key={i} transform={at(vertical ? 0 : pos, y + (vertical ? pos : 0)) + ' scale(' + side / 56 + ')'}>
        <Unit item={item}/>
      </g>;
    })}
    {label && <text y={h / 2 - (compact ? 8 : 13)} fill={active ? color : ink} fontSize={Math.min(compact ? 28 : 34, (width - 16) / label.length)}>{label}</text>}
  </g>;
}

function Diagram({ picture, step, fraction }: { picture: Extract<RelationPicture, { display: 'groups' }>; step: number; fraction: number }) {
  const { bands } = picture;
  const compact = bands.length > 1;
  return <>{bands.map(({ label, groups }, row) => {
    if (row > step) return null;
    const n = groups.length;
    const width = Math.min(292, 748 / n), marked = step > row ? n : lit(fraction, n);
    return <g key={row}>
      <text x="400" y={compact ? 28 + 166 * row : 46} fontSize={compact ? 29 : 36} fill={ink}>{label}</text>
      {groups.map((group, i) => <g key={i} transform={at(...groupCenter(i, n, row, bands.length))}>
        <Pack group={group} width={width} active={i < marked} compact={compact} alt={!!row}/>
        {!compact && n > 1 && i < marked && <text y="143" fill={teal} fontSize="32">{i + 1}</text>}
      </g>)}
    </g>;
  })}</>;
}

function Grid({ picture, drawing, fraction }: {
  picture: Extract<RelationPicture, { display: 'grid' }>; drawing: boolean; fraction: number;
}) {
  const { columns, cols, rows } = picture, { dx, dy, point } = dotGrid(picture);
  const total = columns ? cols : rows, marked = lit(fraction, total);
  const w = (columns ? .8 : cols - .2) * dx, h = (columns ? rows - .2 : .86) * dy;
  return <>
    {!drawing && range(marked).map(i => <g key={i} transform={at(...point(columns ? (rows - 1) / 2 : i, columns ? i : (cols - 1) / 2))}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={Math.min(w / 2, h / 2, 36)}
        fill={columns ? tint : gold} stroke={columns ? teal : amber} strokeWidth="3"/>
      <text x={columns ? 0 : w / 2 + 36} y={columns ? h / 2 + 30 : 10} fill={ink} fontSize={Math.min(32, dy * .86)}>{i + 1}</text>
    </g>)}
    {range(rows).map(row => range(cols).map(col => <circle key={row * cols + col}
      transform={at(...point(row, col))} r={Math.min(19, dx * .28, dy * .28)} fill={drawing && (row || col >= marked) ? '#e1e7e6' : ink}/>))}
  </>;
}

export function RelationIllustration({ picture, step, fraction, demo }: {
  picture: RelationPicture; step: number; fraction: number; demo: boolean;
}) {
  if (picture.display === 'groups') return <Diagram picture={picture} step={step} fraction={fraction}/>;
  if (picture.display === 'grid') return <Grid picture={picture} drawing={!picture.index && !step} fraction={demo ? 1 : fraction}/>;
  const open = demo || fraction === 1;
  return <g transform="translate(400 166)">
    <rect x="-306" y="-105" width="612" height="210" rx="24" fill={open ? '#fff8e6' : tint} stroke={open ? '#e8bd63' : teal} strokeWidth="3"/>
    <path d="M-236 -92V92" stroke="#dc9779" strokeWidth="2"/>
    {[-60, 0, 60].map(y => <circle key={y} cx="-270" cy={y} r="10" fill="#fff" stroke="#afcbca" strokeWidth="2"/>)}
    <text x="34" y={open ? -35 : 14} fontSize={open ? 30 : 42} fill={teal}>{open ? '想一想' : '点开回忆卡'}</text>
    {open && <text x="34" y="36" fontSize="38" fill={ink}>{picture.thought}</text>}
  </g>;
}
