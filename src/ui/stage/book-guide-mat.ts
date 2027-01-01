/** 跟学和回看共用的衬纸判断。已有整张底板或自己演示的动景保留原底，不能给量角器和数轴重画刻度。 */
import { treeNodes } from '../../schema/teaching-nodes.ts';
import type { TeachingNode, TeachingTreeFrame } from '../../schema/teaching-tree.ts';

function largeSheet(node: TeachingNode): boolean {
  if (!Array.isArray(node)) return false;
  const [tag, props] = node;
  if (tag === 'rect') return Number(props.width) >= 720 && Number(props.height) >= 280 &&
    !!props.fill && props.fill !== 'none' && props.fill !== 'transparent';
  // 只看画幅坐标下的底板，避免把缩放后的局部卡片或 defs 里的剪裁框认作整张衬纸。
  if (tag === 'g' && !props.transform) {
    for (let i = 2; i < node.length; i++) if (largeSheet(node[i] as TeachingNode)) return true;
  }
  return false;
}

export function needsGuideMat(frame: TeachingTreeFrame, hasStage: boolean) {
  return !hasStage && !treeNodes(frame.tree).some(largeSheet);
}
