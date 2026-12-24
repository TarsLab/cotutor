/** 测试用的三道语文跟学小题：写字、连线、口头各一。字照教材的样子编，题区框和格子是造的。book-prose、book-prose-route 用。 */
import type { BookProse, ZonePage, ZoneRegion } from '../src/schema/index.ts';

const size = (w: number, h: number): [number, number] => [w, h];
export const regions: ZoneRegion[] = [
  { id: 'w-1', kind: 'write', label: '花园的园', box: [200, 300, 260, 340] },
  { id: 'w-2', kind: 'write', label: '圆桌的圆', box: [300, 300, 360, 340] },
];

export const write: BookProse = {
  title: '比一比，填一填。', entry: [136, 300], mark: 'number', pencil: 320,
  boards: [{
    wide: {
      size: size(600, 300),
      art: [
        { k: 'text', s: '公园', at: [100, 100], size: 60, name: 'park' },
        { k: 'glyph', ch: '只', at: [300, 20], size: 120, name: 'zhi', lit: { step: 'trace', strokes: [0, 1, 2] } },
        { k: 'text', s: '一块地方', at: [100, 180], size: 30, face: 'sans', after: 'read' },
      ],
      hands: { read: { path: 'M40 120H160' } },
    },
    steps: [
      { id: 'read', do: 'read', of: 'park', say: '公园是一块地方。' },
      { id: 'trace', do: 'trace', of: 'zhi', say: '上面是口。', sounds: [['口', 'kǒu']] },
    ],
    coach: '只给老师的提醒。',
  }],
  task: {
    kind: 'write',
    wide: { size: size(600, 200), art: [{ k: 'text', s: '花', at: [40, 100], size: 60 }], spots: { a: [100, 40, 90, 90], b: [260, 40, 90, 90] } },
    blanks: [{ id: 'a', region: 'w-1', label: '花园的园' }, { id: 'b', region: 'w-2', label: '圆桌的圆' }],
    answers: { a: ['园'], b: ['圆'] },
    complete: '两个空都填好了，勋章给你。',
    groups: [{ of: ['a', 'b'], ok: '两个空都写好了。', look: '再想一想，要说的是不是圆圆的样子。' }],
    coach: '只给老师看的备课。',
  },
};

const link: BookProse = {
  title: '识字加油站', entry: [306, 194], mark: 'column', pencil: 300,
  boards: [{
    wide: { size: size(600, 300), art: [{ k: 'text', s: '抄', at: [400, 100], size: 60 }], hands: { cover: { path: 'M500 100H440', strip: [480, 40, 60, 120] } } },
    steps: [{ id: 'cover', do: 'cover', say: '遮住右边，看看左边。' }],
  }],
  task: {
    kind: 'link',
    wide: { size: size(600, 200), art: [], spots: { l1: [100, 50], l2: [100, 120], r1: [300, 50], r2: [300, 120] } },
    columns: [{ left: ['l1', 'l2'], right: ['r1', 'r2'] }],
    ends: { l1: { on: [224, 250], label: '爆' }, l2: { on: [224, 299], label: '争' }, r1: { on: [276, 250], label: '抄' }, r2: { on: [276, 299], label: '炒' } },
    given: [['l1', 'r2']], answers: [['l2', 'r1']],
    complete: '都找到了自己的词，勋章给你。',
    groups: [{ of: ['l2'], ok: '这组连好了。', look: '再看看偏旁，再想一想。' }],
  },
};

export const oral: BookProse = {
  title: '说说这个故事。', entry: [136, 623], mark: 'number',
  boards: [{
    wide: { size: size(600, 300), art: [{ k: 'path', d: 'M160 150H240', stroke: '#335577', width: 30, with: { step: 'fly', do: 'move' } }], hands: { fly: { path: 'M200 150Q300 50 400 150', grab: [150, 100, 100, 100] } } },
    steps: [{ id: 'fly', do: 'drag', say: '喜鹊飞过去劝它。' }],
  }],
  task: {
    kind: 'oral', seal: '讲过', ask: '按住我，说给我听。',
    wide: { size: size(600, 300), art: [{ k: 'text', s: '喜鹊', at: [100, 100], size: 60, name: 'bird' }], spots: { bird: [60, 40, 160, 90] } },
    words: [{ id: 'bird', say: '喜鹊' }],
    hear: { words: ['喜鹊', '寒号鸟', '做窝'], least: 2 },
    coach: '只给老师看：没讲到的不催。',
  },
};

const page = (n: number, id: string, prose: BookProse, extra: object = {}): ZonePage => ({
  page: n, name: String(n - 1),
  zones: [{ id, kind: 'problem', label: '题', box: [60, 180, 940, 700], prose, ...extra }],
});
export const writePage = page(7, 'w', write, { regions });
export const linkPage = page(8, 'l', link);
export const oralPage = page(9, 'o', oral);
