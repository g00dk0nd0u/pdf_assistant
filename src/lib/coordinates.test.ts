import { describe, expect, it } from 'vitest';
import { clientToPdf, normalizeMinimumRect, pdfToViewer, rectFromPoints, viewerToPdf, zoomAtViewerPoint, type ViewTransform } from './coordinates';

const rect = { left: 10, top: 20 } as DOMRect;
const base: ViewTransform = { viewerSize: { width: 1000, height: 800 }, pageSize: { width: 600, height: 400 }, zoom: 1, pan: { x: 0, y: 0 } };

describe('coordinates', () => {
  it('matches click position at 100% zoom without pan', () => { expect(clientToPdf({ x: 260, y: 240 }, rect, base)).toEqual({ x: 50, y: 20 }); });
  it('matches click position at 200% zoom', () => { const t = { ...base, zoom: 2 }; expect(clientToPdf({ x: 310, y: 260 }, rect, t)).toEqual({ x: 50, y: 20 }); });
  it('matches click position after pan', () => { const t = { ...base, pan: { x: 30, y: -10 } }; expect(clientToPdf({ x: 290, y: 230 }, rect, t)).toEqual({ x: 50, y: 20 }); });
  it('matches click position with zoom and pan together', () => { const t = { ...base, zoom: 2, pan: { x: 30, y: -10 } }; expect(clientToPdf({ x: 340, y: 250 }, rect, t)).toEqual({ x: 50, y: 20 }); });
  it('round trips PDF and viewer coordinates with zoom and pan', () => { const t = { ...base, zoom: 2.5, pan: { x: -40, y: 80 } }; const pdf = { x: 123, y: 45 }; expect(viewerToPdf(pdfToViewer(pdf, t), t)).toEqual(pdf); });
  it('keeps a markup at the same PDF position after zooming and panning', () => { const markupPoint = { x: 80, y: 90 }; const before = pdfToViewer(markupPoint, base); const zoomed = zoomAtViewerPoint(base, before, 2); const afterTransform = { ...base, zoom: zoomed.zoom, pan: zoomed.pan }; expect(viewerToPdf(before, afterTransform)).toEqual(markupPoint); });
  it('normalizes rectangles', () => { expect(normalizeMinimumRect(rectFromPoints({ x: 10, y: 30 }, { x: 2, y: 5 }), 24)).toEqual({ x: 2, y: 5, width: 24, height: 25 }); });
});
