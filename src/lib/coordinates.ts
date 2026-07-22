import type { PageSize, Point, Rect } from '../types';

export interface ViewTransform {
  viewerSize: PageSize;
  pageSize: PageSize;
  zoom: number;
  pan: Point;
}

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export function pageOrigin(transform: ViewTransform): Point {
  return {
    x: (transform.viewerSize.width - transform.pageSize.width) / 2 + transform.pan.x,
    y: (transform.viewerSize.height - transform.pageSize.height) / 2 + transform.pan.y,
  };
}

export function clientToViewer(point: Point, viewerRect: Pick<DOMRect, 'left' | 'top'>): Point {
  return { x: point.x - viewerRect.left, y: point.y - viewerRect.top };
}

export function viewerToPdf(point: Point, transform: ViewTransform): Point {
  const origin = pageOrigin(transform);
  return { x: (point.x - origin.x) / transform.zoom, y: (point.y - origin.y) / transform.zoom };
}

export function pdfToViewer(point: Point, transform: ViewTransform): Point {
  const origin = pageOrigin(transform);
  return { x: origin.x + point.x * transform.zoom, y: origin.y + point.y * transform.zoom };
}

export function clientToPdf(point: Point, viewerRect: Pick<DOMRect, 'left' | 'top'>, transform: ViewTransform): Point {
  return viewerToPdf(clientToViewer(point, viewerRect), transform);
}

export function zoomAtViewerPoint(transform: ViewTransform, viewerPoint: Point, nextZoom: number): { zoom: number; pan: Point } {
  const zoom = clamp(nextZoom, 0.25, 8);
  const pdfPoint = viewerToPdf(viewerPoint, transform);
  const centeredOrigin = {
    x: (transform.viewerSize.width - transform.pageSize.width) / 2,
    y: (transform.viewerSize.height - transform.pageSize.height) / 2,
  };
  return {
    zoom,
    pan: {
      x: viewerPoint.x - centeredOrigin.x - pdfPoint.x * zoom,
      y: viewerPoint.y - centeredOrigin.y - pdfPoint.y * zoom,
    },
  };
}

export function rectFromPoints(a: Point, b: Point): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function normalizeMinimumRect(rect: Rect, minSize = 24): Rect {
  const width = Math.max(rect.width, minSize);
  const height = Math.max(rect.height, minSize);
  return { x: rect.x, y: rect.y, width, height };
}
