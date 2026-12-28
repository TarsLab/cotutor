/** 跟学和答卷的入口与内层画法共用加载器。并发等待只取一次，失败不能把后续打开锁死。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from '../src/ui/stage/book-module.ts';

let requests = 0;
const picture = { name: '教具' };
const usePicture = moduleLoader(async () => {
  if (++requests === 1) throw Error('中断');
  return picture;
});
function Panel({ enabled }: { enabled: boolean }) {
  return usePicture(enabled)?.name ?? '空';
}
const render = (enabled: boolean) => renderToStaticMarkup(createElement(Panel, { enabled }));
assert.equal(render(false), '空');
assert.equal(requests, 0);
const pending = usePicture.preload();
assert.equal(usePicture.preload(), pending);
await assert.rejects(pending, /中断/);
assert.equal(requests, 1);
assert.equal(await usePicture.preload(), picture);
assert.equal(render(true), picture.name);
assert.equal(render(false), '空');
assert.equal(await usePicture.preload(), picture);
assert.equal(requests, 2);
