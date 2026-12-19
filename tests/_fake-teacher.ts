/**
 * 假老师:API 运行时的流程测试经 COTUTOR_BRAIN_ENDPOINT 指到它(假百炼 _fake-bailian-chat.ts + 这里的脚本),不花钱、不联网。
 * 模型名定怎么回:fake 照常回;fake-stream 一行一行吐、每行歇 80ms(看流式板书);fake-fail 回 400(这轮没成)。
 * 只看最后一条用户消息(孩子的话连上下文包),触发词只看正文(最后一个 --- 之后),老师守则(<cotutor-rules>)先剥掉:
 * 回显那条消息的最后一行(前面有老师的回复就「接着说:」,不然「第一次说:」);
 * 含「段在前」在最前面加一段「## 记账」;含「想要小课堂」回一句和一段「## 想要小课堂」;
 * 含「板书」回两句讲稿带动作(看例 2;「围栏」再加一块围栏——课里没有卡,不上页、记一句);
 * 含「放课」在小课堂上放一段([[看 0:19–0:30]]);含「整段」在页上写三行([[写 …]]);含「热身」或「口语课」出口语课的热身(两拍跟我说、一拍你先说的 [[请 说 duck]],末句收热身),
 * 含「最后请说」在回显后面加一句末尾请说的(他说了交给老师);含「家长段」加「## 家长」;含「记住它」「改记忆」回「## 记忆」(加三条 / 改一条删一条),
 * 「带证据」回两条带证据的(一条抄孩子的话、一条抄老师自己的),「记孩子」回一条 孩子: 开头的和一条普通的;记忆整理任务改一条删两条加一条;
 * 记账任务回固定形状的「## 记账」(「记账坏」或 FAKE_BOOKKEEP_BAD=1 少写 name;FAKE_BOOKKEEP_ASKED 里 | 分开的几句当 asked);
 * 上下文包有 photos 段就「看图」:请求带了工具先 read_file 那张照片,再回一句看到了;铺着照片页的一节课(board: 底是作业照片)里含「讲题」回讲稿里的动作(看第 3 题、圈、请圈);
 * 铺着练习册的一节课(board: 底是练习册)里含「做题」回看第 2 题、圈「一盘」、请写。
 * 照片页上含「写给我看」看第 3 题、圈、写 闪电(弹田字格)、请写;含「写算式」写 23 + 18 =(白纸条);含「白纸写鼓」翻白纸写 鼓。
 */
import { startFakeChat, type ChatBody, type FakeReply } from './_fake-bailian-chat.ts';

const textOf = (c: unknown): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p && typeof p === 'object' && 'text' in p ? String((p as { text: unknown }).text) : '')).join('\n') : '');

/** 上下文包里 `  <key>:` 后面紧跟的那段列表 */
function listAfter(prompt: string, key: string): string[] {
  const at = prompt.indexOf(`\n  ${key}:\n`);
  if (at < 0) return [];
  const out: string[] = [];
  for (const l of prompt.slice(at + key.length + 5).split('\n')) {
    if (!l.startsWith('    - ')) break;
    const v = l.slice(6);
    out.push(v.startsWith('"') ? (JSON.parse(v) as string) : v);
  }
  return out;
}

export function teacherReply(body: ChatBody): FakeReply {
  const lastUser = body.messages.map((m) => m.role).lastIndexOf('user');
  const prompt = textOf(body.messages[lastUser]?.content).replace(/<cotutor-rules[^>]*>[\s\S]*?<\/cotutor-rules>\n?/g, '');
  const resumed = body.messages.slice(0, lastUser).some((m) => m.role === 'assistant');
  const lastLine = prompt.trim().split('\n').filter(Boolean).pop() ?? '';
  const cut = prompt.lastIndexOf('\n---\n');
  const msg = cut >= 0 ? prompt.slice(cut + 5) : prompt;
  const parts: string[] = [];
  let tool: FakeReply['tool'];
  if (msg.includes('段在前')) parts.push('## 记账\nthread: 0000-1\nname: 重讲');
  if (msg.includes('想要小课堂')) parts.push('75、70、65,每次少几?\n\n## 想要小课堂\n- 题面: 找规律填数 75、70、65、__\n  讲法: 每次少 5;用交错数列分行讲');
  if (msg.includes('放视频片段')) parts.push('看怎么轮着分。[[翻 小课堂]] [[看 0:05–0:11]]\n我们一起数一数。');
  if (msg.includes('回看第一题')) {
    const clip = /需要时回看小课堂 (\d+:\d\d–\d+:\d\d)，放完回到第 1 题/.exec(prompt)?.[1];
    if (clip) return { text: `我们回看这一段。[[翻 小课堂]][[看 ${clip}]]\n回到刚才的题。[[翻 练习册]][[看 第 1 题]]` };
  }
  if (msg.includes('放课')) parts.push('我们回到那里再看一遍。[[翻 小课堂]] [[看 0:19–0:30]]\n\n看到了吗?拆开一捆就是 10 根。\n\n拿走 8 根,这一捆还剩几根?');
  // 课本做底(tests/board-book.test.ts):讲稿里写动作——翻到一课,先看第 1 段,第一句念完看第 2 段、圈一个词;「不存在的课」翻不到
  if (msg.includes('预习小鱼')) parts.push('我们来预习《小鱼吹泡泡》。[[翻 小鱼吹泡泡]] [[看 第 1 段]]\n你先读一读第一段。[[看 第 2 段]] [[圈 井沿、没有这个词]] [[请 圈]]\n再看第二段,井沿在哪里?');
  // 真课本的页面探针(scripts/probe-book-page.mjs,家长放的人教统编版二年级上册)
  if (msg.includes('预习坐井观天')) parts.push('我们来预习《坐井观天》。[[翻 坐井观天]] [[看 第 6–7 段]] [[圈 井沿]] [[请 圈、写]]\n青蛙和小鸟又说了什么?你读一读这两段。');
  // 认字气泡：第二种问法让整句用系统字体。书签能不能查到课文由应用判断。
  if (msg.includes('教我认井字')) return { text: '我们看看这个字。[[气泡 一起认认这个字！ 听读音、看笔顺、学过的课文 井 jǐng]]' };
  if (msg.includes('再认一次井字')) return { text: '井水的井。[[气泡 一起认认井字！ 听读音、看笔顺、学过的课文 井 jǐng]]' };
  // 园地五第十组的另一种讲法只播提示。用两位编号检查选组与换法不串到第一组。
  if (msg.includes('银行这一组我想先猜意思')) return { text: '先看个提示。[[气泡 先看一下？ 给点提示 讲法11]]' };
  // 《小蝌蚪找妈妈》同页两道题，给按尾巴比较的讲法，不替孩子连线。
  if (msg.includes('我看第二题的五幅图，想先比尾巴')) return { text: '先看看这两只。[[气泡 想比一比吗？ 给点提示 讲法2]]' };
  // 园地二查字典。只给数笔画的提示，不能自动把整个查字过程说完。
  if (msg.includes('查诚字，除去部首以后还要数哪儿')) return { text: '好，先看一步。[[气泡 一起看看？ 给点提示 讲法2]]' };
  // 《数星星的孩子》第二题。先听怎么想、怎么做的提示，留在第二种讲法等孩子选择。
  if (msg.includes('我只会说最后的结果，他是怎么想又怎么做的')) return { text: '先找一找。[[气泡 一起看看？ 给点提示 讲法2]]' };
  // 《葡萄沟》第三题只给补具体的提示，不把示范写进孩子要补的原句。
  if (msg.includes('第三题，我只会写下课了很热闹')) return { text: '好，一起看看。[[气泡 看一步？ 给点提示 讲法2]]' };
  // 《寒号鸟》讲完时间轴后改问左边一组，只给动作句两步提示。
  if (msg.includes('第三题左边那组，热得直冒汗')) return { text: '好，一起看看。[[气泡 先看一步？ 给点提示 讲法1]]' };
  // 园地六收起连线题，再问同页的字词句运用。
  if (msg.includes('字词句运用，清、晴、情这一行')) return { text: '好，先看看。[[气泡 想听一步吗？ 给点提示 讲法2]]' };
  // 数学课本做底(tests/board-book.test.ts):讲稿里写动作——翻到课题、看例 2(没请:数学不开点字)
  // 真数学课本的页面探针(人教版数学二年级上册):6的乘法口诀从例 4 起
  // 讲一讲乱序排在提示前，还给了一颗当前用不了的换讲法，验孩子端按题目重排、过滤。
  if (msg.includes('提示和讲解都想看看')) return { text: '先看看最下面一排。[[气泡 先选一种吧！ 讲一讲、换个讲法、给点提示]]' };
  if (msg.includes('刚才把那块转过去')) return { text: '还可以把两排凑成十。[[气泡 换个办法试试？ 换个讲法]]' };
  if (msg.includes('我只算到二十')) return { text: '哪一排还没配过对呢？' };
  if (msg.includes('两个十再加五')) return { text: '这下每一排都数到了。' };
  if (msg.includes('跟着刚才的讲解念的')) return { text: '我们先停在这里。' };
  if (msg.includes('这一小题我想自己试试')) return { text: '好，我等你。' };
  if (msg.includes('五个七再添一个七')) return { text: '你说清了多出的那一个七。' };
  if (prompt.includes('的「3」') && prompt.includes('六乘七，六七') && msg.includes('给老师看')) return { text: '你是怎么想到的？' };
  // 错排图交图后核对孩子的解释。家长段故意也写问句，不能借作老师对孩子的追问。
  if (prompt.includes('3排已对齐，每排4格') && msg.includes('给老师看')) return { text: '挪完以后，方格总数会变吗？\n\n## 家长\n他能说清移动前后的区别吗？' };
  if (msg.includes('挪完了，我还是不会')) return { text: '先看看刚挪的第一排。这一排现在有几格？' };
  if (msg.includes('格子没多没少，我想再试一道')) return { text: '换一道口头题。两排方格，每排三格。上面一排向右挪一格，现在一共几格？' };
  // 给口头题误写原图的建议，定稿只应留下问句。
  if (msg.includes('我数了六格')) return { text: '你是怎么想到六格的？[[建议 提示]]' };
  if (msg.includes('三格加三格，挪一下也没有变')) return { text: '好，你接着来。' };
  // 交草稿时故意重复建议提示，验应用能按本小问进度改成讲解。孩子开口求助时不写动作。
  if (prompt.includes('本轮第一张附图是选中的题目和孩子的草稿') && msg.includes('给老师看')) {
    if (/这个小问已(开始过|播完)示范讲解/u.test(prompt)) return { text: '你是怎么知道移动前后方格一样多的？' };
    if (prompt.includes('这个小问已播完提示')) return { text: '想看怎么拼，点讲一讲。[[建议 提示]]' };
    if (prompt.includes('本小问只可用 [[建议 提示]]')) return { text: '先找找哪一块能移过去。[[建议 提示]]' };
  }
  if (msg.includes('预习6的乘法口诀')) parts.push('[[翻 6的乘法口诀]]\n我们先看例 4 的图。[[看 例 4]]\n你看到了什么?');
  // 数学课本上动手:例 4 下面摆一个点阵,请他圈;再回到课本上(盖住表里的 12,孩子点开)
  if (msg.includes('摆一摆')) parts.push('这里有 6 串糖葫芦的山楂,我们摆出来。[[看 例 4]] [[摆 点阵 6 行 6 个]]\n你把 6 个圈成一串。[[请 圈]]');
  if (msg.includes('回课本')) parts.push('我们回到课本上。[[擦 全部]] [[盖 12]]\n表里盖住的数你先想一想,再点开看。');
  if (msg.includes('先想一想')) parts.push('你先想一想,5 个 1 是多少?[[看 例 2]] [[盖 5×1=5]]');
  if (msg.includes('预习乘法口诀')) parts.push('[[翻 5的乘法口诀]]\n我们先看例 2 的图。[[看 例 2]]\n你看到了什么?');
  if (msg.includes('不存在的课')) parts.push('我们翻到这一课。[[翻 坐井观天]]');
  if (msg.includes('热身') || msg.includes('口语课') || (prompt.includes('口语课') && prompt.includes('底: "英语书') && prompt.includes('刚拍来'))) parts.push('我们先热热身!我先来:duck! [[请 说 duck]]\n\n小声一点:duck… [[请 说 duck]]\n\n你先说:鸭子英文怎么说? [[请 说 duck]]\n\n热身好啦!接下来老师用英文问你。');
  if (prompt.includes('底: "看图说话本') && msg.includes('小狗抬头看着男孩')) parts.push('小狗抬头看着男孩。[[看 第 1 张]] [[圈 小狗]] [[写 小狗抬头看着男孩。]]\n男孩手里拿着什么呀？');
  // 带句号写在白纸条上(只有汉字的几个字会弹田字格,见「写给我看」)
  if (msg.includes('写两行')) parts.push('先写小熊。[[写 小熊。]]\n再写西瓜。[[写 西瓜。]]');
  if (msg.includes('圈个生词')) parts.push('看这个词。[[圈 dinosaur]]');
  if (msg.includes('圈最下面的词')) parts.push('看这个词。[[看 第1张]][[圈 orange]]');
  if (msg.includes('写英文问答')) parts.push('我们写下来。[[翻 白纸]][[写 How many teachers are there?]][[写 There are five thousand teachers.]]');
  if (msg.includes('整段')) parts.push('我们连起来。[[擦 全部]] [[写 小熊种西瓜。]] [[写 小猴睡大觉。]] [[写 西瓜熟了。]]\n你看着连起来说一遍?');
  if (msg.includes('板书')) parts.push('先看三角形。[[看 例 2]]\n\n三角形有几个角?' + (msg.includes('围栏') ? '\n\n```choice\n没选项\n```' : ''));
  const ps = listAfter(prompt, 'photos');
  if (ps.length) {
    tool = { name: 'read_file', args: { file_path: ps[0] } };
    parts.push(`看到照片:${ps.join(' | ')},是第 12 页第 3 题。\n\n哪道算错了?`);
  }
  // 一节课的照片页(tests/board-page.test.ts):讲稿里写动作——看第 3 题、圈一个字、请他圈
  if (prompt.includes('底: "练习册《') && msg.includes('做题')) parts.push('我们做第 2 题。[[看 第 2 题]] [[圈 一盘]]\n你先写第一格。[[请 写]]');
  // 作业本(tests/homework.test.ts):翻到以前那一天
  if (prompt.includes('底: "作业本') && msg.includes('翻那天')) parts.push('我们看那天的作业。[[翻 11月20日]]\n你还记得这一题吗?');
  // 老师写给他看(tests/board-page.test.ts、scripts/probe-hanzi-card.mjs):圈了再写几个汉字弹田字格;「写算式」写在白纸条上;「白纸写鼓」翻到白纸写
  if (prompt.includes('底: "作业本') && msg.includes('欢送怎么写')) return { text: '[[写 欢送]]\n欢送，我写给你看。' };
  if ((prompt.includes('底: "孩子拍的作业照片') || prompt.includes('底: "作业本')) && msg.includes('写给我看')) parts.push('闪电，就这样写。[[看 第 3 题]] [[圈 心理辅导室]] [[写 闪电]]\n你照着写进括号里。[[请 写]]');
  if ((prompt.includes('底: "孩子拍的作业照片') || prompt.includes('底: "作业本')) && msg.includes('写算式')) parts.push('我们列个算式。[[看 第 3 题]] [[写 23 + 18 =]]\n你算一算。');
  if (msg.includes('想看数花瓣') && prompt.includes('可演示 1')) return { text: '点开课本例题，看看多一朵花要多跳几格。[[演示 1]]' };
  if (msg.includes('写泡泡')) parts.push('想想水里的小鱼。[[看 第 3 题]] [[圈 心理辅导室]] [[写 泡泡]]');
  if (msg.includes('白纸写鼓')) parts.push('鼓是这样写的。[[翻 白纸]] [[写 鼓]]\n你照着写一个。[[请 写]]');
  if ((prompt.includes('底: "孩子拍的作业照片') || prompt.includes('底: "作业本') || prompt.includes('底: "英语书')) && msg.includes('讲题')) parts.push('我们看第 3 题。[[看 第 3 题]] [[圈 心理辅导室]]\n你把东面的两间圈出来。[[请 圈]]');
  parts.push(`${resumed ? '接着说:' : '第一次说:'}${lastLine}`);
  // 请他说的那句是这一轮最后一句(回显那句后面):他说了交给老师
  if (msg.includes('最后请说')) parts.push('鸭子英文怎么说? [[请 说 duck]]');
  if (msg.includes('家长段')) parts.push('## 家长\n他其实会了。');
  if (msg.includes('把你的记忆整理一遍')) parts.push('## 记忆\n- 改:凑十他懂 → 凑十熟练了\n- 删:家长写的别出选择题\n- 整理时新记的\n- 删:没有这句话');
  if (msg.includes('记住它')) parts.push('## 记忆\n- 讲角用手指比划他马上懂\n- 家长说别出选择题\n- 第三条会被丢掉');
  if (msg.includes('改记忆')) parts.push('## 记忆\n- 改:讲慢点他跟得上 → 讲慢点才跟得上\n- 删:爱用手指数');
  if (msg.includes('记孩子')) parts.push('## 记忆\n- 孩子:卡住时会先说我不会,先肯定他做对的部分。证据:「我不会」\n- 讲角用手指比划');
  if (msg.includes('带证据')) parts.push('## 记忆\n- 阵列题先伸手指定行数,再一行点一个。证据:「我数成35了」\n- 他自己说会了竖式。证据:「第一次说」');
  const bk = /给刚才这个话题记账\(话题 (\S+?)[,,]/.exec(prompt);
  const asked = (process.env.FAKE_BOOKKEEP_ASKED ?? '').split('|').filter(Boolean);
  if (bk) parts.push(msg.includes('记账坏') || process.env.FAKE_BOOKKEEP_BAD === '1' ? `## 记账\n- thread: ${bk[1]}\n  summary: 没名字` : `## 记账\n- thread: ${bk[1]}\n  name: 三角形的角\n  textbook: 人教数学一下#1 认识图形(二)\n${asked.length ? `  asked:\n${asked.map((q) => `    - ${q}`).join('\n')}\n` : ''}  summary: 讲了三角形有三个角,孩子一开始说四个。\n  steps: 看图 → 数角 → 选一选\n  observations:\n    - 角和边会混`);
  if (body.model === 'fake-fail') return { text: '', status: 400 };
  // 百炼拒了(2026-11-14 Token Plan 整天 403 AccessDenied.Unpurchased)、流断了(503):嘴说一句,不让孩子对着不出声的老师
  if (msg.includes('老师被拒')) return { text: '', status: 403, code: 'AccessDenied.Unpurchased' };
  if (msg.includes('老师卡住')) return { text: '', status: 503, code: 'ServiceUnavailable' };
  // 「想很久」:写出第一句前歇 1.5 秒(tests/live-flow.test.ts 在老师在想时按下)
  return { text: parts.join('\n\n'), reasoning: '想一想', ...(tool ? { tool } : {}), ...(body.model === 'fake-stream' ? { lineMs: 80 } : {}), ...(msg.includes('想很久') ? { leadMs: 1500 } : {}) };
}

/** 起假老师;回的 baseURL 给 COTUTOR_BRAIN_ENDPOINT */
export const startFakeTeacher = (): ReturnType<typeof startFakeChat> => startFakeChat({ reply: teacherReply });

/** 运行时:fake 照常、stream 逐行吐、broken 回 400 */
export const FAKE_RUNTIMES = {
  default: 'fake',
  fake: { api: 'bailian', model: 'fake' },
  stream: { api: 'bailian', model: 'fake-stream' },
  broken: { api: 'bailian', model: 'fake-fail' },
} as const;
