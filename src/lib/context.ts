import type { Markup, ViewMode } from '../types';
export const modeLabel = (mode: ViewMode): string => mode === 'canvas' ? 'Canvas Only' : mode === 'text' ? 'Canvas + Text Layer' : 'Canvas + Text Layer + Copilot Context';
export function generateCopilotContext(args: { fileName: string; page: number; totalPages: number; mode: ViewMode; zoom: number; currentPageText: string; markups: Markup[] }): string {
  const pageMarkups = args.markups.filter((m) => m.page === args.page);
  const markupText = pageMarkups.length === 0 ? 'No test markups on the current page.' : pageMarkups.map((m) => [
    `* Type: ${m.type}`,
    `    Page: ${m.page}`,
    `    Comment: ${m.comment || '(empty)'}`,
    `    Color: ${m.color}`,
    `    Coordinates: x=${Math.round(m.rect.x)}, y=${Math.round(m.rect.y)}, width=${Math.round(m.rect.width)}, height=${Math.round(m.rect.height)}${m.end ? `, endX=${Math.round(m.end.x)}, endY=${Math.round(m.end.y)}` : ''}`,
  ].join('\n')).join('\n');
  return `COPILOT PDF CONTEXT\nDocument name: ${args.fileName || 'No PDF loaded'}\nCurrent page: ${args.page} of ${args.totalPages || 0}\nView mode: ${modeLabel(args.mode)}\nZoom: ${Math.round(args.zoom * 100)}%\n\nCURRENT PAGE TEXT\n${args.currentPageText || '(No text extracted for current page)'}\n\nTEST MARKUPS\n\n${markupText}\n\nEND OF COPILOT PDF CONTEXT`;
}
