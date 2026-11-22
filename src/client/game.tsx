import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from './App';
import { createLocalClient } from './net/localClient';
import { redditClient } from './net/tideClient';

const fallback = () => createLocalClient();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GameApp client={redditClient} fallback={fallback} />
    </StrictMode>
  );
}
