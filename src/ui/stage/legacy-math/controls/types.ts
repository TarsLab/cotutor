/**
 * 答卷扩展只在本卷用到时导入。宿主分配真实格号，区分原笔和另存的笔记。
 * 控件返回 undefined 时交还给普通字段，返回 null 时这一格已经在图上作答。
 */
import type { ReactNode } from 'react';
import type { MathPart, MathBlank } from '../../../../schema/book-lesson-part.ts';
import type { Props } from '../../book-instrument-paper.tsx';

export interface Row {
  input: Props;
  part: MathPart;
  rows: MathPart[];
  group: number;
  id: string;
  ids: string[];
  scratch: string;
  write(ink: ReturnType<Props['at']>): void;
  saveNote(ink: ReturnType<Props['at']>): void;
  field(index: number): ReactNode;
}

export interface Feature {
  before?(row: Row): ReactNode;
  after?(row: Row): ReactNode;
  crop?(row: Row, image: ReactNode): ReactNode;
  fields?(row: Row): ReactNode;
  cell?(row: Row, index: number, blank: MathBlank): ReactNode;
  control?(row: Row, id: string, blank: MathBlank): ReactNode;
  digit?(part: MathPart, index: number): boolean;
  draft?(part: MathPart): boolean;
}
