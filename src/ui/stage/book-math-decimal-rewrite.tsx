/** 原数与新写法逐位相对。整数后添零时不画竖的对齐线，避免把不再同位的数字当成相同的值。 */
import {rewriteWork,type DecimalRewrite} from '../../schema/book-math-decimal-rewrite.ts';
export function DecimalRewritePicture({tool:t,step,fraction}:{tool:DecimalRewrite;step:number;fraction:number}){
  const {after,n,x,common,compare}=rewriteWork(t),p=step+fraction;
  const ink='#174767',green='#036658',orange='#974814';
  const row=(value:string,y:number,original:boolean)=><g transform={'translate(0 '+y+')'}>
    {[...value].map((v,i)=>{
      const changed=i>=common&&p>=1;
      return <g key={i} transform={'translate('+x(i)+' 0)'}>
        <rect x="-26" y="-39" width="52" height="78" rx="8" fill={changed?'#ffe5c5':v==='.'?'#daf2e5':'#e6f1fa'}/>
        <text y="17" fontSize="53" fill={changed?orange:v==='.'?green:ink}>{v}</text>
        {original&&changed&&p>=2&&<path d="M-19 30L20 -31" stroke={orange} strokeWidth="4"/>}
      </g>;
    })}
  </g>;
  return <g textAnchor="middle" fill={ink} fontSize="28">
    {row(t.value,76,true)}
    {p>=1&&<text x="400" y="157">{t.mode==='化简'?'只去掉小数末尾的零':t.mode==='添零'?'末尾直接添一个 0':'写成'+t.mode+'小数'}</text>}
    {p>=2&&row(after,217,false)}
    {p>=3&&<text x="400" y="309" fontSize="32" fill={green}>{compare==='＝'?'大小不变':'原数的 10 倍'}</text>}
    {p>=1&&p<2&&n>t.value.length&&<rect x={x(common)-25} y="178" width={58*(n-common)-6} height="78"
      rx="8" stroke={orange} strokeWidth="2" fill="none" strokeDasharray="6 5"/>}
  </g>;
}
