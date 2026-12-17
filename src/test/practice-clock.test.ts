import { expect, test } from 'vitest';
// @ts-expect-error The migrated site uses browser-native modules.
import { createPracticeClock } from '../../public/assets/practice-clock.mjs';

test('practice timing starts with actual movement, not the waiting screen', () => {
  let now = 1000;
  const clock = createPracticeClock(() => now);
  clock.command({ type: 'practice' });
  clock.event({ type: 'run-hud', playing: true, ranked: false, meters: 0 });
  expect(clock.read().milliseconds).toBe(0);
  clock.event({ type: 'run-hud', playing: true, ranked: false, meters: 1 });
  now = 3500;
  expect(clock.read()).toMatchObject({ running: true, milliseconds: 2500 });
});

test.each(['coin', 'death'])('%s resets and stops the clock until a new practice run', (reason) => {
  let now = 1000;
  const clock = createPracticeClock(() => now);
  clock.command({ type: 'practice' });
  clock.event({ type: 'run-hud', playing: true, ranked: false, meters: 1 });
  now = 3000;
  clock.event({ type: 'run-hud', ranked: false, playing: false, finished: true, reason });
  clock.event({ type: 'run-hud', ranked: false, playing: true, meters: 30 });
  expect(clock.read()).toMatchObject({ running: false, milliseconds: 0 });
  clock.command({ type: 'practice' });
  clock.event({ type: 'run-hud', ranked: false, playing: true, meters: 1 });
  now = 4500;
  expect(clock.read()).toMatchObject({ running: true, milliseconds: 1500 });
});

test('ranked matches never activate the practice clock', () => {
  const clock = createPracticeClock(() => 1000);
  clock.command({ type: 'practice' });
  clock.command({ type: 'go' });
  clock.event({ type: 'run-hud', ranked: true, playing: true, meters: 12 });
  expect(clock.read()).toEqual({ active: false, running: false, milliseconds: 0 });
});