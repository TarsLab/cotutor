/** 位值条上用两种底色交替标记相邻的循环节。比较时保留相同的位数，只圈首个不同的数字。 */
import {cycleWork,type CycleStrip} from '../../schema/book-math-cycle-strip.ts';
import {cycleDigits} from '../../schema/book-math-cycle.ts';
import {digitPlace} from '../../schema/book-math-decimal-divide.ts';
const ink='#193e55',green='#056c61',copper='#ac3c17';
export function CycleStripPicture({tool:t,step,fraction}:{tool:CycleStrip;step:number;fraction:number}){
  const {a,b,at,count,kept,r,expected}=cycleWork(t)!;
  const p=step+fraction,h=Math.min(68,690/(count+3));
  function line(d:typeof a,y:number,original:string){
    const raw=p<1?original:p>=3&&!kept&&!b?d.short:d.line.slice(0,count+2)+(d.period?'…':'');
    const tokens=cycleDigits(raw),x=(i:number)=>400+(i-(Math.max(count+2,tokens.length)-1)/2)*h;
    return <g>
      {tokens.map(({digit,marked},i)=>{
        const j=i-2-d.prefix.length;
        const group=!!d.period&&j>=0&&p>=1;
        const focus=p>=2&&(b?i===at:kept?i===kept+2:false);
        return <g key={i} transform={'translate('+x(i)+' '+y+')'}>
          {group&&<rect x={1-h/2} width={h-2} y="-45" height="60" rx="6"
            fill={Math.floor(j/d.period.length)%2?'#dcedfc':'#cff0e5'}/>}
          {p>=2&&!!kept&&i>=2&&i<=kept+1&&<path stroke={green} strokeWidth="4" d={'M'+(-h/2)+' 18h'+h}/>}
          {focus&&<rect x={1-h/2} width={h-2} y="-42" height="56" stroke={copper} fill="none" rx="6" strokeWidth="3"/>}
          <text fontSize={Math.min(44,h*.87)} fill={focus?copper:ink}>{digit}</text>
          {marked&&<circle cy="-46" r="5" fill={copper}/>}
        </g>;
      })}
      {raw.endsWith('…')&&<text x={x(tokens.length)} y={y} fontSize="35">…</text>}
    </g>;
  }
  const note=b?(p<2?'小数点对齐':at<0?'每一位都一样':digitPlace(at>0?at-1:0)+'最先不同'):
    kept?(p<2?'展开后找'+digitPlace(kept):digitPlace(kept+1)+'是'+r.digit):
    p<1?'读一读这个数':p<2?'同一组数字反复出现':'循环节是 '+a.period;
  return <g textAnchor="middle" fill={ink}>
    {line(a,b?79:115,t.a)}
    {b&&line(b,169,t.b!)}
    <text x="400" y={b?242:220} fontSize="34">{note}</text>
    <text x="400" y="306" fontSize="36" fill={green}>{p<3?'':b?'填入 '+expected:kept?'≈ '+expected:
      a.period.length===1?'一位只点一次':'在首位和末位上方加点'}</text>
  </g>;
}
