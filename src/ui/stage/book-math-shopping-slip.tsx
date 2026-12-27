/** 左边核对商品，右边逐项累计。实付与找零使用不同的字段和算式，逐次操作后才显出下一行。 */
import {slipWork,moneyText,type ShoppingSlip} from '../../schema/book-math-shopping-slip.ts';
export function ShoppingSlipPicture({tool:t,step,fraction}:{tool:ShoppingSlip;step:number;fraction:number}){
  const {sample:w}=slipWork(t),k=Math.floor(step+fraction),n=w.indices.length;
  const {offer,cash,items}=t,index=Math.min(k,n)-1;
  return <g fontSize="29" fill="#174666" textAnchor="middle">
    <text x="226" y="39">{t.pair?'例如选这两件':'购买清单'}（元）</text>
    {items.map((v,i)=>{
      const j=w.indices.indexOf(i),active=j>=0&&k>j;
      return <g key={i}>
        <rect x="43" y={58+i*62} width="367" height="55" rx="9" fill={active?'#d5efe7':'#ecf3f9'}/>
        <text x="152" y={96+i*62}>{v.name}</text>
        <text x="327" y={96+i*62}>{v.price}</text>
      </g>;
    })}
    <text x="595" y="49" fontSize="26">{offer?'每满'+offer.every+'元减'+offer.off+'元':'收到现金'+cash+'元'}</text>
    {index>=0&&<text x="595" y="103" fill="#05665b">{k<n?'小计':offer?'原价':'应收'}　{w.sums[index]}元</text>}
    {offer&&k>n&&<>
      <text x="595" y="162">{w.times}个满{offer.every}元</text>
      <text x="595" y="212">可减　{w.times}×{offer.off}＝{w.cut}元</text>
    </>}
    {k>n+Number(!!offer)&&<text x="595" y="281" fontSize="34" fill="#9a3d11">{offer?'实付　'+w.due:'找零　'+moneyText(w.change)}元</text>}
  </g>;
}
