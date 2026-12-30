/** 例题回放只需要目标框、尺寸和已到达的演示动作。制包回放和舞台都在传入解释器前截断后续步骤。 */
import type { BookExplanation } from './book-explanation.ts';
import type { Box } from './lesson.ts';

export interface ViewPlay { id: string; method: string; from: number; fraction: number; clip?: 'peek' | 'hint' | 'part' }

export function exampleInput({ script, box, sy, pageRatio, regions, paper }: {
  script: BookExplanation; box: Box; sy: number; pageRatio: number; regions: { id: string; box: Box }[];
  paper?: { width: number; height: number };
}, play: ViewPlay, step: number, example: boolean, texture: boolean) {
  const { methods, targets, grids, array } = script;
  const method = methods.find(m => m.id === play.method)!;
  const steps = method.steps.slice(0, step + 1).map(({ say, caption, ...rest }) => rest);
  const selected = { id: method.id, steps };
  const first = methods[0];
  const drawing = { targets, grids, array, methods: first === method ? [selected] :
    [{ id: first.id, steps: [{ tool: first.steps[0].tool }] }, selected] };
  return { guide: { box, sy, pageRatio, regions: regions.map(({ id, box }) => ({ id, box })),
    script: drawing, texture, paper: paper && { width: paper.width, height: paper.height } }, play, step, example };
}
