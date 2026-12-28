/**
 * 0.6.11 及更早的旧课不含编排。只有这些课才打开对应的冻结数据，用当时的色卡和路径还原旧版。
 * 不把新版画面降级到旧模板，也不从网络获取可执行文件。
 */
import type { Animation, Step } from '../../schema/animation-score.ts';
import { checkBrushes, type BrushSlots, type SceneBrushes } from '../../schema/scene-brush-data.ts';

type Defaults=Pick<SceneBrushes,'palette'|'paths'|'marks'>;
export type Snapshot={spec:BrushSlots;defaults:Defaults;score:Step};
export async function legacyAnimation(renderer:Animation['renderer'],layers?:SceneBrushes):Promise<Animation>{
  const snapshot:Snapshot=(await import(`../../../assets/scene-v2/${renderer}.json`)).default;
  return restoreScore(renderer,snapshot,layers);
}
export function restoreScore(renderer:Animation['renderer'],snapshot:Snapshot,layers?:SceneBrushes):Animation{
  if(layers)checkBrushes(layers,renderer,snapshot.spec);
  const legacy=layers??snapshot.defaults;
  function resolve(step:Step):Step{
    if(!Array.isArray(step))return step;
    if(step[0]!=='@')return step.map(resolve);
    const v=legacy[step[1] as keyof Defaults][step[2] as number];
    return typeof v==='string'?v:['array',...v];
  }
  return {v:3,renderer,speed:layers?.speed??1,score:resolve(snapshot.score)};
}
