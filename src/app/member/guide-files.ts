/**
 * 家庭下载整册讲稿时，旧清单直接取文件。按批交付的清单只含摘要，缓存核验后才向原会话申请地址。
 * POST 与 GET 使用相同的原件和提取版本，整批通过后才可取文件。临时地址只保留当前批次。
 */
import { GUIDE_FILE_BATCH, GuideLinksSchema, zoneCatalogPath, type GuideRelease } from '../../schema/index.ts';
import { memberHttpUrl, type memberSession } from './client.ts';
import { download } from './download.ts';

type File = { sha256: string; bytes: number; url?: string };
type Sign = Awaited<ReturnType<typeof memberSession>>['guideFiles'];

export function guideFiles(release: GuideRelease, sign?: Sign, proceed?: () => boolean) {
  const key = zoneCatalogPath(release.source, release.extractor);
  const invalid = () => new Error('讲稿文件清单与请求不一致，请重新获取。');
  const check = () => {
    if (proceed && !proceed()) throw new Error('家庭配置或课堂状态已改变，暂停取包。');
  };
  const direct = (file: File) => {
    check();
    if (!file.url) throw invalid();
    return download({ ...file, url: file.url });
  };
  if (release.delivery !== 'batch') return direct;

  let links = new Map<string, string>();
  const prepare = async (files: File[]) => {
    const hashes = [...new Set(files.map(f => f.sha256))];
    if (!sign || !hashes.length || hashes.length > GUIDE_FILE_BATCH || files.some(f => f.url !== undefined)) throw invalid();
    check();
    const result = GuideLinksSchema.parse(await sign(key, release.revision, hashes));
    const next = new Map(result.files.map(f => [f.sha256, memberHttpUrl(f.url).href]));
    if (result.revision !== release.revision || result.files.length !== hashes.length ||
        next.size !== hashes.length || hashes.some(h => !next.has(h))) throw invalid();
    links = next;
  };
  const receive = async (file: File) => {
    // 整单元逐个下载。题稿和录音由各自的缓存检查器提前按批准备。
    if (!links.has(file.sha256)) await prepare([file]);
    return direct({ ...file, url: links.get(file.sha256) });
  };
  return Object.assign(receive, { prepare });
}
