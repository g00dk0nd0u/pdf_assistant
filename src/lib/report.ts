import type { Markup, ViewMode } from '../types';
import { modeLabel } from './context';
export function createReport(args: { fileName: string; mode: ViewMode; page: number; extractedTextLength: number; markups: Markup[] }) {
  return { pdfFileName: args.fileName, verifiedAt: new Date().toISOString(), mode: modeLabel(args.mode), pageNumber: args.page, extractedTextLength: args.extractedTextLength, markups: args.markups, copilotAnswer: '', evaluation: { pdfTextReadable: false, markupReadable: false, commentReadable: false, coordinateReadable: false, hallucinationOrMisrecognition: false }, notes: '' };
}
