/** 画面树的根可以是单个节点或同级节点列表。读取入口与帧校验共用，不必为绘制预先加载全部检查。 */
import type { TeachingNode, TeachingTreeFrame } from './teaching-tree.ts';

// 数组第一项是标签、第二项是属性表。最外层也可直接给一组兄弟节点。
export function treeNodes(tree: TeachingTreeFrame['tree']): TeachingNode[] {
  return Array.isArray(tree) && !(typeof tree[0] === 'string' && tree[1] && typeof tree[1] === 'object' && !Array.isArray(tree[1])) ? tree as TeachingNode[] : [tree as TeachingNode];
}
