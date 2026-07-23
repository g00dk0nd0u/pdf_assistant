import type { Markup, PageSize, Rect, ViewMode } from '../types';

export const modeLabel = (mode: ViewMode): string => mode === 'canvas' ? 'Canvas Only' : mode === 'text' ? 'Canvas + Text Layer' : 'Canvas + Text Layer + Copilot Context';

interface CopilotContextArgs {
  fileName: string;
  page: number;
  totalPages: number;
  mode: ViewMode;
  zoom: number;
  currentPageText: string;
  markups: Markup[];
  pageSize: PageSize;
  revision: number;
}

const isFinitePositive = (value: number): boolean => Number.isFinite(value) && value > 0;
const formatNumber = (value: number): string => Number.isFinite(value) ? value.toFixed(1) : 'unavailable';
const formatPdfNumber = (value: number): string => Number.isFinite(value) ? String(Math.round(value)) : 'unavailable';
const formatPercent = (value: number, total: number): string => isFinitePositive(total) && Number.isFinite(value) ? `${formatNumber((value / total) * 100)}%` : 'unavailable';

function formatArea(rect: Rect, pageSize: PageSize): string {
  return `Area: x=${formatPercent(rect.x, pageSize.width)}, y=${formatPercent(rect.y, pageSize.height)}, width=${formatPercent(rect.width, pageSize.width)}, height=${formatPercent(rect.height, pageSize.height)}`;
}

function formatAreaPdfCoordinates(rect: Rect): string {
  return `PDF coordinates: x=${formatPdfNumber(rect.x)}, y=${formatPdfNumber(rect.y)}, width=${formatPdfNumber(rect.width)}, height=${formatPdfNumber(rect.height)}`;
}

function formatMarkup(markup: Markup, index: number, pageSize: PageSize): string {
  const lines = [
    `Markup ${index + 1}`,
    `Type: ${markup.type}`,
    `Page: ${markup.page}`,
    `Comment: ${markup.comment || '(empty)'}`,
    `Color: ${markup.color}`,
  ];

  if (markup.type === 'Arrow') {
    const end = markup.end ?? { x: markup.rect.x + markup.rect.width, y: markup.rect.y + markup.rect.height };
    lines.push(
      `Start: x=${formatPercent(markup.rect.x, pageSize.width)}, y=${formatPercent(markup.rect.y, pageSize.height)}`,
      `End: x=${formatPercent(end.x, pageSize.width)}, y=${formatPercent(end.y, pageSize.height)}`,
      `PDF coordinates: startX=${formatPdfNumber(markup.rect.x)}, startY=${formatPdfNumber(markup.rect.y)}, endX=${formatPdfNumber(end.x)}, endY=${formatPdfNumber(end.y)}`,
    );
  } else if (markup.type === 'Text comment' && markup.rect.width === 1 && markup.rect.height === 1) {
    lines.push(
      `Position: x=${formatPercent(markup.rect.x, pageSize.width)}, y=${formatPercent(markup.rect.y, pageSize.height)}`,
      `PDF coordinates: x=${formatPdfNumber(markup.rect.x)}, y=${formatPdfNumber(markup.rect.y)}`,
    );
  } else {
    lines.push(formatArea(markup.rect, pageSize), formatAreaPdfCoordinates(markup.rect));
  }

  return lines.join('\n');
}

export function generateCopilotContext(args: CopilotContextArgs): string {
  const pageMarkups = args.markups.filter((m) => m.page === args.page);
  const revision = Math.max(1, Math.floor(args.revision));
  const markupText = pageMarkups.length === 0
    ? 'No test markups on the current page.'
    : pageMarkups.map((m, index) => formatMarkup(m, index, args.pageSize)).join('\n\n');

  return `COPILOT PDF CONTEXT\nContext revision: ${revision}\nDocument name: ${args.fileName || 'No PDF loaded'}\nCurrent page: ${args.page} of ${args.totalPages || 0}\nTotal pages: ${args.totalPages || 0}\nView mode: ${modeLabel(args.mode)}\nZoom: ${Math.round(args.zoom * 100)}%\nCurrent markup count: ${pageMarkups.length}\n\nCURRENT PAGE TEXT\n${args.currentPageText || '(No text extracted for current page)'}\n\nCURRENT PAGE MARKUPS\n${markupText}\n\nEND OF COPILOT PDF CONTEXT`;
}
