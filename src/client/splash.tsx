import type { MouseEvent } from 'react';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { generatePuzzle, utcToday } from '../shared/engine';
import { SplashView } from './components/SplashView';

const puzzle = generatePuzzle(utcToday());

function onPlay(event: MouseEvent<HTMLButtonElement>) {
  void import('@devvit/web/client')
    .then((mod) => {
      mod.requestExpandedMode(event.nativeEvent, 'game');
    })
    .catch(() => {
      window.location.assign('game.html');
    });
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <SplashView puzzle={puzzle} onPlay={onPlay} />
    </StrictMode>
  );
}
