/** 跟学和回看共用的衬纸判断。已有整张底板或自己演示的动景保留原底，不能给量角器和数轴重画刻度。 */
import { treeNodes } from '../../schema/teaching-nodes.ts';
import type { TeachingNode, TeachingTreeFrame } from '../../schema/teaching-tree.ts';
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';

function largeSheet(node: TeachingNode): boolean {
  if (!Array.isArray(node)) return false;
  const [tag, props] = node;
  if (tag === 'rect') return Number(props.width) >= 720 && Number(props.height) >= 280 &&
    !!props.fill && props.fill !== 'none' && props.fill !== 'transparent';
  // 淡出的风景会让位给正视图，两拍共用它下方的纸。局部卡片和裁切框也不算底板。
  if (tag === 'g' && !props.transform && props.opacity === undefined) {
    for (let i = 2; i < node.length; i++) if (largeSheet(node[i] as TeachingNode)) return true;
  }
  return false;
}

export function needsGuideMat(frame: TeachingTreeFrame, params?: TeachingToolRef['params']) {
  // 有些场景在同一张桌面上并排缩放两块教具，单看方框尺寸会重复铺底。
  if (params?.manualNext === true || typeof params?.scene === 'string') return false;
  return !treeNodes(frame.tree).some(largeSheet);
}
