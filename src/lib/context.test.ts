import { describe, expect, it } from 'vitest';
import { generateCopilotContext, modeLabel } from './context';
import { shouldRenderCopilotContext } from './domMode';

describe('context generation and mode DOM rules', () => {
  it('labels modes', () => { expect(modeLabel('canvas')).toBe('Canvas Only'); expect(modeLabel('text')).toBe('Canvas + Text Layer'); expect(modeLabel('context')).toContain('Copilot Context'); });
  it('does not render context DOM in Mode A', () => { expect(shouldRenderCopilotContext('canvas')).toBe(false); });
  it('does not render context DOM in Mode B', () => { expect(shouldRenderCopilotContext('text')).toBe(false); });
  it('renders context DOM in Mode C', () => { expect(shouldRenderCopilotContext('context')).toBe(true); });
  it('includes current page text and current page markup coordinates only', () => {
    const text = generateCopilotContext({ fileName: 'x.pdf', page: 2, totalPages: 5, mode: 'context', zoom: 1.25, currentPageText: 'Project code: EDGE-PDF-4729', markups: [
      { id: '1', page: 2, type: 'Cloud', color: 'Red', comment: 'Check stair clearance', rect: { x: 10, y: 20, width: 30, height: 40 } },
      { id: '2', page: 1, type: 'Rectangle', color: 'Blue', comment: 'Other page comment', rect: { x: 1, y: 2, width: 3, height: 4 } },
    ] });
    expect(text).toContain('Project code: EDGE-PDF-4729');
    expect(text).toContain('Type: Cloud');
    expect(text).toContain('Coordinates: x=10');
    expect(text).not.toContain('Other page comment');
  });
});
