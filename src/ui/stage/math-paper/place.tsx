/** 数位表、听数与拨数共用一行。声明式答卷和旧稿使用同一组原格，听数只在这里请求音频。 */
import type { AnswerProps, AnswerRow } from '../book-paper-features.ts';
import { placeMark } from '../../../schema/book-math-place-value.ts';
import { lessonExtras } from '../../../schema/book-squares.ts';
import { PlaceValueLab } from '../book-math-place-value.tsx';
import { useEffect, useState } from 'react';
import type { GridVoice } from '../book-grid-voice.ts';
import { NumberWheel } from '../book-math-number-wheel.tsx';

function Listen({zone,start,voice,disabled}:{zone:string;start:number;voice?:GridVoice;disabled:boolean}) {
  const [playing,play]=useState(false);
  useEffect(()=>()=>voice?.endNumber(),[voice]);
  return <div className="bk-math-options">
    {voice&&<button type="button" disabled={disabled||playing} onClick={()=>{
      play(true);
      void voice.listenNumber(zone,start).finally(()=>play(false));
    }}>{playing?'听一听…':'听老师读数'}</button>}
    <small>也可以请家人照书读</small>
  </div>;
}

// 点高位留下的空位可以回读和续写，补齐后才把这一格交给老师。选择和手写仍按原格收卷。
export function complete(ink: AnswerProps['ink'], slot: AnswerProps['slot']) {
  if (slot.codec !== 'place@1') return false;
  const { entry, label } = slot;
  return entry === 'choice' || entry === 'digits' || !!placeMark({ kind: 'placeKeys', entry, label }, ink);
}

export function before({ part, group, ids, input }: AnswerRow) {
  const { plan, zone, voice, at, change, disabled, note } = input;
  const { tool, blanks } = part;
  if (tool.kind !== 'placeValue') throw Error('数位表控件与答格不符');
  const scratch = lessonExtras(zone, group)[2];
  return <>
    {tool.listen &&
      <Listen zone={zone} start={plan.starts[plan.parts.indexOf(part)]} voice={voice} disabled={disabled}/>}
    <PlaceValueLab {...{ tool, blanks, ids, disabled, at, change }}/>
    {tool.wheel && <NumberWheel disabled={disabled} size={String(tool.n).length} ink={at(scratch)}
      onChange={ink => note(scratch, ink)}/>}
  </>;
}

export function fields({ part: { tool, blanks }, input, group }: AnswerRow) {
  if (tool.kind !== 'placeValue') return;
  if (tool.round) return <div className="bk-math-fields">
    <div className="bk-math-field"><span>约是</span>{input.field(group, 1)}<span>{tool.round === 4 ? '万' : '亿'}</span></div>
  </div>;
  if (blanks[0]?.kind === 'placeKeys' || tool.mode === '数位' || tool.mode === '单位') return null;
}
