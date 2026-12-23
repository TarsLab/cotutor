/**
 * 课本跟学和答卷共用的题干。部分原书题分两行提问，翻回旧行时顶端只留两行共用的题意。
 */
import { bookPlan } from '../../schema/book-activity.ts';
import { SQUARES_ZONE } from '../../schema/book-squares.ts';

export const headings: Record<string, string[]> = {
  '39-1': ['把苹果平均分给两只小熊。', '把这些苹果每 2 个装一袋。'],
  '39-2': ['圈一圈，填一填。', '把圆片平均分成 3 份。'],
  '39-3': ['把牙刷装进盒子里。', '把牙刷平均装进盒子里。'],
  '74-1.1': ['你用的是哪句口诀？'],
  '74-1.2': ['2 个星期有多少天？', '3 个星期有多少天？'],
  '74-1.3': ['连一连。'],
  '74-2': ['翻到这两张卡片，你会说哪句口诀？'],
  '76-1.1': ['算一算。'],
  [SQUARES_ZONE]: ['每个图中有多少个小正方形？说一说你是怎样算的。'],
  '76-1.4': ['三个算式的得数相等，□ 里应填几？'],
  '76-1.5': ['找规律，填一填。'],
  '79-1.1': ['算一算，写在花瓣上。'],
  '79-1.2': ['看图列式计算。'],
  '79-1.3': ['先提出一个用乘法解决的问题，再写出算式。'],
  '79-1.4': ['填一填。'],
};

export function lessonHeading(zone: string) {
  const plan = bookPlan(zone);
  if (plan && 'heading' in plan) return plan.heading;
  if (headings[zone]?.length > 1) return zone === '74-1.2' ? '看月历，列式计算。' : '看图填空，列出算式。';
  return headings[zone]?.[0];
}
