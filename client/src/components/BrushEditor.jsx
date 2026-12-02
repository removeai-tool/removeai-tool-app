import { useCallback, useEffect, useRef, useState } from 'react';

const HISTORY_BUDGET_BYTES = 200 * 1024 * 1024; // undo memory cap

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = url;
  });
}

/**
 * Manual touch-up on top of the AI result.
 *   erase:   paint to make areas transparent
 *   restore: paint to bring back pixels from the original photo
 * Calls onChange(blob) with a PNG after every stroke / undo / redo / reset.
 */
export default function BrushEditor({ originalUrl, resultUrl, background, mode, brushSize, visible, onChange }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const aiImgRef = useRef(null);
  const patternRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const maxHistory = useRef(20);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState({ undo: 0, redo: 0, edited: false });
  const [cursor, setCursor] = useState(null);

  // Load the AI result into the canvas and prepare the "restore" pattern from the original photo.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadImage(resultUrl), loadImage(originalUrl)]).then(([ai, orig]) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      canvas.width = ai.naturalWidth;
      canvas.height = ai.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(ai, 0, 0);
      ctxRef.current = ctx;
      aiImgRef.current = ai;
      // The server may have downscaled very large photos; scale the original to match.
      const pattern = ctx.createPattern(orig, 'no-repeat');
      pattern.setTransform(new DOMMatrix().scale(canvas.width / orig.naturalWidth, canvas.height / orig.naturalHeight));
      patternRef.current = pattern;
      const bytes = canvas.width * canvas.height * 4;
      maxHistory.current = Math.max(3, Math.min(30, Math.floor(HISTORY_BUDGET_BYTES / bytes)));
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
    // Only on mount: the canvas then becomes the source of truth for edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateCounts = () =>
    setCounts({ undo: undoStack.current.length, redo: redoStack.current.length, edited: true });

  const commit = useCallback(() => {
    canvasRef.current.toBlob((blob) => blob && onChange(blob), 'image/png');
  }, [onChange]);

  const snapshot = () => ctxRef.current.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);

  const pushUndo = () => {
    undoStack.current.push(snapshot());
    if (undoStack.current.length > maxHistory.current) undoStack.current.shift();
    redoStack.current = [];
  };

  const undo = useCallback(() => {
    if (!undoStack.current.length) return;
    redoStack.current.push(snapshot());
    ctxRef.current.putImageData(undoStack.current.pop(), 0, 0);
    updateCounts();
    commit();
  }, [commit]);

  const redo = useCallback(() => {
    if (!redoStack.current.length) return;
    undoStack.current.push(snapshot());
    ctxRef.current.putImageData(redoStack.current.pop(), 0, 0);
    updateCounts();
    commit();
  }, [commit]);

  const reset = () => {
    pushUndo();
    const ctx = ctxRef.current;
    ctx.save();
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(aiImgRef.current, 0, 0);
    ctx.restore();
    updateCounts();
    commit();
  };

  // Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Ctrl+Y while the brush editor is open.
  useEffect(() => {
    if (!visible) return;
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.target.closest?.('input, textarea')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, undo, redo]);

  const toCanvas = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    return { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale, scale };
  };

  const applyStyle = (ctx) => {
    if (mode === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = ctx.fillStyle = '#000';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = ctx.fillStyle = patternRef.current;
    }
  };

  const dot = (p) => {
    const ctx = ctxRef.current;
    ctx.save();
    applyStyle(ctx);
    ctx.beginPath();
    ctx.arc(p.x, p.y, (brushSize * p.scale) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const line = (a, b) => {
    const ctx = ctxRef.current;
    ctx.save();
    applyStyle(ctx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize * b.scale;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  };

  const moveCursor = (e) => {
    const rect = wrapRef.current.getBoundingClientRect();
    setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const onPointerDown = (e) => {
    if (!ready || e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo();
    drawing.current = true;
    const p = toCanvas(e);
    last.current = p;
    dot(p);
  };

  const onPointerMove = (e) => {
    moveCursor(e);
    if (!drawing.current) return;
    const events = e.nativeEvent.getCoalescedEvents?.() || [e.nativeEvent];
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const p = toCanvas(ev);
      line(last.current, p);
      last.current = p;
    }
  };

  const endStroke = () => {
    if (!drawing.current) return;
    drawing.current = false;
    updateCounts();
    commit();
  };

  const transparent = background === 'transparent';

  return (
    <div className="brush-editor" style={visible ? undefined : { display: 'none' }}>
      <div
        ref={wrapRef}
        className={`brush-surface ${transparent ? 'checker' : ''}`}
        style={transparent ? undefined : { background }}
        onPointerLeave={() => setCursor(null)}
      >
        {mode === 'restore' && <img className="brush-ghost" src={originalUrl} alt="" aria-hidden="true" />}
        <canvas
          ref={canvasRef}
          className="brush-canvas"
          aria-label={mode === 'erase' ? 'Paint to erase' : 'Paint to restore'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
        />
        {cursor && (
          <span
            className={`brush-cursor ${mode}`}
            style={{ left: cursor.x, top: cursor.y, width: brushSize, height: brushSize }}
            aria-hidden="true"
          />
        )}
        {!ready && <div className="brush-loading">Loading editor…</div>}
      </div>

      <div className="brush-actions">
        <button className="btn btn-ghost btn-sm" onClick={undo} disabled={!counts.undo} title="Undo (Ctrl+Z)">
          ↶ Undo
        </button>
        <button className="btn btn-ghost btn-sm" onClick={redo} disabled={!counts.redo} title="Redo (Ctrl+Shift+Z)">
          ↷ Redo
        </button>
        <button className="btn btn-ghost btn-sm" onClick={reset} disabled={!counts.edited} title="Go back to the AI result">
          Reset
        </button>
      </div>
    </div>
  );
}
