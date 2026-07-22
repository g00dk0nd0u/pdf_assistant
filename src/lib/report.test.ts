import { describe, expect, it } from 'vitest';
import { createInitialEvaluations, createReport } from './report';

describe('report', () => {
  it('keeps evaluations by mode', () => {
    const evaluations = createInitialEvaluations();
    evaluations.canvas.copilotAnswer = 'A answer';
    evaluations.context.coordinateReadable = true;
    const report = createReport({ fileName: 'x.pdf', mode: 'context', page: 1, extractedTextLength: 10, domPdfTextLength: 8, contextDomLength: 100, markups: [], evaluations });
    expect(report.evaluationsByMode.canvas.copilotAnswer).toBe('A answer');
    expect(report.evaluationsByMode.context.coordinateReadable).toBe(true);
  });
});
