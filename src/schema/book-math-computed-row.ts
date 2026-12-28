/** 孩子自选的数据决定这一整行的答案。提交、订正和制包探针共用入口，避免把示范值当成单格标准答案。 */
import type {MathPart} from './book-math-lesson.ts';
export function lawExample({tool}:MathPart){
  return tool.kind==='operationLaw'&&!tool.numbers?tool:undefined;
}
export const isNumberTable=({tool}:MathPart)=>tool.kind==='numberWorkshop'&&tool.mode==='举数';

export function computedRow(part:MathPart){
  const {tool}=part;
  if(tool.kind==='sampleLog')return tool;
  if(tool.kind==='chanceTable')return tool;
  if(tool.kind==='diceTrial'&&(tool.mode==='游戏'||tool.mode==='画图'))return tool;
  if(tool.kind==='areaPaint')return tool;
  if(tool.kind==='latticeArea'&&tool.task==='验证')return tool;
  if(tool.kind==='measureTrap'||tool.kind==='exchangeSheet'||tool.kind==='surveyProduct'||tool.kind==='bookPrice'||tool.kind==='splitProduct'||tool.kind==='numberWorkshop'&&isNumberTable(part))return tool;
  return lawExample(part);
}
