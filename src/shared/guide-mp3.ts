/**
 * 随题录音由安装器和讲法试听共用。制稿统一为 MPEG-2 Layer III、24kHz、单声道、48kbps。
 * 每帧 576 个样本，正好 24ms。独立文件的 ID3 和首个 Info 帧不参与拼接，否则浏览器会把整条当成第一句。
 */
const kbps = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

export function guideMp3Frames(data: Buffer, durationMs: number): { frames: Buffer; ms: number } | undefined {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) return;
  let start = 0;
  if (data.toString('latin1', 0, 3) === 'ID3') {
    if (data.length < 10 || data[5] & 16) return;
    for (let i = 6; i < 10; i++) {
      if (data[i] & 128) return;
      start = start * 128 + data[i];
    }
    start += 10;
  }
  let count = 0, declared: number | undefined;
  for (let i = start; i < data.length;) {
    const rate = kbps[data[i + 2] >> 4];
    const size = rate * 3; // kbps × 24ms / 8
    if (!rate || i + size > data.length || data[i] !== 0xff || data[i + 1] !== 0xf3 ||
        (data[i + 2] & 14) !== 4 || data[i + 3] >> 6 !== 3) return;
    const tag = data.toString('latin1', i + 13, i + 17);
    if (tag === 'Info' || tag === 'Xing') {
      // ffmpeg 为容纳索引可单独调高这一帧的码率。
      if (i !== start || declared !== undefined || size < 25 || !(data[i + 20] & 1)) return;
      declared = data.readUInt32BE(i + 21);
      start += size;
    } else {
      // 首个音频帧不能引用上一句的比特库。
      if (rate !== 48 || (!count && data[i + 4] !== 0)) return;
      count++;
    }
    i += size;
  }
  if (!count || (declared !== undefined && declared !== count)) return;
  const ms = count * 24;
  // 逐句解码会去掉编码延迟和末帧补齐，拼成一条时这些样本仍占时间。
  if (Math.abs(ms - durationMs) > 150) return;
  return { frames: data.subarray(start), ms };
}

export function checkGuideMp3(data: Buffer, durationMs: number): boolean {
  return !!guideMp3Frames(data, durationMs);
}
