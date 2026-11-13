import type { StarCount } from '../../shared/engine';

export type ResultCardProps = {
  title: string;
  stars: StarCount;
  body: string;
  official: boolean;
  alreadyOfficial: boolean;
  onCommit: () => void;
  onShare: () => void;
  onPractice: () => void;
  copied: boolean;
};

export function ResultCard({
  title,
  stars,
  body,
  official,
  alreadyOfficial,
  onCommit,
  onShare,
  onPractice,
  copied,
}: ResultCardProps) {
  return (
    <section className="result-card" aria-live="polite">
      <h2>{title}</h2>
      <div className="stars" aria-label={`${stars} out of 3 stars`}>
        {'✦'.repeat(stars)}
        {'✧'.repeat(3 - stars)}
      </div>
      <pre>{body}</pre>
      <div className="card-actions">
        {!alreadyOfficial && !official && (
          <button type="button" className="commit-btn" onClick={onCommit}>
            Commit today&apos;s tide
          </button>
        )}
        <button type="button" className="share-btn" onClick={onShare}>
          {copied ? 'Copied' : 'Share as a comment'}
        </button>
        <button type="button" className="again-btn" onClick={onPractice}>
          Practice again
        </button>
      </div>
    </section>
  );
}
