import './styles/main.css';
import { AudioEngine } from './audio/context';
import { EventBus } from './core/eventBus';
import { startMainLoop } from './core/loop';
import { createStore } from './core/store';
import { HighwayView } from './gameplay/highway';
import { GameSession } from './gameplay/session';
import { BindingsManager, formatKeyLabel, formatPadLabel } from './input/binds';
import { GamepadManager } from './input/gamepad';
import { InputRouter } from './input/keyboard';
import { SceneHost } from './render/renderer';
import { HudView } from './ui/hud';
import { PadScreenView } from './ui/padScreen';
import { ScreenManager } from './ui/screens';

function boot(): void {
  const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #webgl-canvas element');

  const store = createStore();
  const bus = new EventBus();
  const audio = new AudioEngine();
  const sceneHost = new SceneHost(canvas, store, bus);
  const highway = new HighwayView(sceneHost.playScene, bus);
  const session = new GameSession(store, bus, audio);

  const binds = new BindingsManager(bus);
  const input = new InputRouter(store, bus, binds);
  const gamepad = new GamepadManager(store, bus, binds, input);
  input.setOnClearHook(() => gamepad.clear());
  session.setInputClearHook(() => input.clear());

  const hud = new HudView(
    store,
    bus,
    formatKeyLabel,
    (lane) => input.down(lane),
    (lane) => input.up(lane),
  );
  new ScreenManager(store, bus);
  new PadScreenView(store, bus, () => gamepad.readTelemetry(), formatKeyLabel, formatPadLabel);

  binds.load();
  input.init();
  gamepad.init();
  binds.apply();

  startMainLoop(store, {
    onFrame: (dt, clock) => {
      session.update(dt, clock);
      hud.flush();
      sceneHost.update(clock, dt, store);
      const highwayTime = store.phase === 'play' || store.phase === 'paused' ? store.songTime : -999;
      highway.draw(highwayTime, clock, dt, store);
    },
    onRender: () => {
      sceneHost.render();
    },
    onVisibilityHidden: () => {
      input.clear();
      if (store.phase === 'play') bus.emit('action:togglePause');
    },
    perf: sceneHost.perfHooks,
  });
}

boot();
