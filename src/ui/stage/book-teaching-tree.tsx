/**
 * 舞台和阅读预览共用的 API 2 绘制器。只消费已经过 validateTeachingTree 的帧。
 * 每个窗口中的图形引用另起名字，试做只回传本图的坐标和事件编号，动作代码留在 Worker。
 */
import { createElement, useEffect, useId, useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { treeNodes } from '../../schema/teaching-nodes.ts';
import type { TeachingNode, TeachingTreeFrame, TeachingTreeEvent } from '../../schema/teaching-tree.ts';
import { TouchCue } from './book-touch-cue.tsx';
import { watchGesture } from './book-guide-gesture.ts';

export type Samples = { texture?: string; page?: string };
interface Props {
  samples?: Samples;
  frame: TeachingTreeFrame;
  disabled?: boolean;
  send?(event: TeachingTreeEvent): void;
}
type Contact = { id: number; element: Element; cancel?: TeachingTreeEvent };

function point(e: MouseEvent<Element>) {
  const el = e.currentTarget;
  if (el instanceof SVGGraphicsElement) {
    const svg = el instanceof SVGSVGElement ? el : el.ownerSVGElement;
    const matrix = svg?.getScreenCTM();
    if (svg && matrix) {
      const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
      const { width, height } = svg.viewBox.baseVal;
      if (Number.isFinite(x) && Number.isFinite(y)) return { x, y, width, height };
    }
  }
  const box = el.getBoundingClientRect();
  return { x: e.clientX - box.left, y: e.clientY - box.top, width: box.width, height: box.height };
}

export function TeachingTree({ frame, disabled, send, samples }: Props) {
  const prefix = 'instrument' + useId().replace(/[^a-z0-9]/gi, '') + '-';
  const contact = useRef<Contact>();
  const cancel = () => {
    const c = contact.current;
    contact.current = undefined;
    if (!c) return;
    if (c.element.hasPointerCapture(c.id)) c.element.releasePointerCapture(c.id);
    if (c.cancel) send?.(c.cancel);
  };
  useLayoutEffect(() => { if (disabled) cancel(); }, [disabled]);
  useEffect(() => send ? watchGesture(cancel) : undefined, [send]);

  function draw(node: TeachingNode, key: number): ReactNode {
    if (!Array.isArray(node)) return node;
    const [tag, source, ...children] = node;
    // 只有例题层能引用宿主当前已裁好的图，程序只见尺寸，不能构造地址。
    if (samples && tag === 'g' && source['data-sample']) {
      const width = Number(source['data-width']), height = Number(source['data-height']);
      if (!(width > 0 && width <= 16384 && height > 0 && height <= 16384)) return null;
      if (source['data-sample'] === 'page' && samples.page)
        return <image key={key} href={samples.page} width={width} height={height} preserveAspectRatio="none"/>;
      if (source['data-sample'] === 'texture' && samples.texture)
        return <defs key={key}><pattern id={prefix + 'tiles'} width={width} height={height} patternUnits="userSpaceOnUse">
          <image href={samples.texture} width={width} height={height} preserveAspectRatio="none"/>
        </pattern></defs>;
      return null;
    }
    if (tag === 'g' && source['data-gesture']) {
      const pair = (key: string) => String(source[key]).split(',').map(Number) as [number, number];
      const from = pair('data-from'), gesture = source['data-gesture'];
      return gesture === 'tap' ? <TouchCue key={key} from={from} gesture="tap"/>
        : <TouchCue key={key} from={from} gesture={gesture as 'swipe' | 'drag'} to={pair('data-to')} rise={Number(source['data-rise'] ?? 0)}/>;
    }
    const props: Record<string, unknown> = { key };
    const blocked = disabled || source.disabled === true;
    const action = (event: TeachingTreeEvent) => { if (!blocked) send?.(event); };
    for (const [name, value] of Object.entries(source)) {
      const target = String(value);
      switch (name) {
        case 'key': break;
        case 'id': props.id = prefix + target; break;
        case 'clipPath': case 'fill': case 'stroke': case 'color': case 'stopColor':
          props[name] = target.replace(/^url\(#/, 'url(#' + prefix); break;
        case 'onClick': props[name] = (e: MouseEvent) => action({ type: 'click', target, ...point(e) }); break;
        case 'onKeyDown': props[name] = (e: React.KeyboardEvent) => {
          if (!/^(?:Arrow(Up|Down|Left|Right)|Enter| |Home|End|Escape)$/.test(e.key)) return;
          e.preventDefault();
          action({ type: 'keydown', target, key: e.key });
        }; break;
        case 'onChange': props[name] = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
          const control = e.currentTarget;
          action({ type: 'change', target, value: control.value, checked: 'checked' in control ? control.checked : undefined });
        }; break;
        case 'onPointerDown': props[name] = (e: PointerEvent) => {
          if (blocked || !e.isPrimary || e.button !== 0 || contact.current) return;
          const cancelId = source.onPointerCancel ?? source.onLostPointerCapture;
          const position = point(e);
          const element = e.currentTarget;
          element.setPointerCapture(e.pointerId);
          contact.current = { id: e.pointerId, element, cancel: cancelId
            ? { type: 'pointercancel', target: String(cancelId), ...position } : undefined };
          action({ type: 'pointerdown', target, ...position });
        }; break;
        case 'onPointerMove': props[name] = (e: PointerEvent) => {
          if (contact.current?.id === e.pointerId) action({ type: 'pointermove', target, ...point(e) });
        }; break;
        case 'onPointerUp': case 'onPointerCancel': case 'onLostPointerCapture': break;
        default: props[name] = value;
      }
    }
    if (source.onPointerDown || source.onPointerUp) {
      props.onPointerUp = (e: PointerEvent) => {
        if (contact.current?.id !== e.pointerId) return;
        contact.current = undefined;
        if (source.onPointerUp) action({ type: 'pointerup', target: String(source.onPointerUp), ...point(e) });
      };
      props.onPointerCancel = props.onLostPointerCapture = (e: PointerEvent) => {
        if (contact.current?.id === e.pointerId) cancel();
      };
    }
    if (tag === 'button') props.type = 'button';
    if (blocked && ['input', 'select', 'button'].includes(tag)) props.disabled = true;
    return createElement(tag, props, ...children.map(draw));
  }
  const nodes = treeNodes(frame.tree);
  if (samples) {
    const root = nodes[0];
    if (nodes.length !== 1 || !Array.isArray(root) || root[0] !== 'svg') return null;
    const [, , ...children] = root;
    return <>{children.map(draw)}</>;
  }
  return <>{nodes.map(draw)}</>;
}
