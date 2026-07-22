import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { TextLayer } from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, TextContent } from 'pdfjs-dist/types/src/display/api';
import type { Markup, MarkupColor, MarkupType, Point, ViewMode } from './types';
import { clamp, normalizeMinimumRect, pdfToScreen, rectFromPoints, screenToPdf } from './lib/coordinates';
import { generateCopilotContext, modeLabel } from './lib/context';
import { createReport } from './lib/report';
import './styles.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).toString();
const colors: Record<MarkupColor, string> = { Red: '#e53935', Blue: '#1e88e5', Green: '#43a047' };
const modes: ViewMode[] = ['canvas', 'text', 'context'];

export default function App() {
  const [mode, setMode] = useState<ViewMode>('canvas');
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [baseSize, setBaseSize] = useState({ width: 800, height: 1000 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [pageText, setPageText] = useState('');
  const [markups, setMarkups] = useState<Markup[]>([]);
  const [tool, setTool] = useState<MarkupType>('Rectangle');
  const [color, setColor] = useState<MarkupColor>('Red');
  const [comment, setComment] = useState('Check stair clearance');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Markup | null>(null);
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<Point | null>(null);
  const panStart = useRef<{ mouse: Point; pan: Point } | null>(null);

  const context = useMemo(() => generateCopilotContext({ fileName, page, totalPages, mode, zoom, currentPageText: pageText, markups }), [fileName, page, totalPages, mode, zoom, pageText, markups]);
  const currentMarkups = markups.filter((m) => m.page === page);

  const loadFile = useCallback(async (file: File) => {
    const data = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data }).promise;
    setPdf(doc); setFileName(file.name); setTotalPages(doc.numPages); setPage(1); setPan({ x: 0, y: 0 }); setZoom(1); setMarkups([]); setSelected(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      if (!pdf || !canvasRef.current) return;
      const pdfPage: PDFPageProxy = await pdf.getPage(page);
      const viewport = pdfPage.getViewport({ scale: 1 });
      setBaseSize({ width: viewport.width, height: viewport.height });
      const outputScale = window.devicePixelRatio || 1;
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      await pdfPage.render({ canvasContext: ctx, viewport, transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined }).promise;
      const textContent: TextContent = await pdfPage.getTextContent();
      const text = textContent.items.map((item) => 'str' in item ? item.str : '').join(' ');
      if (!cancelled) setPageText(text);
      if (textRef.current) {
        textRef.current.replaceChildren();
        if (mode !== 'canvas') {
          const layer = new TextLayer({ textContentSource: textContent, container: textRef.current, viewport });
          await layer.render();
        }
      }
    }
    render().catch((e: unknown) => console.error('PDF render failed', e));
    return () => { cancelled = true; };
  }, [pdf, page, mode]);

  const fitWidth = useCallback(() => {
    const container = viewerRef.current; if (!container) return;
    setZoom(clamp((container.clientWidth - 48) / baseSize.width, 0.25, 8)); setPan({ x: 0, y: 0 });
  }, [baseSize.width]);
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    const rect = pageRef.current?.getBoundingClientRect(); if (!rect) return;
    const oldZoom = zoom; const nextZoom = clamp(oldZoom * (e.deltaY < 0 ? 1.12 : 0.88), 0.25, 8);
    const mouse = { x: e.clientX, y: e.clientY };
    const pdfPoint = screenToPdf(mouse, rect, oldZoom, pan);
    setZoom(nextZoom);
    setPan({ x: mouse.x - rect.left - pdfPoint.x * nextZoom, y: mouse.y - rect.top - pdfPoint.y * nextZoom });
  }
  function startMarkup(e: React.MouseEvent) {
    if (e.button === 1) { panStart.current = { mouse: { x: e.clientX, y: e.clientY }, pan }; return; }
    const rect = pageRef.current?.getBoundingClientRect(); if (!rect) return;
    const p = screenToPdf({ x: e.clientX, y: e.clientY }, rect, zoom, pan);
    dragStart.current = p;
    const initial = normalizeMinimumRect({ x: p.x, y: p.y, width: 1, height: 1 });
    setDraft({ id: crypto.randomUUID(), type: tool, page, color, comment, rect: initial, end: tool === 'Arrow' ? { ...p } : undefined });
  }
  function move(e: React.MouseEvent) {
    if (panStart.current) { setPan({ x: panStart.current.pan.x + e.clientX - panStart.current.mouse.x, y: panStart.current.pan.y + e.clientY - panStart.current.mouse.y }); return; }
    if (!dragStart.current || !draft) return;
    const rect = pageRef.current?.getBoundingClientRect(); if (!rect) return;
    const p = screenToPdf({ x: e.clientX, y: e.clientY }, rect, zoom, pan);
    setDraft({ ...draft, rect: normalizeMinimumRect(rectFromPoints(dragStart.current, p)), end: tool === 'Arrow' ? p : undefined });
  }
  function end() { if (draft) { setMarkups((m) => [...m, draft]); setSelected(draft.id); } setDraft(null); dragStart.current = null; panStart.current = null; }
  const deleteSelected = () => { if (selected) setMarkups((m) => m.filter((x) => x.id !== selected)); setSelected(null); };
  const copy = (text: string) => navigator.clipboard.writeText(text);
  const downloadReport = () => { const blob = new Blob([JSON.stringify(createReport({ fileName, mode, page, extractedTextLength: pageText.length, markups: currentMarkups }), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `edge-copilot-pdf-report-${Date.now()}.json`; a.click(); URL.revokeObjectURL(a.href); };

  return <div className="app" onMouseUp={end}>
    <header><input type="file" accept="application/pdf" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
      <a href="/sample-edge-copilot.pdf" download>Sample PDF</a>
      {modes.map((m) => <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>{modeLabel(m)}</button>)}
      <button onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button><input className="pageNo" type="number" value={page} min={1} max={totalPages || 1} onChange={(e) => setPage(clamp(Number(e.target.value), 1, totalPages || 1))} /><span>of {totalPages}</span><button onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</button>
      <span>Zoom {Math.round(zoom * 100)}%</span><button onClick={fitWidth}>Fit to Width</button><button onClick={resetView}>Reset View</button></header>
    <main><section ref={viewerRef} className="viewer" onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFile(f); }} onDragOver={(e) => e.preventDefault()} onWheel={onWheel} onMouseDown={startMarkup} onMouseMove={move}>
      {!pdf && <div className="drop">PDFを選択またはドラッグ＆ドロップしてください</div>}
      <div ref={pageRef} className="page" style={{ width: baseSize.width, height: baseSize.height, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}><canvas ref={canvasRef} /><div ref={textRef} className="textLayer" />
        <svg className="markupLayer">{[...currentMarkups, ...(draft ? [draft] : [])].map((m) => { const p = pdfToScreen({ x: m.rect.x, y: m.rect.y }, 1, { x: 0, y: 0 }); const stroke = colors[m.color]; return <g key={m.id} onClick={(e) => { e.stopPropagation(); setSelected(m.id); }} className={selected === m.id ? 'selected' : ''}>{m.type === 'Arrow' ? <line x1={m.rect.x} y1={m.rect.y} x2={m.end?.x ?? m.rect.x + m.rect.width} y2={m.end?.y ?? m.rect.y + m.rect.height} stroke={stroke} markerEnd="url(#arrow)" /> : m.type === 'Cloud' ? <path d={`M${p.x},${p.y + m.rect.height / 2} q0,-20 20,-20 q10,-22 35,-8 q25,-18 45,5 q25,0 25,25 q0,25 -30,25 h-${Math.max(20, m.rect.width - 95)} q-25,0 -25,-27 z`} fill="none" stroke={stroke} /> : <rect x={m.rect.x} y={m.rect.y} width={m.rect.width} height={m.rect.height} fill="none" stroke={stroke} />}{m.comment && <text x={m.rect.x + 4} y={m.rect.y + 16} fill={stroke}>{m.comment}</text>}</g>;})}<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="currentColor" /></marker></defs></svg></div></section>
      <aside><h3>Markup Tools</h3><select value={tool} onChange={(e) => setTool(e.target.value as MarkupType)}>{(['Rectangle','Arrow','Cloud','Text comment'] as MarkupType[]).map((t)=><option key={t}>{t}</option>)}</select><select value={color} onChange={(e) => setColor(e.target.value as MarkupColor)}>{(['Red','Blue','Green'] as MarkupColor[]).map((c)=><option key={c}>{c}</option>)}</select><textarea value={comment} onChange={(e)=>setComment(e.target.value)} /><button onClick={deleteSelected}>Delete Selected</button><button onClick={()=>copy(pageText)}>Copy Current Page Text</button><button onClick={()=>copy(context)}>Copy Copilot Context</button><button onClick={downloadReport}>Download Test Report</button><div className="dom"><b>DOM検証</b><span>Canvas element count: {document.querySelectorAll('canvas').length}</span><span>Text Layer element count: {mode === 'canvas' ? 0 : textRef.current?.querySelectorAll('span').length ?? 0}</span><span>Extracted text character count: {pageText.length}</span><span>Copilot Context character count: {mode === 'context' ? context.length : 0}</span><span>Current markup count: {currentMarkups.length}</span></div></aside></main>
    {mode === 'context' && <footer><button onClick={() => setExpanded(!expanded)}>{expanded ? 'Collapse' : 'Expand'} Copilot Context</button><pre className={expanded ? 'expanded' : ''}>{context}</pre></footer>}
  </div>;
}
