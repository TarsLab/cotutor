/**
 * 通用一一配对格。点号与旧连线原笔共用，未配完的线也要保存。改连可能同时挤掉两条线，
 * 撤销须恢复这一步之前的整组配对。重开答卷后按已有原笔逐条撤回。
 */
import { useState } from 'react';
import { matchGraph, readMatch } from '../../../schema/book-math-network.ts';
import { NetworkPaper } from '../book-math-network.tsx';
import type { AnswerProps } from '../book-paper-features.ts';

type Ink = AnswerProps['ink'];

export function complete(ink: Ink, slot: AnswerProps['slot']) {
  return slot.codec === 'links@1' && readMatch(slot, ink)?.length === slot.split;
}

export function Control({ id, slot, view, ink, disabled, edit, change }: AnswerProps) {
  const [history, remember] = useState<Ink[]>([]);
  if (view.kind !== 'links' || slot.codec !== 'links@1') throw Error('连线控件与答格不符');
  const write = (next: Ink) => {
    remember(old => [...old, ink]);
    change(next);
  };
  const undo = history.length || ink.length ? () => {
    // 重开后逐条取掉旧线也属于撤销，不能把刚取掉的线又压回撤销栈。
    change(history.at(-1) ?? ink.slice(0, -1));
    if (history.length) remember(old => old.slice(0, -1));
  } : undefined;
  return <NetworkPaper g={matchGraph(slot)} {...{ id, ink, disabled }} onChange={write} match={{ edit, undo }}/>;
}
