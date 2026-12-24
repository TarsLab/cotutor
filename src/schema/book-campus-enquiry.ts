/**
 * 小讲堂和一层示意图。树、雪和青苔只作观察线索，分清能看到的现象与待核对的猜想。
 * 读图时只描述图上的位置与符号，路线箭头和标北三角是两种记号。
 */
import { drag, story, swipe, tap, type Point, type Action } from './book-lesson-story.ts';
import { clues, floor } from './book-campus-material.ts';

export type Enquiry = { view: 'research' | 'clues' | 'floor'; index: number };
type Panel = { title: string; moves: [string, Action][]; caption: string; speech: string; demo: string };
export const researchPoints: Point[] = [[144, 161], [400, 161], [656, 161]];
export const floorPoint = {
  room: [637, 91], north: [730, 29], corridor: [637, 162], west: [95, 162],
  top: [42, 91], bottom: [42, 277], print: [306, 264], water: [508, 264], south: [406, 284],
} satisfies Record<string, Point>;

function research(i: number): Panel {
  const [a, , b] = researchPoints;
  switch (i) {
    case 0: return { title: '你想研究哪个方向问题？', moves: [['看看这三种找方向的办法。', swipe(a, b)]],
      caption: '可以从书上选，也可以自己问。', speech: '比如我想知道，转动地图时，图上的北会到哪里？', demo: '先说出想研究的问题。' };
    case 1: return { title: '看不到太阳，怎样把地图对齐？', moves: [['先找眼前的校门和操场。', swipe([175, 234], [175, 129])],
      ['让图上的两处和眼前的方向一致。', drag([691, 170], [590, 69])]],
      caption: '先对准两个认识的地方。', speech: '把图上从校门到操场的方向和眼前对齐，再看图上的指北标志。', demo: '对齐后再找北。' };
    case 2: return { title: '路牌上的箭头都指北吗？', moves: [['先读路牌上的字。', swipe([89, 130], [335, 130])],
      ['再对照有指北标志的地图。', swipe([460, 170], [688, 170])]],
      caption: '路牌指的是去哪里。', speech: '路牌指向图书馆。对照这张图，这一段是往东。', demo: '路牌指路，地图标北。' };
    case 3: return { title: '怎样查指南针的来历？', moves: [['先查百科全书。', tap(...a)], ['找不同年代的图片比较。', swipe(researchPoints[1], b)]],
      caption: '把查到的资料和问题分开。', speech: '先查百科全书，没找到人名就照实说。再比较不同时期的指南针。', demo: '查资料，比较图片。' };
    case 4: return { title: '导航图转动时，哪里是北？', moves: [['先找到指北标记。', tap(400, 65)], ['转动图，看标记怎样变。', drag([400, 65], [505, 170])]],
      caption: '留意图上的指北标记。', speech: '转动图时，指北标记跟着转。还可以和家人一起查导航的使用说明。', demo: '认标记，再查说明。' };
    default: return { title: '准备自己的小讲堂', moves: [['想一想，怎样介绍自己的发现？', swipe(a, b)]],
      caption: '有疑问也可以提出来。', speech: '先说想知道什么，再讲怎样查，最后说看到了什么。', demo: '问题 → 方法 → 发现' };
  }
}

function nature(i: number): Panel {
  const title = clues[i - 1]?.ask;
  switch (i) {
    case 1: return { title, moves: [['找图中标出名字的星。', tap(415, 143)]],
      caption: '先认准北极星。', speech: '在北半球，面向认准的北极星，前面大约是北。', demo: '前面大约是北。' };
    case 2: return { title, moves: [['先比比树冠两边。', swipe([173, 129], [500, 129])], ['旁边的墙会挡住光吗？', tap(635, 170)]],
      caption: '墙也可能挡住阳光。', speech: '书里用枝叶茂密的一面猜南。遮挡也会影响树的长势，还得核对。', demo: '只看枝叶，定不了方向。' };
    case 3: return { title, moves: [['看看这时的山坡。', tap(199, 152)], ['想比快慢，还少了什么？', swipe([199, 152], [601, 152])]],
      caption: '同一处，要比较不同时间。', speech: '一张照片只看得出哪里有雪。还要比较不同时间的照片，才能看出哪边化得快。', demo: '再看别的时候。' };
    case 4: return { title, moves: [['石头上哪一块长了青苔？', tap(254, 147)], ['看看附近还有什么。', swipe([254, 147], [618, 147])]],
      caption: '潮湿、阴凉都可能影响青苔。', speech: '书里用青苔多的一面猜北，可是水和树荫也有影响。再用指南针核对。', demo: '不能只凭青苔定方向。' };
    case 5: return { title: '你会怎样核对猜想？', moves: [['先选择一种线索。', tap(198, 165)], ['再找一种核对办法。', swipe([198, 165], [597, 165])]],
      caption: '把观察和核对结果分开说。', speech: '比如先说看到的现象，再用指南针核对。书里还提到北斗卫星导航系统。', demo: '先观察，再核对。' };
    default: return { title: '北半球的例子，你想讲哪幅？', moves: [['看星星和树，再看雪和青苔。', swipe([100, 162], [700, 162])]],
      caption: '我们能看到什么？', speech: '挑一幅图，先说看到了什么，再说怎样核对自己的猜想。', demo: '观察、猜想、核对。' };
  }
}

function diagram(i: number): Panel {
  const title = floor[i].ask, p = floorPoint;
  switch (i) {
    case 0: return { title, moves: [['先找只写着教室的房间。', tap(...p.room)]], caption: '别和音乐教室混了。',
      speech: '只写着教室的房间，在走廊上边，挨着右边的音乐教室。', demo: '在走廊上边。' };
    case 1: return { title, moves: [['找一找北字。', tap(...p.north)]], caption: '看北字旁边的记号。',
      speech: '图上右上角的红三角标北，尖朝上。', demo: '红三角标北。' };
    case 2: return { title, moves: [['先在图上找到教室。', tap(...p.room)], ['再读教室门外的走廊。', swipe(p.room, p.corridor)]],
      caption: '看紧挨着门口的红箭头。', speech: '图上教室门外的红箭头指向左边，表示路线。', demo: '箭头向左。' };
    case 3: return { title, moves: [['沿走廊读这一排红箭头。', swipe(p.corridor, p.west)]], caption: '图上左边是西。',
      speech: '图上的箭头向左，走廊左端标的是西门。', demo: '西门' };
    case 4: return { title, moves: [['从上往下读最左边一列字。', swipe(p.top, p.bottom)]], caption: '留意门外那一列。',
      speech: '图上西门外写着，校门口空旷地带。', demo: '校门口空旷地带' };
    default: return { title, moves: [['先找打印室和水房。', swipe(p.print, p.water)], ['再读图中间向下的箭头。', swipe([406, 204], p.south)]],
      caption: '箭头标路线，红三角标北。', speech: '两间房中间的红箭头向下，指向图上的南门。右上角的三角标北。', demo: '图上的南门。' };
  }
}

export function enquiry(view: Enquiry['view'], index: number) {
  const { title, moves, caption, speech, demo } = (view === 'research' ? research : view === 'clues' ? nature : diagram)(index);
  const { add, frames, show } = story(title, { kind: 'campus', view, index });
  for (const [hint, action] of moves) add('ready', hint, hint, action);
  show(caption, speech, demo);
  return frames;
}
