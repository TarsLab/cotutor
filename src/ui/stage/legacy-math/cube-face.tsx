/** 连线点和积木画板共用的平面视图。单独显示投影时不加载试搭、转体和三格联动画板。 */
import {cubeRows} from '../../../schema/legacy-math/cube-views.ts';

export function CubeFace({s}:{s:string}){
  const rows=cubeRows(s),w=rows[0].length,h=rows.length,d=Math.min(67,198/w,159/h);
  return <g transform={'translate('+(-d*w/2)+' '+(-d*h/2)+')'}>
    {rows.map((r,i)=>r.map((v,j)=>{
      if(!v||v===2&&r[j-1]===2)return null;
      const a=v===2?r.slice(j).filter(x=>x===2).length:1;
      return <rect key={i*10+j} x={j*d} y={i*d} width={a*d} height={d} fill={v===2?'#ffcc99':'#afe2d4'}
        stroke={v===2?'#975125':'#276e6a'} strokeWidth="3"/>;
    }))}
  </g>;
}
