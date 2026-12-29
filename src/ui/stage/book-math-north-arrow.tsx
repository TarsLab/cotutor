/** 校园、藏宝和动物园共用的北向标。单独画方位时不用引入整套校园选点控件。 */
const hot='#a9421c';
export function NorthArrow(){
  return <g><text x={704} y={35.1} fontSize={26} textAnchor="middle" fontWeight={600} fill={hot}>北</text>
    <path d="M704 44l-13 28 13-7 13 7Z" fill={hot}/>
    <path d="M704 45v45" stroke={hot} strokeWidth="4"/>
  </g>;
}
