import type { ViewMode } from '../types';

export function shouldRenderTextLayer(mode: ViewMode): boolean {
  return mode === 'text' || mode === 'context';
}

export function shouldRenderCopilotContext(mode: ViewMode): boolean {
  return mode === 'context';
}
