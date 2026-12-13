/** 哪些后缀当图片发、各是什么类型。头像（avatars.ts）和 app.ts 里发 workspace 图片的几条路由共用。 */
export const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg)$/i;
export const IMAGE_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
