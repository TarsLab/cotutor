/** 用小方角表示题中给的直角。相等的边作相同的短线记号，未知角要到计算时才揭开。 */
import {angleWork,type TriangleAngles} from '../../schema/book-math-triangle-angles.ts';
export function TriangleAnglesPicture({tool,step}:{tool:TriangleAngles;step:number;fraction:number}){
  const {angles,ps,dir,given,line}=angleWork(tool);
  return <g fontSize="29" textAnchor="middle">
    <polygon points={ps.join(' ')} fill="#f1f8ff" stroke="#2e688c" strokeWidth="4" strokeLinejoin="round"/>
    {ps.map(([x,y],i)=>{
      const [a,b]=ps[(i+1)%3],[c,d]=ps[(i+2)%3];
      const u=Math.atan2(b-y,a-x),v=Math.atan2(d-y,c-x);
      const mark=tool.mode!=='两角'&&(i!==0||tool.mode==='等边');
      const visible=given[i]||step>=3||(step>=2&&tool.mode==='底角'&&i===1);
      const color=given[i]?'#144e6e':'#a04212';
      const right=visible&&angles[i]===90;
      const r=right?18:32,ux=r*Math.cos(u),uy=r*Math.sin(u),vx=r*Math.cos(v),vy=r*Math.sin(v);
      const shape=right?'l'+vx+','+vy+'l'+(-ux)+','+(-uy):'A'+r+' '+r+' 0 0 '+(dir===1?1:0)+' '+vx+' '+vy;
      return <g key={i}>
        {mark&&<path transform={'translate('+(x+a)/2+' '+(y+b)/2+') rotate('+u*180/Math.PI+')'}
          d="M0 -11v22" stroke="#017568" strokeWidth="5"/>}
        <path transform={'translate('+x+' '+y+')'} d={'M'+ux+' '+uy+shape} stroke={color} fill="none" strokeWidth="3"/>
        <text x={x+(i===0?-48:i===1?48:0)} y={y+(i===2?dir*31:0)+10}
          fill={color} fontWeight={visible?'normal':'bold'}>{visible?angles[i]+'°':'？'}</text>
      </g>;
    })}
    {step>=3&&<text x="400" y="318" fill="#143b55">{line}</text>}
  </g>;
}
