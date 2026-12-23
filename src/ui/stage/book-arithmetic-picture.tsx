/** 口算跟学板书。原式固定在上方，手指从左向右读过下方的提示后再落下得数。 */
import type { ArithmeticPicture } from '../../schema/book-arithmetic-steps.ts';

export function ArithmeticIllustration({ picture, step, fraction }: { picture: ArithmeticPicture; step: number; fraction: number }) {
  const { a, b, sign, clue, result } = picture;
  const ready = step >= 2;
  return <g textAnchor="middle" fontWeight="600" fill="#183e49">
    <rect x="264" y="43" width="92" height="90" rx="24" fill="#ffedd0"/>
    <rect x="518" y="38" width="126" height="100" rx="18" fill={ready ? '#d9f4ea' : 'white'}
      stroke="#04837b" strokeDasharray={ready ? undefined : '6 6'} strokeWidth="3"/>
    <g fontSize="60">
      <text x="210" y="108">{a}</text><text x="310" y="108" fill="#ae490c">{sign}</text>
      <text x="404" y="108">{b}</text><text x="480" y="108">=</text>
      {ready && <text x="581" y="108" fill="#006d62">{result}</text>}
    </g>
    {step > 0 && <>
      <rect x="79" y="176" width="642" height="121" rx="34" fill="#f0f7f7"/>
      <text x="400" y="242" fontSize={clue.length > 17 ? 35 : 42}>{ready ? clue.replace('□', String(result)) : clue}</text>
      {fraction > 0 && <path d={'M208 263h' + 384 * fraction} stroke="#087f76" strokeWidth="6" strokeLinecap="round"/>}
    </>}
  </g>;
}
