/** 跟学时显示纸片的示范记录，独立作答的梯形按孩子自己的长度变化，面积一格只回显原笔。 */
import type {Point} from '../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../schema/book-math-decimal-keys.ts';
import {trapExample,trapDemo,type MeasureTrap} from '../../schema/book-math-measure-trap.ts';
function Sheet({values,part,lab=false}:{values:string[];part:number;lab?:boolean}){
  const [,a,b,h]=values;
  const sized=[a,b,h].every(s=>Number(s)>0);
  const scale=sized?Math.min(450/Math.max(+a,+b),169/Number(h)):1;
  const u=sized?Number(a)*scale:236,v=sized?Number(b)*scale:396,d=sized?Number(h)*scale:152;
  const top=141-d/2,base=141+d/2;
  return <g fontSize={lab?38:30} textAnchor="middle" fill="#153c5c">
    <polygon points={[[400-u/2,top],[400+u/2,top],[400+v/2,base],[400-v/2,base]].join(' ')}
      fill="#d7edf5" stroke="#174971" strokeWidth="4"/>
    {part>=1&&<>
      <path d={'M'+(400-u/2)+','+top+'h'+u+'M'+(400-v/2)+','+base+'h'+v} stroke="#af5418" strokeWidth="6"/>
      <text x="400" y={top-15} fontSize={Math.min(lab?37:30,540/a.length)}>{a}厘米</text>
      <text x="400" y={base+39} fontSize={Math.min(lab?37:30,540/b.length)}>{b}厘米</text>
    </>}
    {part>=2&&<>
      <path d={'M400,'+top+'v'+d} stroke="#087168" strokeWidth="4" strokeDasharray="7 6"/>
      {v>36&&d>18&&<path d={'M400,'+(base-16)+'h16v16'} stroke="#087168" strokeWidth="4" fill="none"/>}
      <text x="422" y="151" fill="#076b62" stroke="white" strokeWidth="5" paintOrder="stroke" textAnchor="start"
        fontSize={Math.min(lab?37:30,340/(h.length+4))}>{h}厘米</text>
    </>}
  </g>;
}
export function MeasureTrapPicture({step,fraction}:{tool:MeasureTrap;step:number;fraction:number}){
  const p=step+fraction;
  return <g>
    <Sheet values={trapExample} part={p}/>
    <text x="400" y="311" fontSize="29" fill="#183f69" textAnchor="middle">{p>=4?trapDemo.slice(1).join(' = '):p>=3?trapDemo[1]:trapDemo[0]}</text>
  </g>;
}
export function MeasureTrapLab({input}:{input:Point[][][]}){
  const values=input.map(s=>decimalKeysMark('等值',s)??'□');
  return <div data-paper-nav style={{width:'100%',maxWidth:580,textAlign:'center',color:'#173f65'}}>
    <div>把量到的数标在图上</div>
    <svg role="img" aria-label="按自己记录的上底、下底和高画出的示意图" viewBox="75 -8 650 297">
      <Sheet lab values={values} part={2}/>
    </svg>
  </div>;
}
