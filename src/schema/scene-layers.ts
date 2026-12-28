/**
 * 随书动景的逐笔图层按分镜解析 @art，连页动景核对完整的绘制编排。
 * 舞台按需引入本篇的检查项，制包和家庭安装检查所有引用。
 */
import { z } from 'zod';
import type { LandscapeDesign } from './book-scene.ts';
import { checkSceneLayers as plan, type SceneLayers as Layers } from './scene-layer-data.ts';
import { linkScore, type Animation } from './animation-score.ts';
import { animationRenderers } from './scene-renderers.ts';

export type SceneLayers = Layers | Animation;
export function checkSceneLayers(input: Layers, design?: LandscapeDesign): ReturnType<typeof plan>;
export function checkSceneLayers(input: unknown, design?: LandscapeDesign): ReturnType<typeof plan> | Animation;
export function checkSceneLayers(input: unknown, design?: LandscapeDesign) {
  const data = input as SceneLayers;
  if (data?.v === 3) {
    if (!Object.hasOwn(animationRenderers,data.renderer)) throw Error('未登记的动景编排');
    linkScore(data,design?.renderer ?? data.renderer);
    return data;
  }
  return plan(input,design);
}

export const SceneLayersSchema = z.custom<SceneLayers>(value => {
  try { checkSceneLayers(value); return true; }
  catch { return false; }
}, '动景图层、连页编排或资源预算有误');
