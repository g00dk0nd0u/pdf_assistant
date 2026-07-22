import type { EvaluationsByMode, Markup, ViewMode } from '../types';
import { modeLabel } from './context';

export const emptyEvaluation = () => ({
  copilotAnswer: '',
  pdfTextReadable: false,
  japaneseReadable: false,
  drawingRecognized: false,
  markupTypeReadable: false,
  markupCommentReadable: false,
  coordinateReadable: false,
  hallucinationOrMisrecognition: false,
  notes: '',
});

export function createInitialEvaluations(): EvaluationsByMode {
  return { canvas: emptyEvaluation(), text: emptyEvaluation(), context: emptyEvaluation() };
}

export function createReport(args: { fileName: string; mode: ViewMode; page: number; extractedTextLength: number; domPdfTextLength: number; contextDomLength: number; markups: Markup[]; evaluations: EvaluationsByMode }) {
  return {
    pdfFileName: args.fileName,
    verifiedAt: new Date().toISOString(),
    mode: modeLabel(args.mode),
    pageNumber: args.page,
    extractedTextLength: args.extractedTextLength,
    domPdfTextLength: args.domPdfTextLength,
    contextDomLength: args.contextDomLength,
    markups: args.markups,
    evaluationsByMode: args.evaluations,
  };
}
