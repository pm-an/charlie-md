import { memo, useState, useEffect, useRef, useCallback } from 'react';

let mermaidPromise: Promise<typeof import('mermaid')> | null = null;
let mermaidReady = false;
let lastTheme = '';
let idCounter = 0;

function getThemeKind(): 'light' | 'dark' {
  const kind = document.body.dataset.vscodeThemeKind;
  return kind === 'vscode-light' ? 'light' : 'dark';
}

/** Charlie MD polished theme variables — warm greys + orange accent */
const charlieLightTheme = {
  primaryColor: '#FFF0E9',
  primaryBorderColor: '#DC6C40',
  primaryTextColor: '#2D2D2D',
  secondaryColor: '#F5F5F5',
  secondaryBorderColor: '#D0D0D0',
  secondaryTextColor: '#2D2D2D',
  tertiaryColor: '#EAF0F6',
  tertiaryBorderColor: '#B8C9D9',
  tertiaryTextColor: '#2D2D2D',
  lineColor: '#888888',
  textColor: '#2D2D2D',
  edgeLabelBackground: '#FFFFFF',
  fontSize: '14px',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  nodeRadius: 8,
  nodeBorder: '1.5px',
  clusterBkg: '#FAFAFA',
  clusterBorder: '#E0E0E0',
  actorBkg: '#FFF0E9',
  actorBorder: '#DC6C40',
  actorTextColor: '#2D2D2D',
  activationBorderColor: '#DC6C40',
  activationBkgColor: '#FFF6F2',
  signalColor: '#555555',
  signalTextColor: '#2D2D2D',
  noteBkgColor: '#FFF8E1',
  noteBorderColor: '#E0C97F',
  noteTextColor: '#5D4E37',
  pie1: '#DC6C40',
  pie2: '#5B8DBE',
  pie3: '#6BAB73',
  pie4: '#E8A848',
  pie5: '#9B7EB8',
  pie6: '#E88B8B',
  pie7: '#66B5B5',
  pieOuterStrokeColor: '#FFFFFF',
  pieStrokeWidth: '2px',
  taskBkgColor: '#DC6C40',
  taskBorderColor: '#B85630',
  taskTextColor: '#FFFFFF',
  taskTextLightColor: '#FFFFFF',
  doneTaskBkgColor: '#6BAB73',
  doneTaskBorderColor: '#4F8A58',
  activeTaskBkgColor: '#5B8DBE',
  activeTaskBorderColor: '#3E6D99',
  critBkgColor: '#E88B8B',
  critBorderColor: '#CC5C5C',
  gridColor: '#E5E5E5',
  todayLineColor: '#DC6C40',
  labelColor: '#2D2D2D',
  altBackground: '#F8F8F8',
  classText: '#2D2D2D',
  relationColor: '#888888',
};

const charlieDarkTheme = {
  primaryColor: '#3D2A20',
  primaryBorderColor: '#DC6C40',
  primaryTextColor: '#E0E0E0',
  secondaryColor: '#2A2A2A',
  secondaryBorderColor: '#555555',
  secondaryTextColor: '#E0E0E0',
  tertiaryColor: '#1E2D3D',
  tertiaryBorderColor: '#3E5D7D',
  tertiaryTextColor: '#E0E0E0',
  lineColor: '#777777',
  textColor: '#E0E0E0',
  edgeLabelBackground: '#1E1E1E',
  fontSize: '14px',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  nodeRadius: 8,
  nodeBorder: '1.5px',
  clusterBkg: '#252525',
  clusterBorder: '#444444',
  actorBkg: '#3D2A20',
  actorBorder: '#DC6C40',
  actorTextColor: '#E0E0E0',
  activationBorderColor: '#DC6C40',
  activationBkgColor: '#3D2A20',
  signalColor: '#AAAAAA',
  signalTextColor: '#E0E0E0',
  noteBkgColor: '#3D3520',
  noteBorderColor: '#7D6D40',
  noteTextColor: '#E0D0A0',
  pie1: '#DC6C40',
  pie2: '#5B8DBE',
  pie3: '#6BAB73',
  pie4: '#E8A848',
  pie5: '#9B7EB8',
  pie6: '#E88B8B',
  pie7: '#66B5B5',
  pieOuterStrokeColor: '#1E1E1E',
  pieStrokeWidth: '2px',
  taskBkgColor: '#DC6C40',
  taskBorderColor: '#B85630',
  taskTextColor: '#FFFFFF',
  taskTextLightColor: '#FFFFFF',
  doneTaskBkgColor: '#6BAB73',
  doneTaskBorderColor: '#4F8A58',
  activeTaskBkgColor: '#5B8DBE',
  activeTaskBorderColor: '#3E6D99',
  critBkgColor: '#E88B8B',
  critBorderColor: '#CC5C5C',
  gridColor: '#333333',
  todayLineColor: '#DC6C40',
  labelColor: '#E0E0E0',
  altBackground: '#252525',
  classText: '#E0E0E0',
  relationColor: '#777777',
};

async function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid');
  }
  const mermaid = (await mermaidPromise).default;
  const themeKind = getThemeKind();
  // Only re-initialize if first time or theme changed
  if (!mermaidReady || themeKind !== lastTheme) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'loose',
      theme: 'base',
      themeVariables: themeKind === 'light' ? charlieLightTheme : charlieDarkTheme,
    });
    mermaidReady = true;
    lastTheme = themeKind;
  }
  return mermaid;
}

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 4;
const ZOOM_STEP = 0.25;

interface MermaidBlockProps {
  code: string;
}

export default memo(function MermaidBlock({ code }: MermaidBlockProps) {
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const renderIdRef = useRef(0);

  // Zoom/pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset zoom/pan when diagram content changes
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [code]);

  useEffect(() => {
    let cancelled = false;
    const renderId = `mermaid-${++idCounter}-${++renderIdRef.current}`;

    getMermaid().then(async (mermaid) => {
      if (cancelled) return;
      try {
        const { svg: result } = await mermaid.render(renderId, code);
        if (!cancelled) {
          setSvg(result);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to render diagram');
          setSvg(null);
        }
        const el = document.getElementById('d' + renderId);
        if (el) el.remove();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [code]);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(z + ZOOM_STEP, ZOOM_MAX));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(z - ZOOM_STEP, ZOOM_MIN));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Native wheel listener with { passive: false } so preventDefault actually works
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
      setZoom((z) => Math.min(Math.max(z + delta, ZOOM_MIN), ZOOM_MAX));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [svg]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (zoom <= 1) return;
      e.preventDefault();
      setDragging(true);
      dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    },
    [zoom, pan],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy });
    },
    [dragging],
  );

  const handleMouseUp = useCallback(() => {
    setDragging(false);
  }, []);

  // Release drag if mouse leaves the container
  const handleMouseLeave = useCallback(() => {
    if (dragging) setDragging(false);
  }, [dragging]);

  if (error) {
    return (
      <div className="code-block-wrapper">
        <pre className="mermaid-error">{code}</pre>
        <p
          className="text-xs mt-1"
          style={{ color: 'var(--vscode-descriptionForeground)' }}
        >
          Diagram error: {error}
        </p>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="code-block-wrapper">
        <pre>
          <code className="language-mermaid">{code}</code>
        </pre>
      </div>
    );
  }

  const isZoomed = zoom !== 1;

  return (
    <div className="mermaid-block-container">
      {/* Zoom controls */}
      <div className="mermaid-controls">
        <button
          className="mermaid-ctrl-btn"
          onClick={handleZoomOut}
          disabled={zoom <= ZOOM_MIN}
          title="Zoom out"
        >
          −
        </button>
        <button
          className="mermaid-ctrl-label"
          onClick={handleReset}
          title="Reset zoom"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          className="mermaid-ctrl-btn"
          onClick={handleZoomIn}
          disabled={zoom >= ZOOM_MAX}
          title="Zoom in"
        >
          +
        </button>
      </div>

      {/* Diagram viewport */}
      <div
        ref={containerRef}
        className="mermaid-viewport"
        style={{ cursor: isZoomed ? (dragging ? 'grabbing' : 'grab') : 'default' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        <div
          className="mermaid-block"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    </div>
  );
});
