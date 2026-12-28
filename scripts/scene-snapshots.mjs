/**
 * 旧课的逐篇编排快照独立压缩，按原资源名分片。旧版 Safari 也能离线解码。
 * 只转换仓库内冻结的 JSON。当前讲稿仓的内容不进入客户端构建。
 */
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

export const sceneSnapshots = {
  name: 'scene-snapshots',
  setup(build) {
    build.onLoad({filter:/[\\/]assets[\\/]scene-v2[\\/][a-z]+\.json$/}, async ({path})=>{
      const packed=gzipSync(await readFile(path),{level:9}).toString('base64');
      return {
        loader:'js',
        contents:`import {ungzip} from 'pako';
          const raw=Uint8Array.from(atob('${packed}'),c=>c.charCodeAt(0));
          export default JSON.parse(new TextDecoder().decode(ungzip(raw)));`,
      };
    });
  },
};
