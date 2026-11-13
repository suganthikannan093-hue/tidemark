export function SeaWaves({ caption }: { caption: string }) {
  return (
    <div className="sea" aria-hidden="true">
      <span className="foam-line" />
      <svg viewBox="0 0 600 60" preserveAspectRatio="none">
        <path
          className="wave"
          fill="#e8f4f2"
          opacity="0.85"
          d="M0 24 Q 50 6 100 24 T 200 24 T 300 24 T 400 24 T 500 24 T 600 24 V 0 H 0 Z"
        />
        <path
          className="wave two"
          fill="#b9e0e4"
          opacity="0.7"
          d="M0 32 Q 60 12 120 32 T 240 32 T 360 32 T 480 32 T 600 32 V 0 H 0 Z"
        />
      </svg>
      <div className="sea-caption">{caption}</div>
    </div>
  );
}
