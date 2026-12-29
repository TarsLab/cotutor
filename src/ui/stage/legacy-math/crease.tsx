/** 第一折后显示手里剩的纸，展开时按原纸位置画出全部折痕。答卷只展示孩子自己选的折法。 */
import {mathChoice} from '../../../schema/legacy-math/options.ts';
import {creaseLines,creaseWork,foldWays,type Crease} from '../../../schema/legacy-math/crease.ts';
import type {BookInk} from '../../../schema/index.ts';

function Sheet({tool,steps,progress}:{tool:Crease;steps:(string|undefined)[];progress:number}) {
  const w=tool.paper==='长方形'?452:256,h=256;
  const [one,open,two]=steps;
  const at=(n:number)=>Math.max(0,Math.min(1,progress-n));
  const unfolded=at(3);
  const a=one?(open==='先展开'?Math.max(0,at(1)-at(2)):at(1)*(1-unfolded)):0;
  const b=one&&two&&open?at(2)*(1-unfolded):0;
  const same=one===two;
  const size=(k:string)=>1-(one===k?a/2:0)-(two===k?b/(same?4:2):0);
  const x=w*(1-size('左右对折')),y=h*(1-size('上下对折'));
  const {vertical,horizontal}=creaseLines(unfolded>.5?steps:[one]);
  return <g transform={'translate('+(400-w/2)+' 42)'}>
    <rect width={w} height={h} rx="3" fill="#eff5f3" stroke="#92aaa6" strokeDasharray="8 8" strokeWidth="3"/>
    <rect x={x} y={y} width={w-x} height={h-y} rx="3" fill={b>.5?'#ffdfa8':a>.5?'#b5e2db':'#fff6d9'}
      stroke="#295a64" strokeWidth="4"/>
    {progress>=2&&a<.01&&b<.01&&<>
      {vertical.map(n=><path key={n} d={'M'+n*w/4+' 0V'+h} stroke="#0b7668" strokeDasharray="12 6" strokeWidth="6"/>)}
      {horizontal.map(n=><path key={n} d={'M0 '+n*h/4+'H'+w} stroke="#a55117" strokeDasharray="12 6" strokeWidth="6"/>)}
    </>}
  </g>;
}
export function CreasePicture({tool,step,fraction}:{tool:Crease;step:number;fraction:number}) {
  return <Sheet tool={tool} steps={creaseWork(tool).keys.map(k=>k[0])} progress={step+fraction}/>;
}
export function CreasePreview({tool,ink}:{tool:Crease;ink:BookInk['ink'][]}) {
  const steps=foldWays.map((ways,i)=>mathChoice(ink[i],ways));
  const open=steps[1]==='先展开',done=steps.every(Boolean);
  const progress=done?4:!steps[0]?0:open?3:2;
  return <div data-paper-nav="" style={{width:'min(100%, 500px)',margin:'0 auto',textAlign:'center'}}>
    <svg viewBox="0 0 800 340" style={{width:'100%',display:'block'}} aria-label="对折后的纸">
      <Sheet tool={tool} steps={steps} progress={progress}/>
    </svg>
    <small>{done?'两次都折好，展开看看折痕':!steps[0]?'先选第一折的方向':open?'第一次的折痕':'第一折后手里的纸'}</small>
  </div>;
}
