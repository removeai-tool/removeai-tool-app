import { useCallback, useEffect, useRef, useState } from 'react';
import CompareSlider from './CompareSlider.jsx';
import BrushEditor from './BrushEditor.jsx';
import { FORMATS, copyImage, downloadBlob, exportImage } from '../lib/image.js';
import QualityToggle from './QualityToggle.jsx';

const BACKGROUNDS = [
  { value: 'transparent', label: 'Transparent' },
  { value: '#ffffff', label: 'White' },
  { value: '#000000', label: 'Black' },
  { value: '#FFD43B', label: 'Yellow' },
  { value: '#4FA3FF', label: 'Blue' },
  { value: '#3CC47C', label: 'Green' },
  { value: '#FF6B6B', label: 'Red' },
];

function baseName(name) {
  return name.replace(/\.[^.]+$/, '') || 'image';
}

export default function Editor({ job, defaults, title, onNewImage, onReset, onRetry, quality, onQualityChange }) {
  const [background, setBackground] = useState(defaults?.background || 'transparent');
  const [format, setFormat] = useState(defaults?.format || 'png');
  const [busy, setBusy] = useState(''); // 'download' | 'copy' | ''
  const [toast, setToast] = useState(null); // { kind, text }
  const [view, setView] = useState('compare'); // 'compare' | 'erase' | 'restore'
  const [brushSize, setBrushSize] = useState(36);
  const [editedUrl, setEditedUrl] = useState(null); // result after manual touch-ups
  const [slow, setSlow] = useState(false);
  const inputRef = useRef(null);
  const toastTimer = useRef(null);
  const editedRef = useRef(null);
  const done = job.status === 'done';
  const selected = FORMATS.find((f) => f.id === format);
  const currentUrl = editedUrl || job.resultUrl;

  // Brush edits produce a new PNG; keep only the latest one in memory.
  const onBrushChange = useCallback((blob) => {
    const url = URL.createObjectURL(blob);
    if (editedRef.current) URL.revokeObjectURL(editedRef.current);
    editedRef.current = url;
    setEditedUrl(url);
  }, []);
  useEffect(() => () => editedRef.current && URL.revokeObjectURL(editedRef.current), []);

  // The best-quality model can take a while on CPU servers; tell people it's still working.
  useEffect(() => {
    if (job.status !== 'processing') return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [job.status]);

  const flash = (kind, text) => {
    setToast({ kind, text });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  const onDownload = async () => {
    setBusy('download');
    try {
      const blob = await exportImage(currentUrl, { format, background });
      downloadBlob(blob, `${baseName(job.name)}-no-bg.${format}`);
    } catch (err) {
      flash('error', err.message || 'Download failed.');
    } finally {
      setBusy('');
    }
  };

  const onCopy = async () => {
    setBusy('copy');
    try {
      await copyImage(currentUrl, background);
      flash('ok', 'Copied! Paste it anywhere with Ctrl+V.');
    } catch (err) {
      flash('error', err.message || "Couldn't copy the image.");
    } finally {
      setBusy('');
    }
  };

  // Re-process the same original image (optionally with a different quality).
  const retry = async (q = job.quality) => {
    const blob = await fetch(job.originalUrl).then((r) => r.blob());
    onRetry(new File([blob], job.name, { type: blob.type }), q);
  };

  const changeQuality = (q) => {
    onQualityChange(q);
    if (q !== job.quality && job.status !== 'processing') retry(q);
  };

  return (
    <section className="editor">
      {/* Keeps exactly one H1 on the page while the editor replaces the hero. */}
      <h1 className="sr-only">{title}</h1>
      <div className="stage-col">
        {done && (
          <div className="toolbar" role="toolbar" aria-label="Edit tools">
            <div className="segmented" role="radiogroup" aria-label="Mode">
              {[
                ['compare', 'Compare'],
                ['erase', 'Erase'],
                ['restore', 'Restore'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={view === id}
                  className={view === id ? 'active' : ''}
                  onClick={() => setView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {view !== 'compare' && (
              <label className="brush-size">
                <span>Brush</span>
                <input
                  type="range"
                  min="4"
                  max="160"
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  aria-label="Brush size"
                />
                <span
                  className="brush-size-dot"
                  style={{ width: Math.min(brushSize, 28), height: Math.min(brushSize, 28) }}
                  aria-hidden="true"
                />
              </label>
            )}
          </div>
        )}
        {done && view !== 'compare' && (
          <p className="muted small tool-hint">
            {view === 'erase'
              ? 'Paint over leftover background to remove it.'
              : 'Paint over parts the AI cut off to bring them back. The faded image shows the original.'}{' '}
            Ctrl+Z to undo.
          </p>
        )}

        <div className="stage">
          {done && view === 'compare' && (
            <CompareSlider before={job.originalUrl} after={currentUrl} background={background} />
          )}
          {done && (
            <BrushEditor
              originalUrl={job.originalUrl}
              resultUrl={job.resultUrl}
              background={background}
              mode={view === 'restore' ? 'restore' : 'erase'}
              brushSize={brushSize}
              visible={view !== 'compare'}
              onChange={onBrushChange}
            />
          )}

          {job.status === 'processing' && (
            <div className="processing">
              <img src={job.originalUrl} alt="Your uploaded image" />
              <div className="scan" aria-hidden="true" />
              <div className="processing-label" role="status">
                <span className="spinner" aria-hidden="true" />
                {slow && job.quality === 'best'
                  ? 'Getting every edge right… this can take up to a minute'
                  : 'Removing background…'}
              </div>
            </div>
          )}

        {job.status === 'error' && (
          <div className="error-box" role="alert">
            <img src={job.originalUrl} alt="" />
            <p>{job.error}</p>
            <div className="row">
              <button className="btn btn-primary" onClick={() => retry()}>Try again</button>
              <button className="btn btn-ghost" onClick={onReset}>Upload a different image</button>
            </div>
          </div>
        )}
        </div>
      </div>

      <aside className="panel">
        <div className="panel-section">
          <h2>Download</h2>
          <div className="formats" role="radiogroup" aria-label="File format">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                role="radio"
                aria-checked={format === f.id}
                className={`chip ${format === f.id ? 'active' : ''}`}
                onClick={() => setFormat(f.id)}
                disabled={!done}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="muted small">
            {selected.hint}
            {!selected.alpha && background === 'transparent' && ' (white background)'}
          </p>
          <button className="btn btn-primary btn-block" onClick={onDownload} disabled={!done || !!busy}>
            {busy === 'download' ? 'Preparing…' : `Download ${selected.label}`}
          </button>
          <button className="btn btn-outline btn-block" onClick={onCopy} disabled={!done || !!busy}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            {busy === 'copy' ? 'Copying…' : 'Copy image'}
          </button>
        </div>

        <div className="panel-section">
          <h2>Quality</h2>
          <QualityToggle value={quality} onChange={changeQuality} disabled={job.status === 'processing'} compact />
        </div>

        <div className="panel-section">
          <h2>Background</h2>
          <div className="swatches" role="radiogroup" aria-label="Background color">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.value}
                role="radio"
                aria-checked={background === b.value}
                aria-label={b.label}
                title={b.label}
                className={`swatch ${b.value === 'transparent' ? 'checker' : ''} ${background === b.value ? 'active' : ''}`}
                style={b.value === 'transparent' ? undefined : { background: b.value }}
                onClick={() => setBackground(b.value)}
                disabled={!done}
              />
            ))}
            <label
              className={`swatch swatch-custom ${!BACKGROUNDS.some((b) => b.value === background) ? 'active' : ''}`}
              title="Custom color"
            >
              <input
                type="color"
                aria-label="Custom background color"
                onChange={(e) => setBackground(e.target.value)}
                disabled={!done}
              />
            </label>
          </div>
        </div>

        <div className="panel-section">
          <button className="btn btn-ghost btn-block" onClick={() => inputRef.current?.click()}>
            + Upload new image
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              onNewImage(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <p className="muted small center">or drop / paste another image anywhere</p>
        </div>
      </aside>

      {toast && <div className={`toast toast-${toast.kind}`} role="status">{toast.text}</div>}
    </section>
  );
}
