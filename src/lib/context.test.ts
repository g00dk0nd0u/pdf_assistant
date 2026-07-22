import { describe, expect, it } from 'vitest';
import { generateCopilotContext, modeLabel } from './context';
describe('context generation and mode labels', () => {
  it('labels modes', () => { expect(modeLabel('canvas')).toBe('Canvas Only'); expect(modeLabel('text')).toBe('Canvas + Text Layer'); expect(modeLabel('context')).toContain('Copilot Context'); });
  it('generates readable context with markup coordinates', () => { const text = generateCopilotContext({ fileName: 'x.pdf', page: 2, totalPages: 5, mode: 'context', zoom: 1.25, currentPageText: 'Project code: EDGE-PDF-4729', markups: [{ id: '1', page: 2, type: 'Cloud', color: 'Red', comment: 'Check stair clearance', rect: { x: 10, y: 20, width: 30, height: 40 } }] }); expect(text).toContain('COPILOT PDF CONTEXT'); expect(text).toContain('Zoom: 125%'); expect(text).toContain('Type: Cloud'); expect(text).toContain('Coordinates: x=10'); });
});
