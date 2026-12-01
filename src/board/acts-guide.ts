/** 服务端拼课堂系统提示时读取出厂动作说明，去掉给开发者的注释。 */
import { readFileSync } from 'node:fs';
import { stripHumanNotes } from '../shared/human-notes.ts';

export function actsGuide(): string {
  return stripHumanNotes(readFileSync(new URL('../../assets/动作怎么写.md', import.meta.url), 'utf8')).trim();
}
