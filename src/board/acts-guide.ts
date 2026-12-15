/** 服务端拼课堂系统提示时读取出厂动作说明。只有开了拼音字卡的活动才示范摆字卡，免得课本问字时照抄作业本的动作。 */
import { readFileSync } from 'node:fs';
import { stripHumanNotes } from '../shared/human-notes.ts';

export function actsGuide(cards?: string): string {
  const guide = stripHumanNotes(readFileSync(new URL('../../assets/动作怎么写.md', import.meta.url), 'utf8')).trim();
  return cards === 'pinyin' ? guide : guide.split('\n').filter(line => !line.includes('[[摆 字卡 ')).join('\n');
}
