/** 服务端拼课堂系统提示时读取出厂动作说明。作业本的专用动作只递给声明了相应能力的 activity。 */
import { readFileSync } from 'node:fs';
import { stripHumanNotes } from '../shared/human-notes.ts';

export function actsGuide(cards?: string, answers?: string): string {
  const guide = stripHumanNotes(readFileSync(new URL('../../assets/动作怎么写.md', import.meta.url), 'utf8')).trim();
  return guide.split('\n').filter(line => (cards === 'pinyin' || !line.includes('[[摆 字卡 ')) &&
    (answers === 'direct' || !line.includes('[[答 '))).join('\n');
}
