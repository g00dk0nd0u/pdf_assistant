import { describe, expect, it } from 'vitest';
import { pdfToScreen, rectFromPoints } from './coordinates';
describe('coordinates', () => {
  it('converts PDF coordinates to screen coordinates with zoom and pan', () => { expect(pdfToScreen({ x: 10, y: 20 }, 2, { x: 5, y: -5 })).toEqual({ x: 25, y: 35 }); });
  it('creates normalized rect from two points', () => { expect(rectFromPoints({ x: 10, y: 30 }, { x: 2, y: 5 })).toEqual({ x: 2, y: 5, width: 8, height: 25 }); });
});
