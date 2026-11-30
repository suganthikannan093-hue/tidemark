import '../src/client/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from '../src/client/App';
import { SplashView } from '../src/client/components/SplashView';
import { createLocalClient } from '../src/client/net/localClient';
import { createMemoryStore, dailyPuzzle } from '../src/shared/service';
import { isDateString, utcToday } from '../src/shared/engine';
import { seedCommunity, seedShed } from './demoSeed';

const params = new URLSearchParams(window.location.search);
const dateParam = params.get('date');
const date = dateParam && isDateString(dateParam) ? dateParam : utcToday();
const view = params.get('view');
const community = params.get('community') === '1';
const heritage = params.get('heritage') === '1';
const fresh = params.get('fresh') === '1';
const withShed = params.get('shed') === '1' || community;

async function main() {
  const store = createMemoryStore();
  // Seed the shed first so a weekend preview date can freeze the community
  // tide from those marks, rather than the generated beach.
  if (withShed) {
    await seedShed(store, date);
  }
  if (community || heritage) {
    await seedCommunity(store, date, heritage);
  }
  if (fresh) {
    localStorage.clear();
  }
  const client = createLocalClient({
    date,
    username: 'you',
    ...(community || heritage || fresh || withShed ? { store } : {}),
  });
  const init = await client.init();
  // The client never sees the solution; the preview can, for screenshots.
  // Read it from the frozen store so weekend community tides match play.
  const presolve =
    params.get('solve') === '1'
      ? (await dailyPuzzle(store, date)).puzzle.solution
      : undefined;

  const root = document.getElementById('root');
  if (!root) return;
  if (view === 'splash') {
    createRoot(root).render(
      <StrictMode>
        <SplashView
          fallbackPuzzle={init.puzzle}
          load={() => client.init()}
          onPlay={() => {
            const next = new URL(window.location.href);
            next.searchParams.delete('view');
            window.location.assign(next.toString());
          }}
        />
      </StrictMode>
    );
    return;
  }
  createRoot(root).render(
    <StrictMode>
      <GameApp
        client={client}
        {...(presolve ? { presolve } : {})}
        {...(params.get('sheet') === 'coast'
          ? { openSheet: 'coast' as const }
          : params.get('sheet') === 'shed'
            ? { openSheet: 'shed' as const }
            : {})}
        {...(params.get('hints') === '1' ? { forceHints: true } : {})}
      />
    </StrictMode>
  );
}

void main();
