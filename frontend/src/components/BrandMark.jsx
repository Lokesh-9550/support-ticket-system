/** The Helpdesk logo mark: a speech bubble with a triage/conversation motif. */
export default function BrandMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="brandmark-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#brandmark-grad)" />
      <path
        d="M18 19h28a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H31l-9 8v-8h-4a5 5 0 0 1-5-5V24a5 5 0 0 1 5-5z"
        fill="#fff"
        opacity="0.96"
      />
      <circle cx="26" cy="31" r="2.6" fill="#4338ca" />
      <circle cx="34" cy="31" r="2.6" fill="#4338ca" />
      <circle cx="42" cy="31" r="2.6" fill="#4338ca" />
    </svg>
  );
}
