/** 跟学固定点位、首位再交换。试摆只列出孩子亲手组成的数，相同数只保留一张，撤下后可重摆。 */
import { useState } from 'react';
import { canAppendCard,cardRows,type DecimalCards } from '../../schema/book-math-decimal-cards.ts';
import './book-math-decimal-cards.css';

export const DecimalCardsPicture = { cardRows };
export function DecimalCardsLab({tool:t}:{tool:DecimalCards}){
  const [current,set]=useState(''),[saved,record]=useState<string[]>([]);
  const known=saved.includes(current);
  return <div className="bk-decimal-cards" data-paper-nav="">
    <div>四张都用到，点的两边都要有数字</div>
    <div role="group" aria-label="数字卡和小数点卡">
      {[...t.digits,'.'].map(v=><button type="button" key={v}
        aria-label={v==='.'?'小数点卡':v+'号卡'} disabled={!canAppendCard(t.digits,current,v)}
        onClick={()=>set(current+v)}>{v}</button>)}
    </div>
    <output aria-live="polite">{current.padEnd(4,'_')}</output>
    <div>
      <button type="button" disabled={!current} onClick={()=>set(current.slice(0,-1))}>退一张</button>
      <button type="button" disabled={!current} onClick={()=>set('')}>重新摆</button>
      <button type="button" disabled={current.length!==4||known} onClick={()=>{record([...saved,current]);set('')}}>{known?'已记下':'记下来'}</button>
    </div>
    {saved.length>0&&<>
      <div>已记 {saved.length} 个，点一个可以撤下</div>
      <div role="group" aria-label="我摆的小数">
        {saved.map(v=><button type="button" key={v} onClick={()=>record(saved.filter(n=>n!==v))}>{v}</button>)}
      </div>
    </>}
  </div>;
}
