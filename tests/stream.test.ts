/** 脑的流式事件拼成讲稿。工具调用前的尾巴段会一并交付。 */
import { createPartialReader } from '../src/brain/stream.ts';
import { check, done } from './_check.ts';

const reader = createPartialReader();
const start = () => reader.apply({ kind: 'start' });
const delta = (text: string) => reader.apply({ kind: 'delta', text });
check('空正文与思考不触发更新', !start() && !reader.apply({ kind: 'thinking' }) && reader.text() === '');
check('增量依次追加', delta('我们') && delta('看看。') && reader.text() === '我们看看。');
check('完整回复与已显示的相同时只显示一次', !reader.apply({ kind: 'assistant', parts: [{ type: 'text', text: '我们看看。' }] }));
check('新段覆盖工具调用前的临时正文', start() && reader.text() === '' && delta('## 家长\n观察进位。'));
check('已经写好的尾巴保留', start() && delta('再想一想。') && reader.text() === '## 家长\n观察进位。\n\n再想一想。');
done();
