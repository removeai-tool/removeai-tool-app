import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_NAME, MAX_UPLOAD_MB } from './config.js';
import { imageFromDataTransfer, removeBackgroundApi } from './lib/image.js';
import Uploader from './components/Uploader.jsx';
import Editor from './components/Editor.jsx';
import DropOverlay from './components/DropOverlay.jsx';
import PageContent, { Breadcrumbs } from './components/PageContent.jsx';
import { USE_CASES } from './pages.jsx';

export default function App({ page }) {
  // job: { id, name, originalUrl, resultUrl?, status: 'processing'|'done'|'error', error? }
  const [job, setJob] = useState(null);
  const [notice, setNotice] = useState('');
  const [dragging, setDragging] = useState(false);
  // 'best' (BiRefNet, sharpest, slower) or 'fast' (ISNet). Remembered between visits.
  const [quality, setQualityState] = useState('best');
  const qualityRef = useRef('best');
  const jobRef = useRef(null);
  const abortRef = useRef(null);

  const setQuality = useCallback((q) => {
    qualityRef.current = q;
    setQualityState(q);
    try {
      localStorage.setItem('quality', q);
    } catch {
      /* storage blocked */
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('quality');
      if (saved === 'fast' || saved === 'best') setQuality(saved);
    } catch {
      /* storage blocked */
    }
  }, [setQuality]);

  const clearJob = useCallback(() => {
    abortRef.current?.abort();
    const old = jobRef.current;
    if (old) {
      URL.revokeObjectURL(old.originalUrl);
      if (old.resultUrl) URL.revokeObjectURL(old.resultUrl);
    }
    jobRef.current = null;
    setJob(null);
  }, []);

  const update = (next) => {
    jobRef.current = next;
    setJob(next);
  };

  const handleFile = useCallback(
    async (file, q = qualityRef.current) => {
      setNotice('');
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setNotice("That doesn't look like an image. Try a PNG, JPG or WEBP.");
        return;
      }
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        setNotice(`That image is too large. The limit is ${MAX_UPLOAD_MB} MB.`);
        return;
      }
      clearJob();
      const controller = new AbortController();
      abortRef.current = controller;
      const id = crypto.randomUUID();
      const base = {
        id,
        name: file.name || 'pasted-image.png',
        originalUrl: URL.createObjectURL(file),
        status: 'processing',
        quality: q,
      };
      update(base);
      try {
        const blob = await removeBackgroundApi(file, controller.signal, q);
        if (jobRef.current?.id !== id) return; // a newer image replaced this one
        update({ ...base, status: 'done', resultUrl: URL.createObjectURL(blob) });
      } catch (err) {
        if (err.name === 'AbortError' || jobRef.current?.id !== id) return;
        update({ ...base, status: 'error', error: err.message });
      }
    },
    [clearJob],
  );

  // Ctrl/Cmd+V anywhere on the page.
  useEffect(() => {
    const onPaste = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const file = imageFromDataTransfer(e.clipboardData);
      if (file) {
        e.preventDefault();
        handleFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  // Drag & drop anywhere on the page.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    const onEnter = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const onLeave = (e) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = imageFromDataTransfer(e.dataTransfer);
      if (file) handleFile(file);
      else setNotice("That doesn't look like an image. Try a PNG, JPG or WEBP.");
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFile]);

  return (
    <div className="app">
      <header className="header">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            if (page.path !== '/') return; // normal navigation to the home page
            e.preventDefault();
            clearJob();
          }}
        >
          <img className="brand-wordmark" src="/wordmark.svg" alt={`${APP_NAME} home`} width="153" height="28" />
        </a>
        <span className="header-tag">Free · No sign-up</span>
      </header>

      <main className="main">
        <Breadcrumbs page={page} />
        {job ? (
          <Editor
            key={job.id}
            job={job}
            defaults={page.tool}
            title={`${page.hero.before} ${page.hero.highlight}`}
            onNewImage={handleFile}
            onReset={clearJob}
            onRetry={handleFile}
            quality={quality}
            onQualityChange={setQuality}
          />
        ) : (
          <Uploader
            hero={page.hero}
            onFile={handleFile}
            notice={notice}
            quality={quality}
            onQualityChange={setQuality}
          />
        )}
        {job && notice && <p className="notice notice-floating" role="alert">{notice}</p>}
        <PageContent page={page} />
      </main>

      <footer className="footer">
        <nav aria-label="Free tools">
          <ul className="footer-links">
            <li><a href="/">Background remover</a></li>
            {USE_CASES.map((u) => (
              <li key={u.path}><a href={u.path}>{u.label}</a></li>
            ))}
          </ul>
        </nav>
        <p>Images are processed on our server and never stored.</p>
      </footer>

      {dragging && <DropOverlay />}
    </div>
  );
}
