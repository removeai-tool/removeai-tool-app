const OPTIONS = [
  { id: 'fast', label: 'Fast', hint: 'Ready in seconds' },
  { id: 'best', label: 'Best quality', hint: 'Sharpest edges, hair & fine detail. Takes longer.' },
];

/** Fast (ISNet) vs Best quality (BiRefNet) switch. */
export default function QualityToggle({ value, onChange, disabled, compact }) {
  const current = OPTIONS.find((o) => o.id === value) || OPTIONS[1];
  return (
    <div className={`quality ${compact ? 'quality-compact' : ''}`}>
      <div className="segmented" role="radiogroup" aria-label="Quality">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={value === o.id}
            className={value === o.id ? 'active' : ''}
            onClick={() => onChange(o.id)}
            disabled={disabled}
          >
            {o.id === 'fast' ? '⚡ ' : '✦ '}
            {o.label}
          </button>
        ))}
      </div>
      <p className="muted small">{current.hint}</p>
    </div>
  );
}
