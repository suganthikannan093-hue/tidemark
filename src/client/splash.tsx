import type { MouseEvent } from 'react';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { generatePuzzle, utcToday } from '../shared/engine';
import { SplashView } from './components/SplashView';
import { redditClient } from './net/tideClient';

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
      <SplashView
        fallbackPuzzle={generatePuzzle(utcToday())}
        load={() => redditClient.init()}
        onPlay={onPlay}
      />
    </StrictMode>
  );
}
