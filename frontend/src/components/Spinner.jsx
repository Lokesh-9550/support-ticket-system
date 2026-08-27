import './Spinner.css';

/**
 * Small inline spinner. Size is in pixels; color inherits via currentColor
 * of the border tokens. Use inside buttons or next to text.
 */
export default function Spinner({ size = 18, className = '', label }) {
  const style = {
    width: size,
    height: size,
    borderWidth: Math.max(2, Math.round(size / 9)),
  };
  return (
    <span
      className={`spinner ${className}`}
      style={style}
      role="status"
      aria-label={label || 'Loading'}
    />
  );
}

/**
 * Centered loading block for page/route-level waits. Pass `fullscreen` for
 * the initial session bootstrap.
 */
export function PageLoader({ label = 'Loading…', fullscreen = false }) {
  return (
    <div className={`page-loader ${fullscreen ? 'page-loader--full' : ''}`}>
      <Spinner size={30} />
      <p className="page-loader__label">{label}</p>
    </div>
  );
}
