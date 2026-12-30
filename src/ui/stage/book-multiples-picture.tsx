/** 口诀跟学的累计板书。只画讲完的整组与落点，拖动、数数和算式由随书教具处理。 */
import { jumpY, multipleSlot, multipleX, type MultiplesPicture } from '../../schema/book-multiples-steps.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const place = (x: number, y: number, size = 1) => 'translate(' + x + ' ' + y + ') scale(' + size + ')';
const ink = '#164454', sea = '#10847f', mint = '#dff6ed', orange = '#bf520e', paper = '#fff4d5', line = '#b7ccd0';
const paint = ['#40ac63', '#f58532', '#e4413e', '#5cc5eb', '#f36fa3', '#ffdb2e', '#89439e', '#0c8d91', '#c2744e'];
const blooms = ['#f47db1', '#e74578', '#587bc7', '#fffaf2', '#b0c849', '#fa6348', '#996cc1', '#ff9345', '#36a8a1'];

function Unit({ picture, n, lit }: { picture: MultiplesPicture; n: number; lit: number }) {
  const { motif, factor: k, material } = picture;
  if (motif === 'tangram') {
    const puzzle = material?.puzzles?.[n - 1];
    if (!puzzle) return <>{range(k).map(i =>
      <rect key={i} x={(i % 3 - 1) * 21 - 10} y={21 * (Math.floor(i / 3) - Math.floor((k - 1) / 3) / 2) - 10}
        width="20" height="20" fill={i < lit ? paint[i] : '#fff'} stroke={line}/>)}</>;
    const [x, y, scale, pieces] = puzzle;
    return <g transform={'scale(' + scale + ') translate(' + -x + ' ' + -y + ')'} strokeLinejoin="round">
      {pieces.map((points, i) => <polygon key={i} points={points} fill={i < lit ? paint[i] : '#fafcfc'}
        stroke={i < lit ? '#736447' : line} strokeWidth=".7"/>)}
    </g>;
  }
  const plum = motif === 'plum';
  return <>
    {range(k).map(i => <g key={i} transform={'rotate(' + i * 360 / k + ')'}>
      <ellipse cy="-22" rx={plum ? 7.3 : 8.6} ry="12.6" fill={i < lit ? plum ? '#ed5365' : blooms[n - 1] : '#fff'}
        stroke={i >= lit ? line : plum ? '#ab3342' : '#555e76'} strokeWidth="1.15"/>
      {i < lit && (plum ? <path d="M0 -12v-9" stroke="#a72e47" strokeWidth="1.2"/> :
        <path d="M-2 -23l4 3 M-2 -20l4 -3" stroke="#6b3942" strokeWidth="1.3" strokeLinecap="round"/>)}
    </g>)}
    <circle r={plum ? 8 : 12} fill={lit ? '#ffce43' : '#fff7df'} stroke={lit ? '#c88014' : line} strokeWidth="1.3"/>
  </>;
}

function PuzzleTable({ picture }: { picture: MultiplesPicture }) {
  const { groups: n, factor: k, material } = picture;
  const width = 679 / k - 7;
  return <g fontSize="31" fill={ink}>
    {material!.table!.map((name, j) => <g key={name} transform={place(0, 131 + j * 76)}>
      <text x="53" y="8" fontSize={Math.min(28, 96 / name.length)}>{name}</text>
      {range(k).map(i => <g key={i} transform={place(multipleX(k, i + 1, true), 0)}>
        <rect x={-width / 2} y="-33" width={width} height="66" rx="12" fill={i + 1 === n ? j ? mint : paper : '#f1f7f8'}/>
        {(!j || i + 1 <= n) &&
          <text y="11" fill={i + 1 === n ? j ? sea : orange : ink}>{(i + 1) * (j ? k : 1)}</text>}
      </g>)}
    </g>)}
  </g>;
}

function NumberLine({ picture: { groups: n, factor: k } }: { picture: MultiplesPicture }) {
  const pitch = 704 / k;
  return <g transform={place(0, jumpY)} fill={ink}>
    <path d="M15 0H782l-13 -8m13 8 -13 8" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round"/>
    {range(k + 1).map(i => <g key={i} transform={place(multipleX(k, i, false), 0)}>
      <path d="M0 -6V7" stroke={ink} strokeWidth="2.2"/>
      {i > 0 && i <= n && <path d={'M-' + pitch + ' 0q' + pitch / 2 + ' -68 ' + pitch + ' 0'}
        fill="none" stroke={i === n ? orange : sea} strokeWidth="3"/>}
      {i === n && <rect x="-33" y="17" width="66" height="50" rx="12" fill={mint}/>}
      {i <= n &&
        <text y="54" fontSize="32" fill={i === n ? sea : ink}>{i * k}</text>}
    </g>)}
  </g>;
}

export function MultiplesOverview({ picture }: { picture: MultiplesPicture }) {
  const { factor: k, groups: n, motif } = picture;
  return <>
    {range(k).map(i => <g key={i} transform={place(...multipleSlot(k, i + 1, motif === 'tangram'))}>
      {i + 1 === n && <circle r="38.5" fill={paper}/>}
      <Unit picture={picture} n={i + 1} lit={i + 1 <= n ? k : 0}/>
    </g>)}
    {motif === 'tangram' ? <PuzzleTable picture={picture}/> : <NumberLine picture={picture}/>}
  </>;
}
