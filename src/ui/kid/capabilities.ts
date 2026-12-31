/**
 * 孩子页把老师是否在线、入口是否自带材料、设备能不能放音和采集分开判断。
 * 旧服务只有 ready，新服务按老师下发。录音和题稿是否命中仍由本册本题的接口核对。
 */
export function teacherAvailable(t: { capabilities?: { live: boolean } }, ready?: boolean): boolean {
  return t.capabilities?.live ?? ready === true;
}

export function localBookEntry(b: { base?: string; cover?: { kind: string } | null; kind?: string }): boolean {
  return b.base === 'textbook' && b.cover?.kind === 'book' && b.kind === 'start';
}

export function kidMedia(device: { secure: boolean; audio: boolean; webAudio: boolean; getUserMedia: boolean; permission?: PermissionState }) {
  return {
    playback: device.audio,
    capture: device.secure && device.webAudio && device.getUserMedia && device.permission !== 'denied',
  };
}
