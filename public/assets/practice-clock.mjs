// Pure practice timing; ranked events must never activate this clock.
export function createPracticeClock(now = () => performance.now()) {
  let active = false, running = false, started = 0, stopped = false;
  return {
    command(command) {
      if (command.type === 'practice') { active = true; running = false; stopped = false; }
      if (['go', 'leave', 'replay-load', 'skins'].includes(command.type)) {
        active = false; running = false; stopped = false;
      }
    },
    event(event) {
      if (event.type === 'run-hud' && event.ranked === true) { active = false; running = false; return; }
      if (event.type === 'run-hud' && event.ranked === false) active = true;
      if (!active) return;
      if (event.type === 'finish' || (event.type === 'run-hud' && event.finished)) {
        running = false; stopped = true; return;
      }
      if (event.type === 'run-hud' && event.reset) {
        running = false; stopped = false; return;
      }
      if (event.type === 'run-hud' && event.playing && event.meters > 0 && !running && !stopped) {
        started = now(); running = true;
      }
      if (event.type === 'lobby' || (event.type === 'run-state' && !event.playing)) running = false;
    },
    read() { return { active, running, milliseconds: running ? Math.max(0, now() - started) : 0 }; },
  };
}

export function formatPracticeTime(milliseconds) {
  const hundredths = Math.floor(Math.max(0, milliseconds) / 10);
  return String(Math.floor(hundredths / 6000)).padStart(2, '0') + ':' +
    String(Math.floor(hundredths / 100) % 60).padStart(2, '0') + '.' +
    String(hundredths % 100).padStart(2, '0');
}