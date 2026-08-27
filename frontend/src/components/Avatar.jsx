import './Avatar.css';
import { initials as toInitials, displayName } from '../lib/format';

// Small, deliberately muted palette; picked deterministically from the name
// so a given person keeps the same avatar color across the app.
const PALETTE = [
  { bg: '#eef2ff', fg: '#4338ca' },
  { bg: '#f0f9ff', fg: '#0369a1' },
  { bg: '#f0fdf4', fg: '#15803d' },
  { bg: '#fff7ed', fg: '#c2410c' },
  { bg: '#fdf4ff', fg: '#a21caf' },
  { bg: '#f1f5f9', fg: '#475569' },
];

function pick(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

/** Round initials avatar for users, comment authors, and the navbar. */
export default function Avatar({ person, size = 36 }) {
  const name = displayName(person);
  const { bg, fg } = pick(name);
  const style = {
    width: size,
    height: size,
    background: bg,
    color: fg,
    fontSize: Math.max(11, Math.round(size * 0.38)),
  };
  return (
    <span className="avatar" style={style} title={name} aria-hidden="true">
      {toInitials(person)}
    </span>
  );
}
