/**
 * 跟学演示两张卡的去向。独立作答由两人轮流摸牌、选择数位。
 * 摸牌后只允许改放的位置，选比较符号以后仍可回看整局，不自动亮出胜负。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { gameExample, players, posX, readDeal, signs, takeCard, playCard,
  type DigitGame } from '../../schema/book-math-digit-game.ts';
import { units } from '../../schema/book-math-place-value.ts';
import './book-math-digit-game.css';

export function DigitGamePicture({step,fraction}:{tool:DigitGame;step:number;fraction:number}){
  const shown=step+fraction,turn=step===1||step===2;
  return <g textAnchor="middle" fill="#163b4a" fontWeight="600">
    <text x="443" y="55" fontSize="28">{step<3?'摸到的数字，可以放在哪一位？':'从左向右看，先比哪一位？'}</text>
    {gameExample.map((v,j)=><g key={j}>
      <text x={92} y={139+j*110} fontSize="34">{players[j]}</text>
      {Array.from(v,(s,i)=>{
        const x=posX(i), y=127+j*110;
        const fixed=j===0?i===0:i===6;
        const appear=fixed?0:j===0&&i===1?2:j===1&&i===0?3:3.1+.8*i/6;
        return <g key={i}>
          <rect x={x-36} y={y-41} width="72" height="82" rx="9" fill={fixed?'#daede9':step>=4&&i===2?'#ffe3a5':'#fffefa'}
            stroke={j?'#476992':'#146a60'} strokeWidth="3"/>
          {shown>=appear-.05 && <text x={x} y={y+15} fontSize="46">{s}</text>}
        </g>;
      })}
    </g>)}
    {turn && fraction<.95 && <g transform={'translate('+(123+(posX(2-step)-123)*fraction)+' '+(48+(79+(step-1)*110)*fraction)+')'}>
      <rect x="-32" y="-37" width="64" height="74" fill="#ffe3a5" stroke="#9c6717" strokeWidth="3" rx="9"/>
      <text y="15" fontSize="44">{step===1?'8':'9'}</text>
    </g>}
  </g>;
}
type Props={id:string;disabled:boolean;ink:Point[][];onChange(v:Point[][]):void};
export function DigitGameLab({id,disabled,ink,onChange}:Props) {
  const d=readDeal(ink)??readDeal([])!;
  const {player,hand,choice,done}=d;
  const last=ink.length-1;
  return <div className="bk-digit-game" data-paper-cell={id}>
    <div className="bk-dg-play" aria-live="polite">
      {done?'从甲读到乙，选一个比较符号':<>
        <b>{players[player]}的回合</b>
        {hand===undefined?<button type="button" disabled={disabled}
          onClick={()=>onChange(takeCard(ink,Math.random()))}>摸一张</button>:<><b className="bk-dg-hand">{hand}</b>点空格放下</>}
      </>}
    </div>
    {d.rows.map((row,j)=><div key={j}>
      <div className="bk-dg-title">{players[j]}{!done&&player===j?' · 轮到你了':''}</div>
      <div className="bk-dg-row">
        {row.map((digit,i)=><button type="button" key={i} aria-label={players[j]+'的'+units[6-i]+'位，'+(digit||'空')}
          data-fixed={j===0?i===0:i===6} disabled={disabled || hand===undefined || j!==player || !!digit}
          onClick={()=>onChange(playCard(ink,i+1))}>{digit||'　'}</button>)}
      </div>
    </div>)}
    {done&&<div className="bk-dg-compare">
      <b>{d.rows[0].join('')}</b><span>{choice||'□'}</span><b>{d.rows[1].join('')}</b>
      <div className="bk-math-options">
        {signs.map((s,i)=><button type="button" key={s} disabled={disabled} aria-pressed={s===choice}
          onClick={()=>onChange([...ink.slice(0,12),[[11,i+1]]])}>{s}</button>)}
      </div>
    </div>}
    <div className="bk-math-options">
      {!done && <span>还剩 {d.left.reduce((a,b)=>a+b)} 张牌</span>}
      {!choice && hand===undefined && last>=0 && <button type="button" disabled={disabled}
        onClick={()=>onChange([...ink.slice(0,last),[[0,ink[last][0][1]]]])}>重放刚才的牌</button>}
      {done&&<button type="button" disabled={disabled} onClick={()=>onChange([])}>再来一局</button>}
    </div>
  </div>;
}
