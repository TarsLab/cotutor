/** 数位表、听数与拨数使用同组答格，听数只在这里请求音频。 */
import type { Row } from './types.ts';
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

export function before({ part, group, ids, scratch, saveNote, input }: Row) {
  const { plan, zone, voice, field, at, change, disabled } = input;
  return <>
    {part.tool.kind === 'placeValue' && part.tool.listen &&
      <Listen zone={zone} start={plan.starts[plan.parts.indexOf(part)]} voice={voice} disabled={disabled}/>}
    {part.tool.kind === 'placeValue' && <PlaceValueLab tool={part.tool} blanks={part.blanks}
      ids={ids} {...{ disabled, at, change }}/> }
    {part.tool.kind === 'placeValue' && part.tool.round && <div className="bk-math-fields">
      <div className="bk-math-field"><span>约是</span>{field(group,1)}<span>{part.tool.round===4?'万':'亿'}</span></div>
    </div>}
    {part.tool.kind === 'placeValue' && part.tool.wheel &&
      <NumberWheel disabled={disabled} size={String(part.tool.n).length} ink={at(scratch)}
        onChange={saveNote}/>}
  </>;
}
