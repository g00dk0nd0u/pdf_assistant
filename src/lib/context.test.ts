import { describe, expect, it } from 'vitest';
import { generateCopilotContext, modeLabel } from './context';
import { shouldRenderCopilotContext } from './domMode';
import type { Markup } from '../types';

const baseArgs = {
  fileName: 'x.pdf',
  page: 2,
  totalPages: 5,
  mode: 'context' as const,
  zoom: 1.25,
  currentPageText: 'Project code: EDGE-PDF-4729',
  pageSize: { width: 600, height: 400 },
  revision: 7,
};

const markups: Markup[] = [
  { id: 'arrow', page: 2, type: 'Arrow', color: 'Red', comment: 'Check stair clearance', rect: { x: 60, y: 80, width: 120, height: 40 }, end: { x: 300, y: 160 } },
  { id: 'rect', page: 2, type: 'Rectangle', color: 'Blue', comment: '', rect: { x: 120, y: 40, width: 60, height: 80 } },
  { id: 'cloud', page: 2, type: 'Cloud', color: 'Green', comment: '雲コメント', rect: { x: 300, y: 200, width: 120, height: 100 } },
  { id: 'text', page: 2, type: 'Text comment', color: 'Red', comment: '日本語テキスト', rect: { x: 30, y: 20, width: 1, height: 1 } },
  { id: 'other', page: 1, type: 'Rectangle', color: 'Blue', comment: 'Other page comment', rect: { x: 1, y: 2, width: 3, height: 4 } },
];

describe('context generation and mode DOM rules', () => {
  it('labels modes', () => { expect(modeLabel('canvas')).toBe('Canvas Only'); expect(modeLabel('text')).toBe('Canvas + Text Layer'); expect(modeLabel('context')).toContain('Copilot Context'); });
  it('does not render context DOM in Mode A', () => { expect(shouldRenderCopilotContext('canvas')).toBe(false); });
  it('does not render context DOM in Mode B', () => { expect(shouldRenderCopilotContext('text')).toBe(false); });
  it('renders context DOM in Mode C', () => { expect(shouldRenderCopilotContext('context')).toBe(true); });

  it('includes current page text and current page markup coordinates only', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [markups[2], markups[4]] });
    expect(text).toContain('Project code: EDGE-PDF-4729');
    expect(text).toContain('Type: Cloud');
    expect(text).toContain('Area: x=50.0%');
    expect(text).not.toContain('Other page comment');
  });

  it('reports zero markups and only then includes the empty markup message', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [markups[4]] });
    expect(text).toContain('Current markup count: 0');
    expect(text).toContain('No test markups on the current page.');
  });

  it('reports four current-page markups and lists all of them without the empty message', () => {
    const text = generateCopilotContext({ ...baseArgs, markups });
    expect(text).toContain('Current markup count: 4');
    expect(text).toContain('Markup 1');
    expect(text).toContain('Markup 2');
    expect(text).toContain('Markup 3');
    expect(text).toContain('Markup 4');
    expect(text).not.toContain('No test markups on the current page.');
    expect(text).not.toContain('Other page comment');
  });

  it('formats Arrow with Start and End and PDF coordinates', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [markups[0]] });
    expect(text).toContain('Type: Arrow');
    expect(text).toContain('Start: x=10.0%, y=20.0%');
    expect(text).toContain('End: x=50.0%, y=40.0%');
    expect(text).toContain('PDF coordinates: startX=60, startY=80, endX=300, endY=160');
  });

  it('formats Rectangle and Cloud with Area', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [markups[1], markups[2]] });
    expect(text).toContain('Type: Rectangle');
    expect(text).toContain('Comment: (empty)');
    expect(text).toContain('Area: x=20.0%, y=10.0%, width=10.0%, height=20.0%');
    expect(text).toContain('Type: Cloud');
    expect(text).toContain('Area: x=50.0%, y=50.0%, width=20.0%, height=25.0%');
  });

  it('includes Text comment position and preserves Japanese comments', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [markups[2], markups[3]] });
    expect(text).toContain('Comment: 雲コメント');
    expect(text).toContain('Type: Text comment');
    expect(text).toContain('Comment: 日本語テキスト');
    expect(text).toContain('Position: x=5.0%, y=5.0%');
  });

  it('includes revision and self-contained header fields', () => {
    const text = generateCopilotContext({ ...baseArgs, markups: [] });
    expect(text).toContain('Context revision: 7');
    expect(text).toContain('Document name: x.pdf');
    expect(text).toContain('Current page: 2 of 5');
    expect(text).toContain('Total pages: 5');
    expect(text).toContain('View mode: Canvas + Text Layer + Copilot Context');
  });

  it('does not emit NaN or Infinity when page size is invalid', () => {
    const text = generateCopilotContext({ ...baseArgs, pageSize: { width: 0, height: Number.NaN }, markups: [markups[0]] });
    expect(text).toContain('unavailable');
    expect(text).not.toMatch(/NaN|Infinity/);
  });
});
