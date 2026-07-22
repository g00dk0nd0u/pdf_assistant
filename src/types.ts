export type ViewMode = 'canvas' | 'text' | 'context';
export type MarkupType = 'Rectangle' | 'Arrow' | 'Cloud' | 'Text comment';
export type MarkupColor = 'Red' | 'Blue' | 'Green';
export type InteractionMode = 'Select Text' | 'Draw Markup';
export interface Point { x: number; y: number }
export interface Rect { x: number; y: number; width: number; height: number }
export interface Markup { id: string; type: MarkupType; page: number; color: MarkupColor; comment: string; rect: Rect; end?: Point }
export interface PageSize { width: number; height: number }
export interface ModeEvaluation {
  copilotAnswer: string;
  pdfTextReadable: boolean;
  japaneseReadable: boolean;
  drawingRecognized: boolean;
  markupTypeReadable: boolean;
  markupCommentReadable: boolean;
  coordinateReadable: boolean;
  hallucinationOrMisrecognition: boolean;
  notes: string;
}
export type EvaluationsByMode = Record<ViewMode, ModeEvaluation>;
