/**
 * 跟学播放帧。宿主按编排画手势、播放语音和展示板书，只约定页面会读取的图面字段。
 * 其余图面参数原样传给随书画笔，完整题型、动作与示范由制稿端核对。
 */
import type { MathPicture } from './book-lesson-part.ts';
import type { ExploreTool } from './book-explore-source.ts';
import type { StudyData } from './book-study-source.ts';
import type { MultiplesPicture } from './book-lesson-geometry.ts';
import type { SquarePhase } from './book-squares.ts';
import type { Action } from './book-lesson-story.ts';

export type LessonPicture =
  | MathPicture
  | MultiplesPicture
  | { kind: 'explore'; tool: ExploreTool }
  | ({ kind: 'study'; index: number } & StudyData)
  | { kind: 'reasoning'; task: string; index: number }
  | { kind: 'array'; item: string; rows: number; cols: number }
  | { kind: 'timesLesson'; display: string }
  | { kind: 'connections' | 'review' | 'distance' | 'campus' | 'sorting' | 'sharingLesson' | 'relations' | 'practice'
      | 'arithmetic' | 'tracks' | 'pond' | 'word' | 'machine' | 'formula' | 'baskets' | 'deal' | 'sticks'
      | 'share' | 'berries' | 'columns' | 'week' | 'lotus' | 'cards' | 'petals' | 'objects' };

export interface LessonFrame {
  views?: import('./book-stage.ts').StageViews;
  presentation?: import('./book-presentation.ts').Presentation;
  instrument?: import('./book-teaching-tool.ts').TeachingToolRef;
  step: number;
  phase: SquarePhase;
  speech: string;
  ms: number;
  summary: string;
  title: string;
  picture: LessonPicture;
  caption: string;
  action?: Action;
  demo?: string[];
  // 按手指经过的顺序念，和整句配音共用当前小问的声音队列。
  counts?: string[];
}
