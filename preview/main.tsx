import '../src/client/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from '../src/client/App';
import { SplashView } from '../src/client/components/SplashView';
import { generatePuzzle, isDateString, utcToday } from '../src/shared/engine';

const params = new URLSearchParams(window.location.search);
const dateParam = params.get('date');
const date = dateParam && isDateString(dateParam) ? dateParam : utcToday();
const view = params.get('view');
const autoSolve = params.get('solve') === '1';

const root = document.getElementById('root');
if (root) {
  if (view === 'splash') {
    const puzzle = generatePuzzle(date);
    createRoot(root).render(
      <StrictMode>
        <SplashView
          puzzle={puzzle}
          onPlay={() => {
            const next = new URL(window.location.href);
            next.searchParams.delete('view');
            window.location.assign(next.toString());
          }}
        />
      </StrictMode>
    );
  } else {
    createRoot(root).render(
      <StrictMode>
        <GameApp date={date} username="preview" autoSolve={autoSolve} />
      </StrictMode>
    );
  }
}
