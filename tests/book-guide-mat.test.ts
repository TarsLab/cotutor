/** 数学跟学和旧板书的衬纸要看原画面，剪裁框、线框、局部放大的图不能充当整页底板。 */
import { check, done } from './_check.ts';
import { needsGuideMat } from '../src/ui/stage/book-guide-mat.ts';
import type { TeachingNode } from '../src/schema/teaching-tree.ts';

const mat: TeachingNode = ['rect', { x: '5', width: '790', height: 328, fill: '#edf6ef' }];
const paper = (tree: TeachingNode | TeachingNode[]) => needsGuideMat({ state: {}, tree });
check('无底的原图加一层素纸', paper([['text', {}, '量一量'], ['circle', { r: '10' }]]));
const split = { state: {}, tree: ['g', { transform: 'scale(.66)' }, mat] as TeachingNode };
check('分栏场景保留各自的托盘', !needsGuideMat(split, { scene: 'column' }));
check('已有动景不改变原底', !needsGuideMat(split, { manualNext: true }));
check('山水淡出露出截面时，前后都有素纸', [1, .5, 0].every(opacity =>
  paper(['g', { opacity }, ['rect', { width: 800, height: 340, fill: 'url(#sky)' }]])));
check('整张垫纸在组内也只铺一次', !paper([['g', {}, ['defs', {}], mat], ['text', {}, '12']]));
check('裁切和局部纸片不算底板', paper([['defs', {}, ['clipPath', {}, mat]], ['g', { transform: 'scale(.5)' }, mat]]));
check('空心框留白仍能见到纸面', paper(['rect', { width: 800, height: 340, fill: 'none' }]));
done();
