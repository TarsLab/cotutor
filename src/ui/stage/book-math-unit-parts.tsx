/** 米尺上沿给出整体和放大段的实际大小，下沿按间隔数小格。百格按原图自下而上数完一列再换列。 */
import type { MathPanel } from './book-math-pen.ts';
import {partWork,type UnitParts} from '../../schema/book-math-unit-parts.ts';
export function UnitPartsPicture({ pen, tool: t, step, fraction }: MathPanel<UnitParts>) {
  const {parts,amount}=t,{grid,bar,metre,decimal,ticks,x,unit}=partWork(t);
  const zoom=metre&&parts>10;
  const n=step+fraction-Number(zoom),selected=Math.max(0,Math.min(amount,Math.round((n-1)*amount)));
  const blue='#22597a',green='#017268',orange='#ad4e0b';
  const p=grid?560:245,y=grid?132:262;
  return pen(0, {
    blue,
    content: grid?pen(1, {
        content: Array.from({length:100},(_,i)=>pen(2, { i, x: 61+26*Math.floor(i/10), y: 267-26*(i%10), fill: i<selected?'#77cfbe':i<amount?'#c3e4f2':'white' })),
      }):<>
        {zoom?pen(3, {
          parts, width: 630*ticks/parts, content: n>=0&&pen(4, { d: 'M85 79v32M'+(85+630*ticks/parts)+' 79L715 111' }),
        }):pen(5, { content: metre?'1 米':'一个整体' })}
        {n>=0&&(bar?pen(6, {
          content: Array.from({length:10},(_,i)=>pen(7, { x: x(i), i, fill: i<selected?'#69ccb7':i<amount?'#b2e2f4':'white' })),
        }):pen(8, {
            width: x(selected)-85, blue,
            content: Array.from({length:ticks+1},(_,i)=>pen(9, {
              i, d: 'M'+x(i)+' 117v'+(i%5?19:38), blue,
              content: i%5===0&&pen(10, { x: x(i), i, content: i===ticks&&metre?unit:'' }),
            })),
            d: 'M'+x(amount)+' 114l-10 -16h20Z', orange,
          }))}
      </>,
    content2: n>=2&&pen(11, { p, y, green, content: metre?amount+unit:amount+'份' }),
    content3: n>=3&&!grid&&pen(12, { green }),
    content4: n>=3&&pen(13, {
        transform: 'translate('+(grid?490:416)+','+(grid?229:y)+')', green, amount, green2: green, parts,
        content: metre&&pen(14),
      }),
    content5: n>=4&&pen(15, { grid, y: (grid?229:y)+12, orange, decimal, content: metre?'米':'' }),
  });
}
