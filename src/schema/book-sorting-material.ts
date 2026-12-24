/**
 * 分类与整理的原图材料。跟学、操作答卷和家庭服务按相同的图序认物品。
 * 散放的纽扣按原图四排从左往右读，配对时另按第六页的表逐行从左往右读。
 */
type Color = '红' | '黄' | '蓝';
type Balloon = { color: Color; shape: '花形' | '心形' | '椭圆形' };
export const balloons: Balloon[] = [
  { color: '黄', shape: '花形' }, { color: '红', shape: '花形' }, { color: '蓝', shape: '椭圆形' },
  { color: '红', shape: '椭圆形' }, { color: '黄', shape: '椭圆形' }, { color: '红', shape: '心形' },
  { color: '蓝', shape: '椭圆形' }, { color: '黄', shape: '心形' }, { color: '黄', shape: '花形' },
  { color: '黄', shape: '椭圆形' }, { color: '红', shape: '心形' }, { color: '蓝', shape: '心形' },
];
export const leafNames = ['宽叶', '掌形叶', '扇形叶', '细长叶'];
export const leaves = [
  '细长叶', '扇形叶', '宽叶', '掌形叶', '掌形叶', '宽叶', '宽叶', '细长叶',
  '掌形叶', '宽叶', '扇形叶', '宽叶', '掌形叶', '细长叶', '宽叶', '扇形叶',
];
export const vegetableNames = ['甜椒', '番茄', '黄瓜', '洋葱', '胡萝卜'];
export const vegetables = [
  '番茄', '胡萝卜', '甜椒', '番茄', '番茄', '黄瓜', '洋葱', '甜椒', '洋葱', '甜椒', '甜椒', '甜椒', '黄瓜', '番茄',
];
export const people = [
  '男大人', '男孩', '女大人', '女大人', '男孩', '男大人', '女孩',
  '女大人', '女孩', '女孩', '男大人', '男孩', '男大人', '女大人',
].map((person, i) => ({ adult: person.endsWith('大人'), male: person.startsWith('男'), ball: i === 10 }));
export const clothes = ['上衣', '短裤', '上衣', '上衣', '短裤', '上衣', '长裤', '上衣', '长裤'];
export const animals = ['鱼', '猫头鹰', '鸽子', '蝴蝶', '鲨鱼', '喜鹊', '鹰', '海龟', '金鱼'];

export type SortButton = { color: '红' | '蓝'; shape: '方' | '圆'; holes: 2 | 4 };
export const buttonKinds: SortButton[] = (['红', '蓝'] as const).flatMap(color =>
  ([4, 2] as const).flatMap(holes => (['方', '圆'] as const).map(shape => ({ color, shape, holes }))));
export const buttons: SortButton[] = [
  6, 1, 3, 7, 3,
  0, 2, 4, 2, 6, 1,
  7, 4, 4,
  0, 3, 4, 5,
].map(i => buttonKinds[i]);
export const buttonBoxes = ['红方', '蓝方', '红圆', '蓝圆'];
export const pairRows = buttonKinds.map(kind =>
  buttons.flatMap((b, i) => b.shape === kind.shape && b.color === kind.color && b.holes === kind.holes ? [i] : []));
export const bagItems = ['书', '本子', '笔', '本子', '书', '笔'];
export const withWater = [true, false, true, true, false];

type Card = { shape: '三角形' | '正方形' | '圆形'; fruit: '桃' | '梨' | '苹果' };
export const cards: Card[] = [
  { shape: '三角形', fruit: '桃' }, { shape: '三角形', fruit: '梨' }, { shape: '正方形', fruit: '桃' },
  { shape: '三角形', fruit: '梨' }, { shape: '圆形', fruit: '苹果' },
  { shape: '圆形', fruit: '梨' }, { shape: '圆形', fruit: '桃' }, { shape: '正方形', fruit: '苹果' },
  { shape: '正方形', fruit: '梨' }, { shape: '圆形', fruit: '苹果' },
  { shape: '圆形', fruit: '桃' }, { shape: '正方形', fruit: '梨' }, { shape: '三角形', fruit: '苹果' },
  { shape: '正方形', fruit: '桃' }, { shape: '圆形', fruit: '桃' },
];
export const vehicles = ['客车', '货车', '直升机', '小汽车', '帆船', '飞机', '面包车', '轮船'];
export const votes: [string, number][] = [['乌龟', 3], ['猴', 6], ['猫', 6], ['狗', 7], ['大熊猫', 8]];
type Sign = { shape: '长方形' | '三角形' | '圆形'; color: '蓝底' | '黄底' | '红圈' };
export const signs: Sign[] = [
  { shape: '长方形', color: '蓝底' }, { shape: '圆形', color: '红圈' },
  { shape: '长方形', color: '蓝底' }, { shape: '三角形', color: '黄底' },
  { shape: '三角形', color: '黄底' }, { shape: '长方形', color: '蓝底' },
  { shape: '圆形', color: '红圈' }, { shape: '长方形', color: '蓝底' }, { shape: '圆形', color: '蓝底' },
];
export const differences: [number, number][] = [
  [28, 4], [30, 7], [20, 5], [46, 30],
  [18, 3], [31, 8], [19, 4], [34, 11],
  [10, 3], [38, 21], [30, 22],
];
export const shapes = [
  '正方体', '三角形', '正方形', '圆', '三角形', '圆柱', '长方体', '长方形',
  '正方形', '长方形', '圆柱', '三角形', '圆', '正方形',
  '正方体', '长方体', '圆柱', '长方形', '长方体', '圆柱', '长方形', '长方体',
  '长方形', '圆', '正方体', '长方体', '长方体', '圆',
];
