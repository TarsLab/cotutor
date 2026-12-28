/**
 * 随书动景图层。制包、安装先检查数据本身，再以对应的单篇稿校验 @art 引用。
 * 舞台也使用同一个有界解析器，避免把整套制稿契约带进浏览器。
 */
import { z } from 'zod';
import { checkSceneLayers, type SceneLayers } from './scene-layer-data.ts';
export { checkSceneLayers, type SceneLayers };

export const SceneLayersSchema = z.custom<SceneLayers>(value => {
  try { checkSceneLayers(value); return true; }
  catch { return false; }
}, '动景图层、画笔参数或资源预算有误');
