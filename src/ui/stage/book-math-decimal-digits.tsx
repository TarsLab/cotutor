/** 点小数点与小数乘法竖式共用数的排法，点位题不加载竖式预览。 */
const navy = '#184661', rust = '#a44817';
type Row = { s: string; y: number; x: number; pitch: number; color?: string; size?: number };
export function Digits({ s, y, x, pitch, color = navy, size = 40 }: Row) {
  const digits = s.replace('.', ''), p = s.indexOf('.');
  return <g fill={color} fontSize={Math.min(size, pitch * 1.23)}>
    {[...digits].map((v, i) => <text key={i} x={x - (digits.length - 1 - i) * pitch} y={y}>{v}</text>)}
    {p >= 0 && <circle cx={x - (digits.length - p - .5) * pitch} cy={y - 3} r={Math.min(5, pitch * .16)} fill={rust}/>}
  </g>;
}
