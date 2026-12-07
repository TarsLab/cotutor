/** 孩子点入口交稳定的标识，课本另带当时的封面册名供服务端复核。旧消息可以保留数字按钮及其原来的文字。 */
import { z } from 'zod';

export const BUNDLE_ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
export const HomeViaSchema = z.object({ button: z.string().min(1), book: z.string().min(1).optional() });
export type HomeVia = z.infer<typeof HomeViaSchema>;
export const MessageViaSchema = z.object({ button: z.union([z.string(), z.number().int().nonnegative()]), label: z.string() });
export type MessageVia = z.infer<typeof MessageViaSchema>;
