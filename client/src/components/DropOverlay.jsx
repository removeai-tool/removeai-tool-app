export default function DropOverlay() {
  return (
    <div className="drop-overlay" aria-hidden="true">
      <div className="drop-box">
        <img src="/logo.svg" alt="" width="72" height="72" />
        <p>Drop image anywhere</p>
      </div>
    </div>
  );
}
