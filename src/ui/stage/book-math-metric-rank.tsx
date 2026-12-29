/** 点卡入列，也可以在已排好的部分重新调整顺序。操作直接记在答卷，换到另一种屏宽时不靠组件状态复原。 */
import {rankLabel,rankWork,type MetricRank} from '../../schema/book-math-metric-rank.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {RankList} from './book-math-rank-list.tsx';
export const MetricRankPicture = { rankWork, rankLabel };
export function MetricRankLab({tool:t,ink,id,disabled,onChange}:{
  tool:MetricRank;ink:Point[][];id:string;disabled:boolean;onChange(ink:Point[][]):void
}){
  return <RankList {...{id,ink,disabled,onChange}} names={t.items.map(v=>v.name)}
    labels={t.items.map(v=>v.name+'　'+rankLabel(v))} ascending={t.ascending}/>;
}
