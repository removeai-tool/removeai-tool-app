import { useState } from 'react';

/** Before/after slider: original on the left, cut-out on the right. */
export default function CompareSlider({ before, after, background }) {
  const [pos, setPos] = useState(50);
  const transparent = background === 'transparent';

  return (
    <div className="compare" style={{ '--pos': `${pos}%` }}>
      <div className={`compare-after ${transparent ? 'checker' : ''}`} style={transparent ? undefined : { background }}>
        <img src={after} alt="Image with background removed" draggable="false" />
      </div>
      <div className="compare-before">
        <img src={before} alt="Original image" draggable="false" />
      </div>
      <div className="compare-line" aria-hidden="true">
        <span className="compare-knob">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path d="M9 6l-5 6 5 6M15 6l5 6-5 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      <span className="compare-label left">Original</span>
      <span className="compare-label right">Removed</span>
      <input
        className="compare-range"
        type="range"
        min="0"
        max="100"
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Compare original and background-removed image"
      />
    </div>
  );
}
