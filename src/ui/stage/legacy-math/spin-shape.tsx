/** 旋转规律与运动演示共用的轮廓。单独选图无需加载拖动副本的叠图控件。 */
import type { Motion } from '../../../schema/legacy-math/motion.ts';

const ink='#224e67', blue='#176e94', fire='#c5462f';

export function SpinShape({item}:{item:Motion['item']}) {
  if (item==='clock') return <path d="M0 10V-94M-12 -85L0 -113L12 -85Z" fill={ink} stroke={ink} strokeWidth="9" strokeLinejoin="round"/>;
  if (item==='quarter') return <g>
    <circle r="114" fill="#fafdff" stroke={ink} strokeWidth="4"/>
    <path d="M0 0H-114A114 114 0 0 1 0 -114Z" fill="#78d5c9"/>
    <path d="M-114 0H114M0 -114V114" stroke={ink} strokeWidth="4"/>
  </g>;
  if (item==='triangle') return <path d="M-82 -82V82H82Z" strokeWidth="4" stroke={ink} fill="#abe1db"/>;
  if (item==='wind') return <>{[0,90,180,270].map((a,i)=>
    <g key={a} transform={'rotate('+a+')'}><path d="M0 0Q-28 -71 0 -123L62 -61Z"
      fill={['#f6bb49','#64bdaf','#e97759','#6daed2'][i]} stroke={ink} strokeWidth="2"/>
      <path d="M0 0L0 -122Q14 -60 62 -61Z" fill="#fff" opacity=".34"/></g>)}</>;
  if (item==='rotor') return <>{[0,120,240].map(a=>
    <path key={a} d="M-5 0L-10 -126Q6 -134 13 -121L8 0Z" transform={'rotate('+a+')'} fill={a?blue:fire} stroke={ink} strokeWidth="2"/>)}</>;
  return <>
    <circle r="116" fill={item==='top'?'#eff7fb':'#fbf7e1'} stroke={ink} strokeWidth="5"/>
    {[0,45,90,135].map(a=><path key={a} d="M0 -115V115" stroke={item==='top'?'#9ac9d0':'#da9f25'} strokeWidth="5" transform={'rotate('+a+')'}/>)}
    {item==='top'&&[36,76].map(r=><circle key={r} r={r} fill="none" stroke={blue} strokeWidth="3"/>)}
  </>;
}
