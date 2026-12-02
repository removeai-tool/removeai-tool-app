import { useEffect, useRef, useState } from 'react';
import QualityToggle from './QualityToggle.jsx';

export default function Uploader({ hero, onFile, notice, quality, onQualityChange }) {
  const inputRef = useRef(null);
  // Decided after hydration so the prerendered HTML matches on every OS.
  const [isMac, setIsMac] = useState(false);
  useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="free-badge">
          <span className="free-badge-tag">100% FREE</span>
          No watermark
        </p>
        <h1 className={`${hero.before} ${hero.highlight}`.length > 24 ? 'h1-long' : undefined}>
          {hero.before} <br />
          <span className="highlight">{hero.highlight}</span>
        </h1>
        <p className="lead">{hero.lead}</p>
        <img className="hero-art" src="/logo.svg" alt="" aria-hidden="true" width="160" height="160" />
      </div>

      <div className="upload-card">
        <button className="btn btn-primary btn-xl" onClick={() => inputRef.current?.click()}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M12 16V4m0 0l-5 5m5-5l5 5M5 20h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Upload Image
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <p className="upload-hint">
          <strong>or drop a file,</strong>
          <br />
          paste an image with <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd> + <kbd>V</kbd>
        </p>
        <QualityToggle value={quality} onChange={onQualityChange} />
        {notice && <p className="notice" role="alert">{notice}</p>}
      </div>

      <ul className="features">
        <li><b>Drag &amp; drop</b> or paste</li>
        <li><b>PNG, JPG, WEBP</b>, AVIF, TIFF</li>
        <li><b>Copy</b> straight to any app</li>
      </ul>
    </section>
  );
}
