import './multiplayer/platform.js';
import { applyPlatformAttr } from './input/input-platform';
import Phaser from 'phaser';
import { connectPreview } from './platform';
import { LoadScene } from './scenes/LoadScene';
import { PlayScene } from './scenes/PlayScene';
import './style.css';
import './arena/competition.css';
import { connectHostViewport } from './display/host-viewport';
import { initUiStage } from './display/ui-stage';
import { computeLogicalSize } from './display/viewport';
import type { LogicalSize } from './display/viewport';

// The LAN probe registers before game modules load.
const perf = (globalThis as typeof globalThis & {
  __MPERF__?: { trackRenderer?: () => { frame(): void; ready(): void } };
}).__MPERF__?.trackRenderer?.();

const container = document.querySelector<HTMLDivElement>('#game')!;
applyPlatformAttr(container);
const disconnectHostViewport = connectHostViewport(container);
const initial: LogicalSize = computeLogicalSize(container.clientWidth, container.clientHeight);
const ui = initUiStage(container);
let frames = 0;
let activeFrames = 0;
let lastRects: {x:number; y:number; width:number; height:number}[] = [];
container.addEventListener('craft:host-occlusion-changed', e => {
  lastRects = (e as CustomEvent).detail.rects;
  game.registry.set('hostRects', lastRects);
});

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  transparent: true,
  banner: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: initial.logicW,
    height: initial.logicH,
  },
  render: {
    preserveDrawingBuffer: true,
  },

  scene: [LoadScene],
  callbacks: {
    preBoot: (game) => {
      game.scene.add('PlayScene', PlayScene, false);
    },
    postBoot: (booted) => {
      const canvas = booted.canvas;
      if (!canvas) throw new Error('Phaser 未创建画布');
      const preview = connectPreview(canvas, { uiRoot: '#ui-root' });
      let marked = false;
      booted.registry.set('markPreviewReady', () => {
        if (marked) return;
        marked = true;
        preview.markReady();
        perf?.ready();
      });
      booted.events.on(Phaser.Core.Events.POST_RENDER, () => {
        frames++;
        activeFrames = booted.scene.isActive('PlayScene') ? activeFrames + 1 : 0;
        perf?.frame();
        preview.afterRender();
      });
      Object.assign(globalThis, { __GAME_PROBE__: { snapshot() {
        const read = booted.registry.get('quizSnapshot');
        return {engine:'js', ready: activeFrames > 0 && typeof read === 'function' && marked,
          frameCount:frames, game:read?.() ?? {}};
      } } });
      if (import.meta.hot) {
        import.meta.hot.dispose(() => {
          disconnectHostViewport();
          preview.dispose();
          ui.dispose();
          booted.destroy(true);
        });
      }
    },
  },
});

function applyViewSize(): void {
  const vw = container.clientWidth;
  const vh = container.clientHeight;
  if (!(vw > 0) || !(vh > 0)) return;
  const next = computeLogicalSize(vw, vh);
  if (
    Math.abs(game.scale.width - next.logicW) > 0.5 ||
    Math.abs(game.scale.height - next.logicH) > 0.5
  ) {
    game.scale.setGameSize(next.logicW, next.logicH);
  }
  ui.apply(vw, vh);
}

const sizeObserver=new ResizeObserver(applyViewSize);
sizeObserver.observe(container);
if (import.meta.hot) import.meta.hot.dispose(() => sizeObserver.disconnect());
applyViewSize();
game.scale.on(Phaser.Scale.Events.RESIZE, () => ui.applyFromContainer());
