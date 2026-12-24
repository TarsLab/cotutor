/**
 * 第 36 版及以前的课页没有随书跟学稿。只有家庭服务和制作工具还原旧稿，
 * 舞台直接用家庭服务下发的分句，不能在等待新稿时补读旧词。
 */
import { legacyWords } from './book-lesson-v36.ts';
import grid from './book-grid-v36.json' with { type: 'json' };
import pages from './book-page-v36.json' with { type: 'json' };

declare const __COTUTOR_STAGE__: boolean;
export const legacyBook = typeof __COTUTOR_STAGE__ !== 'undefined' && __COTUTOR_STAGE__ ? undefined
  : { grid, pages, lesson: legacyWords };
