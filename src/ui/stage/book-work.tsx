/**
 * 随书题下操作区和交图、示范共用画法。只把操作交给课状态，不把演示进度写回孩子的图。
 * 课本里的图卡取原页画布，作业局部裁图没有整页坐标时用教具自己的文字或几何示意。
 */
import { useMemo } from 'react';
import type { WorkTool } from '../../schema/book-work.ts';
import { SortCanvas, drawSort } from './book-sort.tsx';
import { RulerCanvas, drawRuler } from './book-ruler.tsx';
import { RouteCanvas, drawRoute } from './book-route.tsx';
import { CardsCanvas, drawCards } from './book-cards.tsx';

interface Props {
  tool: WorkTool;
  values: number[];
  readonly?: boolean;
  paper?: HTMLCanvasElement;
  pageRatio?: number;
  send(input: number[]): void;
}
export function WorkCanvas({ tool, ...props }: Props) {
  switch (tool.mode) {
    case 'sort': return <SortCanvas tool={tool} {...props} />;
    case 'ruler': return <RulerCanvas tool={tool} {...props} />;
    case 'route': return <RouteCanvas tool={tool} {...props} />;
    case 'cards': return <CardsCanvas tool={tool} {...props} />;
  }
}

export function drawWork(ctx: CanvasRenderingContext2D, tool: WorkTool, values: number[], x: number, y: number,
  width: number, paper?: HTMLCanvasElement, ratio?: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, width * 7 / 11);
  ctx.clip();
  switch (tool.mode) {
    case 'sort': drawSort(ctx, tool, values, x, y, width, paper, ratio); break;
    case 'ruler': drawRuler(ctx, tool, values, x, y, width, paper, ratio); break;
    case 'route': drawRoute(ctx, tool, values, x, y, width, paper, ratio); break;
    case 'cards': drawCards(ctx, tool, values, x, y, width, paper, ratio); break;
  }
  ctx.restore();
}

export const workHeight = 420;

/** 每个摆法只生成一张示范图，同一句的配音进度更新不重新编码。 */
export function WorkDemo({ tool, values, paper, pageRatio, top }: Pick<Props, 'tool' | 'values' | 'paper' | 'pageRatio'> & { top: number }) {
  const key = values.join(',');
  const src = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1100; canvas.height = 700;
    drawWork(canvas.getContext('2d')!, tool, values, 0, 0, canvas.width, paper, pageRatio);
    return canvas.toDataURL();
  }, [tool, key, paper, pageRatio]);
  return <>
    <rect x="0" y={top} width="1000" height={workHeight} fill="white" />
    <image className="bk-guide-work" data-mode={tool.mode} data-values={key} href={src}
      x={170} y={top} width={660} height={workHeight} />
  </>;
}
