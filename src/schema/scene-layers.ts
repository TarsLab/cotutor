/**
 * 随书动景的两种画法。逐笔图层按分镜解析 @art，连续画页按单篇模板核对色卡、路径和落点。
 * 舞台按需引入本篇的检查项，制包和家庭安装检查所有引用。
 */
import { z } from 'zod';
import type { LandscapeDesign } from './book-scene.ts';
import { checkSceneLayers as plan, type SceneLayers as Layers } from './scene-layer-data.ts';
import { checkBrushes, type SceneBrushes } from './scene-brush-data.ts';
import { brushSlots } from './scene-brush-slots.ts';

export type { SceneBrushes };
export type SceneLayers = Layers | SceneBrushes;
export function checkSceneLayers(input: Layers, design?: LandscapeDesign): ReturnType<typeof plan>;
export function checkSceneLayers(input: unknown, design?: LandscapeDesign): ReturnType<typeof plan> | SceneBrushes;
export function checkSceneLayers(input: unknown, design?: LandscapeDesign) {
  const data = input as SceneLayers;
  if (data?.v !== 2) return plan(input,design);
  if (!Object.hasOwn(brushSlots,data.renderer)) throw Error('未登记的动景画笔');
  checkBrushes(data,design?.renderer ?? data.renderer,brushSlots[data.renderer]);
  return data;
}

export const SceneLayersSchema = z.custom<SceneLayers>(value => {
  try { checkSceneLayers(value); return true; }
  catch { return false; }
}, '动景图层、画笔参数或资源预算有误');
