/** 独立保存的试算和调查笔记。与不落盘的随书试做分开，切问后仍能取回。 */
import type { Row } from './types.ts';
import { PaceLab } from '../book-math-pace.tsx';
import { TunnelLab } from '../book-math-tunnel.tsx';
import { AreaStripLab } from '../book-math-area-strip.tsx';
import { PaperAreaLab } from '../book-math-paper-area.tsx';
import { LocalWeekLab } from '../book-math-local-week.tsx';
import { LunchTrayLab } from '../book-math-lunch-tray.tsx';
import { LunchPollLab } from '../book-math-lunch-poll.tsx';
import { TwoKindsLab } from '../book-math-two-kinds.tsx';
import { BatchScaleLab } from '../book-math-batch-scale.tsx';

export function before({ part, id, scratch, saveNote, input }: Row) {
  const { at, change, note, disabled } = input;
  return <>
    {part.tool.kind === 'paperArea' && <PaperAreaLab tool={part.tool} disabled={disabled} id={scratch}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'pace' && <PaceLab tool={part.tool} disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'tunnel' && <TunnelLab disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'areaStrip' && <AreaStripLab tool={part.tool} disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'localWeek' && <LocalWeekLab disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'lunchTray' && <LunchTrayLab tool={part.tool} disabled={disabled}
      id={part.tool.mode==='配餐'?id:undefined}
      ink={at(part.tool.mode==='配餐'?id:scratch)}
      onChange={ink=>part.tool.kind==='lunchTray'&&part.tool.mode==='配餐'?change(id,ink):note(scratch,ink)}/>}
    {part.tool.kind === 'lunchPoll' && <LunchPollLab tool={part.tool} disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'twoKinds' && <TwoKindsLab tool={part.tool} disabled={disabled}
      ink={at(scratch)} onChange={saveNote}/>}
    {part.tool.kind === 'batchScale' && <BatchScaleLab tool={part.tool}
      disabled={disabled} ink={at(scratch)} onChange={saveNote}/>}
  </>;
}
