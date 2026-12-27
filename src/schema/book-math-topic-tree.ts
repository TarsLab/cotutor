/** 复习时按主题展开知识结构图。跟学用每支的举例演示，独立作答的卡片只带可选分支名。 */
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {TopicTree} from './book-math-topic-tree-source.ts';
export type {TopicTree};

export function branchY(n:number,i:number){
  return 170+(i-(n-1)/2)*108;
}

export function topicTreeDrawing(t:TopicTree,plan:ReturnType<typeof layout>){
  const n=t.branches.length;
  plan.add('ready',tap(148,170),undefined,'看这一幅图整理了什么内容');
  t.branches.forEach(({name},i)=>{
    const y=branchY(n,i);
    plan.add('group',swipe([360,y],[620,y]),undefined,'举个例子说明'+name);
  });
  plan.add('result',swipe([243,branchY(n,0)],[243,branchY(n,n-1)]),undefined,'按分支举例，再从例子回到主题');
}
