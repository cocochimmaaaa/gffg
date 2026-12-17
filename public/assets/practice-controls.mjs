import { createPracticeClock, formatPracticeTime } from './practice-clock.mjs';

export function mountPracticeControls({ send, canvas }) {
  const clock = createPracticeClock();
  let mode = 'Free run', replaying = false, ranked = false;
  const panel = document.createElement('div');
  panel.className = 'practice-controls';
  const timer = document.createElement('output');
  timer.className = 'practice-clock'; timer.setAttribute('aria-label', 'Chrono practice');
  timer.textContent = '00:00.00';
  const restart = document.createElement('button');
  restart.type = 'button'; restart.className = 'practice-restart';
  restart.setAttribute('aria-label', 'Rejouer le practice');
  restart.title = 'Rejouer le practice'; restart.textContent = '↻ Rejouer';
  restart.addEventListener('click', () => {
    const command = { type: 'practice', practiceMode: mode };
    clock.command(command); send(command);
    canvas.focus({ preventScroll: true });
  });
  panel.append(timer, restart); document.body.append(panel);
  const paint = () => {
    const state = clock.read(); panel.hidden = ranked || replaying;
    restart.textContent = state.running ? '↻ Rejouer' : '▶ Lancer la run';
    restart.setAttribute('aria-label', state.running ? 'Rejouer le practice' : 'Lancer la run practice');
    timer.textContent = formatPracticeTime(state.milliseconds);
    panel.dataset.running = String(state.running);
  };
  const interval = setInterval(paint, 40);
  addEventListener('pagehide', () => clearInterval(interval), { once: true });
  return {
    command(command) {
      if (command.type === 'practice' || command.type === 'practice-select') mode = command.practiceMode || mode;
      if (command.type === 'replay-load') replaying = true;
      if (['practice', 'go', 'leave'].includes(command.type)) replaying = false;
      if (command.type === 'go') ranked = true;
      if (command.type === 'practice' || command.type === 'leave') ranked = false;
      clock.command(command); paint();
    },
    event(event) { if (event.type === 'run-hud') ranked = event.ranked === true; clock.event(event); paint(); },
  };
}