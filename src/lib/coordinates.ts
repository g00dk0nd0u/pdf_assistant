import type { Point, Rect } from '../types';
export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export function screenToPdf(point: Point, pageRect: DOMRect, zoom: number, pan: Point): Point {
  return { x: (point.x - pageRect.left - pan.x) / zoom, y: (point.y - pageRect.top - pan.y) / zoom };
}
export function pdfToScreen(point: Point, zoom: number, pan: Point): Point {
  return { x: point.x * zoom + pan.x, y: point.y * zoom + pan.y };
}
export function rectFromPoints(a: Point, b: Point): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}
export function normalizeMinimumRect(rect: Rect, minSize = 24): Rect {
  return { ...rect, width: Math.max(rect.width, minSize), height: Math.max(rect.height, minSize) };
}
