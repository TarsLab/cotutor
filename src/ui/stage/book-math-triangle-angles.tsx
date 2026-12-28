/** 用小方角表示题中给的直角。相等的边作相同的短线记号，未知角要到计算时才揭开。 */
import type { MathPanel } from './book-math-pen.ts';
import {angleWork,type TriangleAngles} from '../../schema/book-math-triangle-angles.ts';
export function TriangleAnglesPicture({ pen, tool, step }: MathPanel<TriangleAngles>) {
  const {angles,ps,dir,given,line}=angleWork(tool);
  return pen(0, {
    points: ps.join(' '),
    content: ps.map(([x,y],i)=>{
        const [a,b]=ps[(i+1)%3],[c,d]=ps[(i+2)%3];
        const u=Math.atan2(b-y,a-x),v=Math.atan2(d-y,c-x);
        const mark=tool.mode!=='两角'&&(i!==0||tool.mode==='等边');
        const visible=given[i]||step>=3||(step>=2&&tool.mode==='底角'&&i===1);
        const color=given[i]?'#144e6e':'#a04212';
        const right=visible&&angles[i]===90;
        const r=right?18:32,ux=r*Math.cos(u),uy=r*Math.sin(u),vx=r*Math.cos(v),vy=r*Math.sin(v);
        const shape=right?'l'+vx+','+vy+'l'+(-ux)+','+(-uy):'A'+r+' '+r+' 0 0 '+(dir===1?1:0)+' '+vx+' '+vy;
        return pen(1, {
          i, content: mark&&pen(2, { transform: 'translate('+(x+a)/2+' '+(y+b)/2+') rotate('+u*180/Math.PI+')' }),
          transform: 'translate('+x+' '+y+')', d: 'M'+ux+' '+uy+shape, color, x: x+(i===0?-48:i===1?48:0),
          y: y+(i===2?dir*31:0)+10, color2: color, visible, content2: visible?angles[i]+'°':'？',
        });
      }),
    content2: step>=3&&pen(3, { line }),
  });
}
