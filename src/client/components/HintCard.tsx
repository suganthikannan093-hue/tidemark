import { useState } from 'react';
import { HINT_STEPS } from '../hints';

export type HintCardProps = {
  onDismiss: () => void;
};

export function HintCard({ onDismiss }: HintCardProps) {
  const [step, setStep] = useState(0);
  const current = HINT_STEPS[step];
  if (!current) return null;
  const last = step === HINT_STEPS.length - 1;

  return (
    <aside className="hint-card" aria-label="How to play">
      <p className="hint-step">
        Tip {step + 1} of {HINT_STEPS.length}
      </p>
      <h2 className="hint-title">{current.title}</h2>
      <p className="hint-body">{current.body}</p>
      <div className="hint-actions">
        {step > 0 ? (
          <button
            type="button"
            className="hint-back"
            onClick={() => setStep(step - 1)}
          >
            Back
          </button>
        ) : null}
        {last ? (
          <button type="button" className="hint-next" onClick={onDismiss}>
            Got it
          </button>
        ) : (
          <button
            type="button"
            className="hint-next"
            onClick={() => setStep(step + 1)}
          >
            Next
          </button>
        )}
        <button type="button" className="hint-skip" onClick={onDismiss}>
          Skip
        </button>
      </div>
    </aside>
  );
}
