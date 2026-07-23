import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { TextLayer } from 'pdfjs-dist';
import 'pdfjs-dist/web/pdf_viewer.css';
import type { PDFDocumentProxy, PDFPageProxy, TextContent } from 'pdfjs-dist/types/src/display/api';
import type { PageViewport } from 'pdfjs-dist/types/src/display/display_utils';
import type { EvaluationsByMode, InteractionMode, Markup, MarkupColor, MarkupType, PageSize, Point, ViewMode } from './types';
import { clamp, clientToPdf, clientToViewer, normalizeMinimumRect, rectFromPoints, zoomAtViewerPoint } from './lib/coordinates';
import { generateCopilotContext, modeLabel } from './lib/context';
import { createInitialEvaluations, createReport } from './lib/report';
import { shouldRenderCopilotContext, shouldRenderTextLayer } from './lib/domMode';
import './styles.css';

declare global {
  interface ImportMetaEnv {
    readonly BASE_URL: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).toString();
const colors: Record<MarkupColor, string> = { Red: '#e53935', Blue: '#1e88e5', Green: '#43a047' };
const modes: ViewMode[] = ['canvas', 'text', 'context'];
const interactionModes: InteractionMode[] = ['Select Text', 'Draw Markup'];
const markupCommitDragThreshold = 5;
const defaultViewerSize: PageSize = { width: 900, height: 700 };
const defaultPageSize: PageSize = { width: 595, height: 842 };

interface DomMetrics { canvasCount: number; textLayerContainerCount: number; textLayerSpanCount: number; domPdfTextLength: number; extractedTextLength: number; contextDomLength: number; currentMarkupCount: number }
interface PdfRenderTask { promise: Promise<void>; cancel: () => void }
interface TextLayerSource { textContent: TextContent; viewport: PageViewport }

export default function App() {
  const [mode, setMode] = useState<ViewMode>('canvas');
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);
  const [viewerSize, setViewerSize] = useState<PageSize>(defaultViewerSize);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [pageText, setPageText] = useState('');
  const [markups, setMarkups] = useState<Markup[]>([]);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('Select Text');
  const [tool, setTool] = useState<MarkupType>('Rectangle');
  const [color, setColor] = useState<MarkupColor>('Red');
  const [comment, setComment] = useState('Check stair clearance');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Markup | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [contextRevision, setContextRevision] = useState(1);
  const [evaluations, setEvaluations] = useState<EvaluationsByMode>(createInitialEvaluations);
  const [domMetrics, setDomMetrics] = useState<DomMetrics>({ canvasCount: 0, textLayerContainerCount: 0, textLayerSpanCount: 0, domPdfTextLength: 0, extractedTextLength: 0, contextDomLength: 0, currentMarkupCount: 0 });
  const [textLayerSource, setTextLayerSource] = useState<TextLayerSource | null>(null);
  const [sampleLoadError, setSampleLoadError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef<HTMLPreElement>(null);
  const dragStart = useRef<Point | null>(null);
  const dragStartClient = useRef<Point | null>(null);
  const panStart = useRef<{ pointer: Point; pan: Point } | null>(null);
  const renderTask = useRef<PdfRenderTask | null>(null);
  const textLayer = useRef<TextLayer | null>(null);
  const measureDomRef = useRef<() => void>(() => undefined);

  const currentMarkups = useMemo(() => markups.filter((m) => m.page === page), [markups, page]);
  const currentEvaluation = evaluations[mode];
  const contextStateSignature = useMemo(() => JSON.stringify({ fileName, page, totalPages, pageText, markups, pageSize, zoom, mode }), [fileName, page, totalPages, pageText, markups, pageSize, zoom, mode]);
  useEffect(() => { setContextRevision((revision) => revision + 1); }, [contextStateSignature]);
  const refreshCopilotContext = useCallback(() => { setContextRevision((revision) => revision + 1); }, []);
  const context = useMemo(() => generateCopilotContext({ fileName, page, totalPages, mode, zoom, currentPageText: pageText, markups, pageSize, revision: contextRevision }), [fileName, page, totalPages, mode, zoom, pageText, markups, pageSize, contextRevision]);
  const transform = useMemo(() => ({ viewerSize, pageSize, zoom, pan }), [viewerSize, pageSize, zoom, pan]);

  const measureDom = useCallback(() => {
    const viewer = viewerRef.current;
    const contextText = shouldRenderCopilotContext(mode) ? contextRef.current?.textContent ?? '' : '';
    const textContainer = viewer?.querySelector('[data-pdf-text-layer="true"]') ?? null;
    const textLayerText = textContainer?.textContent ?? '';
    setDomMetrics({
      canvasCount: viewer?.querySelectorAll('canvas').length ?? 0,
      textLayerContainerCount: textContainer ? 1 : 0,
      textLayerSpanCount: textContainer?.querySelectorAll('span').length ?? 0,
      domPdfTextLength: shouldRenderTextLayer(mode) ? textLayerText.length : 0,
      extractedTextLength: pageText.length,
      contextDomLength: contextText.length,
      currentMarkupCount: currentMarkups.length,
    });
  }, [currentMarkups.length, mode, pageText.length]);

  useEffect(() => { measureDomRef.current = measureDom; }, [measureDom]);

  const loadArrayBuffer = useCallback(async (data: ArrayBuffer, name: string) => {
    const doc = await pdfjsLib.getDocument({ data }).promise;
    setPdf(doc); setFileName(name); setTotalPages(doc.numPages); setPage(1); setPan({ x: 0, y: 0 }); setZoom(1); setMarkups([]); setSelected(null); setEvaluations(createInitialEvaluations()); setSampleLoadError('');
  }, []);
  const loadFile = useCallback((file: File) => file.arrayBuffer().then((data) => loadArrayBuffer(data, file.name)), [loadArrayBuffer]);
  const loadSample = useCallback(async () => {
    const samplePdfUrl = `${import.meta.env.BASE_URL}sample-edge-copilot.pdf`;
    try {
      setSampleLoadError('');
      const response = await fetch(samplePdfUrl);
      if (!response.ok) {
        throw new Error(`Failed to load sample PDF: HTTP ${response.status} ${response.statusText} from ${samplePdfUrl}`);
      }
      await loadArrayBuffer(await response.arrayBuffer(), 'sample-edge-copilot.pdf');
    } catch (error) {
      console.error('Sample PDF load failed', error);
      setSampleLoadError('サンプルPDFを読み込めませんでした。');
    }
  }, [loadArrayBuffer]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return undefined;
    const observer = new ResizeObserver(([entry]) => setViewerSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(viewer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    renderTask.current?.cancel();
    setTextLayerSource(null);
    textLayer.current?.cancel();
    textLayer.current = null;
    textRef.current?.replaceChildren();
    async function render() {
      if (!pdf || !canvasRef.current) { setPageText(''); setTextLayerSource(null); return; }
      const pdfPage: PDFPageProxy = await pdf.getPage(page);
      const viewport = pdfPage.getViewport({ scale: 1 });
      if (cancelled) return;
      setPageSize({ width: viewport.width, height: viewport.height });
      const outputScale = window.devicePixelRatio || 1;
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      const task = pdfPage.render({ canvasContext: ctx, viewport, transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined }) as PdfRenderTask;
      renderTask.current = task;
      await task.promise;
      const textContent: TextContent = await pdfPage.getTextContent();
      const extracted = textContent.items.map((item) => 'str' in item ? item.str : '').join(' ');
      if (!cancelled) {
        setPageText(extracted);
        setTextLayerSource({ textContent, viewport });
      }
    }
    render().catch((error: unknown) => { if (!cancelled && !(error instanceof Error && error.name === 'RenderingCancelledException')) console.error('PDF render failed', error); });
    return () => { cancelled = true; renderTask.current?.cancel(); };
  }, [pdf, page]);

  useEffect(() => {
    let cancelled = false;
    textLayer.current?.cancel();
    textLayer.current = null;
    textRef.current?.replaceChildren();
    async function renderTextLayer() {
      if (!textLayerSource || !textRef.current || !shouldRenderTextLayer(mode)) return;
      const layer = new TextLayer({ textContentSource: textLayerSource.textContent, container: textRef.current, viewport: textLayerSource.viewport });
      textLayer.current = layer;
      await layer.render();
      if (!cancelled) requestAnimationFrame(() => measureDomRef.current());
    }
    renderTextLayer().catch((error: unknown) => { if (!cancelled && !(error instanceof Error && error.name === 'RenderingCancelledException')) console.error('Text layer render failed', error); });
    return () => { cancelled = true; textLayer.current?.cancel(); };
  }, [textLayerSource, mode]);

  useEffect(() => { requestAnimationFrame(measureDom); }, [measureDom, context, zoom, pan, textLayerSource]);

  const fitWidth = useCallback(() => { setZoom(clamp((viewerSize.width - 48) / pageSize.width, 0.25, 8)); setPan({ x: 0, y: 0 }); }, [pageSize.width, viewerSize.width]);
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    const rect = viewerRef.current?.getBoundingClientRect(); if (!rect) return;
    const viewerPoint = clientToViewer({ x: e.clientX, y: e.clientY }, rect);
    const next = zoomAtViewerPoint(transform, viewerPoint, zoom * (e.deltaY < 0 ? 1.12 : 0.88));
    setZoom(next.zoom); setPan(next.pan);
  }
  function releasePointerCaptureSafely(e: React.PointerEvent) {
    const viewer = viewerRef.current;
    if (viewer?.hasPointerCapture(e.pointerId)) {
      viewer.releasePointerCapture(e.pointerId);
    }
  }

  function clearPointerInteraction() {
    setDraft(null); dragStart.current = null; dragStartClient.current = null; panStart.current = null;
  }

  function startPointer(e: React.PointerEvent) {
    const viewer = viewerRef.current;
    if (e.button === 1) {
      if (!viewer) return;
      e.preventDefault();
      panStart.current = { pointer: { x: e.clientX, y: e.clientY }, pan };
      viewer.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0 || !pdf || interactionMode !== 'Draw Markup' || !viewer) return;
    const rect = viewer.getBoundingClientRect();
    const p = clientToPdf({ x: e.clientX, y: e.clientY }, rect, transform);
    e.preventDefault();
    dragStart.current = p;
    dragStartClient.current = { x: e.clientX, y: e.clientY };
    viewer.setPointerCapture(e.pointerId);
    const initial = normalizeMinimumRect({ x: p.x, y: p.y, width: 1, height: 1 });
    setDraft({ id: crypto.randomUUID(), type: tool, page, color, comment, rect: initial, end: tool === 'Arrow' ? { ...p } : undefined });
  }
  function movePointer(e: React.PointerEvent) {
    if (panStart.current) { setPan({ x: panStart.current.pan.x + e.clientX - panStart.current.pointer.x, y: panStart.current.pan.y + e.clientY - panStart.current.pointer.y }); return; }
    if (!dragStart.current || !draft) return;
    const rect = viewerRef.current?.getBoundingClientRect(); if (!rect) return;
    const p = clientToPdf({ x: e.clientX, y: e.clientY }, rect, transform);
    setDraft({ ...draft, rect: normalizeMinimumRect(rectFromPoints(dragStart.current, p)), end: tool === 'Arrow' ? p : undefined });
  }
  function endPointer(e: React.PointerEvent) {
    releasePointerCaptureSafely(e);
    if (draft) {
      const start = dragStartClient.current;
      const distance = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 0;
      if (draft.type === 'Text comment' || distance >= markupCommitDragThreshold) {
        setMarkups((m) => [...m, draft]);
        setSelected(draft.id);
      }
    }
    clearPointerInteraction();
  }

  function cancelPointer(e: React.PointerEvent) {
    releasePointerCaptureSafely(e);
    clearPointerInteraction();
  }
  const deleteSelected = () => { if (selected) setMarkups((m) => m.filter((x) => x.id !== selected)); setSelected(null); };
  const copy = (text: string) => navigator.clipboard.writeText(text);
  const updateEvaluation = (patch: Partial<typeof currentEvaluation>) => setEvaluations((prev) => ({ ...prev, [mode]: { ...prev[mode], ...patch } }));
  const downloadReport = () => { const blob = new Blob([JSON.stringify(createReport({ fileName, mode, page, extractedTextLength: pageText.length, domPdfTextLength: domMetrics.domPdfTextLength, contextDomLength: domMetrics.contextDomLength, markups: currentMarkups, evaluations }), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `edge-copilot-pdf-report-${Date.now()}.json`; a.click(); URL.revokeObjectURL(a.href); };

  return <div className="app">
    <header className="appBar">
      <div className="appBrand">PDF Assistant</div>
      <div className="appBarGroup fileGroup">
        <input className="fileInput" type="file" accept="application/pdf" aria-label="PDFファイル選択" title="PDFファイル選択" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
        <button className="secondaryButton" onClick={loadSample}>Load Sample PDF</button>
      </div>
      <div className="segmentControl" role="group" aria-label="表示モード">
        {modes.map((m) => <button key={m} className={mode === m ? 'active' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>{modeLabel(m)}</button>)}
      </div>
      <div className="appBarGroup pageControls">
        <button className="secondaryButton" onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <input className="pageNo" aria-label="ページ番号" title="ページ番号" type="number" value={page} min={1} max={totalPages || 1} onChange={(e) => setPage(clamp(Number(e.target.value), 1, totalPages || 1))} />
        <span className="pageCount">{page} / {totalPages}</span>
        <button className="secondaryButton" onClick={() => setPage((p) => Math.min(totalPages || 1, p + 1))}>Next</button>
        <span className="zoomReadout">{Math.round(zoom * 100)}%</span>
        <button className="secondaryButton" onClick={fitWidth}>Fit Width</button>
        <button className="secondaryButton" onClick={resetView}>Reset</button>
      </div>
    </header>
    <main className="workspace">
      <nav className="toolRail" aria-label="PDF操作ツール">
        {interactionModes.map((m) => <button key={m} title={m} aria-label={m} aria-pressed={interactionMode === m} className={`railButton ${interactionMode === m ? 'active' : ''}`} onClick={() => setInteractionMode(m)}><span>{m === 'Select Text' ? 'T' : '✚'}</span><small>{m === 'Select Text' ? 'Select' : 'Draw'}</small></button>)}
        <div className="railDivider" />
        {(['Rectangle','Arrow','Cloud','Text comment'] as MarkupType[]).map((t) => <button key={t} title={t} aria-label={t} aria-pressed={tool === t} className={`railButton markupTool ${tool === t ? 'active' : ''} ${interactionMode !== 'Draw Markup' ? 'muted' : ''}`} onClick={() => setTool(t)}><span>{t === 'Rectangle' ? '▭' : t === 'Arrow' ? '↗' : t === 'Cloud' ? '☁' : '※'}</span><small>{t === 'Text comment' ? 'Text' : t}</small></button>)}
      </nav>
      <section ref={viewerRef} className={`viewer ${interactionMode === 'Draw Markup' ? 'drawMode' : 'selectMode'}`} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFile(f); }} onDragOver={(e) => e.preventDefault()} onWheel={onWheel} onPointerDown={startPointer} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={cancelPointer}>
        {!pdf && <div className="drop"><strong>PDFをドロップ</strong><span>ファイル選択、ドラッグ＆ドロップ、またはサンプルPDFを読み込んでください。</span>{sampleLoadError && <span role="alert">{sampleLoadError}</span>}</div>}
        <div className="page" style={{ width: pageSize.width, height: pageSize.height, left: `calc(50% - ${pageSize.width / 2}px)`, top: `calc(50% - ${pageSize.height / 2}px)`, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}><canvas ref={canvasRef} />{shouldRenderTextLayer(mode) && <div ref={textRef} className="textLayer" data-pdf-text-layer="true" />}
          <svg className="markupLayer">{[...currentMarkups, ...(draft ? [draft] : [])].map((m) => { const stroke = colors[m.color]; return <g key={m.id} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setSelected(m.id); }} className={selected === m.id ? 'selected' : ''}>{m.type === 'Arrow' ? <line x1={m.rect.x} y1={m.rect.y} x2={m.end?.x ?? m.rect.x + m.rect.width} y2={m.end?.y ?? m.rect.y + m.rect.height} stroke={stroke} markerEnd={`url(#arrow-${m.color})`} /> : m.type === 'Cloud' ? <path d={`M${m.rect.x},${m.rect.y + m.rect.height * 0.5} C${m.rect.x},${m.rect.y} ${m.rect.x + m.rect.width * 0.25},${m.rect.y} ${m.rect.x + m.rect.width * 0.3},${m.rect.y + m.rect.height * 0.15} C${m.rect.x + m.rect.width * 0.45},${m.rect.y - 2} ${m.rect.x + m.rect.width * 0.65},${m.rect.y} ${m.rect.x + m.rect.width * 0.7},${m.rect.y + m.rect.height * 0.15} C${m.rect.x + m.rect.width},${m.rect.y + m.rect.height * 0.1} ${m.rect.x + m.rect.width},${m.rect.y + m.rect.height * 0.9} ${m.rect.x + m.rect.width * 0.72},${m.rect.y + m.rect.height * 0.85} C${m.rect.x + m.rect.width * 0.62},${m.rect.y + m.rect.height} ${m.rect.x + m.rect.width * 0.38},${m.rect.y + m.rect.height} ${m.rect.x + m.rect.width * 0.28},${m.rect.y + m.rect.height * 0.85} C${m.rect.x},${m.rect.y + m.rect.height * 0.9} ${m.rect.x},${m.rect.y + m.rect.height * 0.55} ${m.rect.x},${m.rect.y + m.rect.height * 0.5} Z`} fill="none" stroke={stroke} /> : m.type === 'Text comment' ? <text x={m.rect.x} y={m.rect.y + 16} fill={stroke}>{m.comment || 'Text comment'}</text> : <rect x={m.rect.x} y={m.rect.y} width={m.rect.width} height={m.rect.height} fill="none" stroke={stroke} />}{m.type !== 'Text comment' && m.comment && <text x={m.rect.x + 4} y={m.rect.y + 16} fill={stroke}>{m.comment}</text>}</g>;})}<defs>{Object.entries(colors).map(([name, stroke]) => <marker key={name} id={`arrow-${name}`} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill={stroke} /></marker>)}</defs></svg></div>
      </section>
      <aside className="inspector">
        <section className="panelSection"><h3>Markup Properties</h3><label>Interaction Mode<select value={interactionMode} onChange={(e) => setInteractionMode(e.target.value as InteractionMode)}>{interactionModes.map((m)=><option key={m}>{m}</option>)}</select></label><label>Markup Tool<select value={tool} onChange={(e) => setTool(e.target.value as MarkupType)}>{(['Rectangle','Arrow','Cloud','Text comment'] as MarkupType[]).map((t)=><option key={t}>{t}</option>)}</select></label><label>Color<select value={color} onChange={(e) => setColor(e.target.value as MarkupColor)}>{(['Red','Blue','Green'] as MarkupColor[]).map((c)=><option key={c}>{c}</option>)}</select></label><label>Comment<textarea value={comment} onChange={(e)=>setComment(e.target.value)} /></label><button className="dangerButton" onClick={deleteSelected}>Delete Selected</button></section>
        <section className="panelSection"><h3>Actions</h3><button className="primaryButton" onClick={()=>copy(pageText)}>Copy Current Page Text</button><button className="secondaryButton" onClick={()=>copy(context)}>Copy Copilot Context</button><button className="secondaryButton" onClick={refreshCopilotContext} disabled={!shouldRenderCopilotContext(mode)}>Refresh Copilot Context</button><button className="secondaryButton" onClick={downloadReport}>Download Test Report</button></section>
        <section className="panelSection"><h3>DOM Inspection</h3><div className="domGrid"><span>Canvas count</span><b>{domMetrics.canvasCount}</b><span>Text Layer container count</span><b>{domMetrics.textLayerContainerCount}</b><span>Text Layer span count</span><b>{domMetrics.textLayerSpanCount}</b><span>DOM PDF text chars</span><b>{domMetrics.domPdfTextLength}</b><span>Extracted PDF text chars</span><b>{domMetrics.extractedTextLength}</b><span>Copilot Context DOM chars</span><b>{domMetrics.contextDomLength}</b><span>Current markup count</span><b>{domMetrics.currentMarkupCount}</b></div></section>
        <section className="panelSection"><h3>Copilot Evaluation: {modeLabel(mode)}</h3><textarea placeholder="Copilot回答" value={currentEvaluation.copilotAnswer} onChange={(e)=>updateEvaluation({ copilotAnswer: e.target.value })} />{[['pdfTextReadable','PDF本文を読めた'],['japaneseReadable','日本語を読めた'],['drawingRecognized','図面内容を認識した'],['markupTypeReadable','マークアップ種類を読めた'],['markupCommentReadable','マークアップコメントを読めた'],['coordinateReadable','座標情報を読めた'],['hallucinationOrMisrecognition','誤認識があった']] .map(([key,label]) => <label className="checkRow" key={key}><input type="checkbox" checked={Boolean(currentEvaluation[key as keyof typeof currentEvaluation])} onChange={(e)=>updateEvaluation({ [key]: e.target.checked })} /> {label}</label>)}<textarea placeholder="自由記述メモ" value={currentEvaluation.notes} onChange={(e)=>updateEvaluation({ notes: e.target.value })} /></section>
      </aside>
    </main>
    {shouldRenderCopilotContext(mode) && <footer className="contextDrawer"><button className="secondaryButton" onClick={() => setExpanded(!expanded)}>{expanded ? 'Collapse' : 'Expand'} Copilot Context</button><pre key={contextRevision} ref={contextRef} className={expanded ? 'expanded' : ''}>{context}</pre></footer>}
    <div className="statusBar"><span>{fileName || 'No file loaded'}</span><span>Page {page} / {totalPages || 0}</span><span>Zoom {Math.round(zoom * 100)}%</span><span>{interactionMode}</span><span>{modeLabel(mode)}</span><span>Markups {currentMarkups.length}</span></div>
  </div>;
}
