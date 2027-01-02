import Phaser from 'phaser';
import { resolveAssetUrl } from '../../runtime/lightgame/1.1.0/tools/assets.mjs';
import runtime from '../../game-runtime.json';
import assets from '../../configs/assets.json';

type LoadProbe = { state: 'loading' | 'idle'; progress: number };

export function slotUrl(name: string): string {
  return String((assets as Record<string, string>)[name] ?? '').trim();
}

export function sheetUrl(name: string): string {
  return slotUrl(name).replace(/\.json(?=[?#]|$)/i, '.png');
}

function probe(): LoadProbe {
  const g = globalThis as typeof globalThis & { __loadState?: LoadProbe };
  if (!g.__loadState) g.__loadState = { state: 'loading', progress: 0 };
  return g.__loadState;
}

function setProgress(ratio: number): void {
  const clamped = Math.min(1, Math.max(0, ratio));
  const shown = clamped < 1 ? Math.min(clamped, 0.99) : 1;
  probe().progress = shown;
  const percent = document.getElementById('loading-percent');
  const fill = document.getElementById('loading-bar-fill');
  if (percent) percent.textContent = `${Math.floor(shown * 100)}%`;
  if (fill) fill.style.width = `${shown * 100}%`;
}

function showLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = '';
    root.removeAttribute('aria-hidden');
  }
  probe().state = 'loading';
  setProgress(0);
}

function hideLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = 'none';
    root.setAttribute('aria-hidden', 'true');
  }
  probe().state = 'idle';
  setProgress(1);
}

export class LoadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LoadScene' });
  }

  create(): void {
    showLoading();
    const onRender = () => {
      const mark = this.game.registry.get('markPreviewReady') as (() => void) | undefined;
      mark?.();
      this.enqueueAndStart();
    };
    this.events.once(Phaser.Scenes.Events.RENDER, onRender);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.RENDER, onRender);
    });
  }

  // 只登记当前入口必需项。非阻塞资源交给使用它的 Scene 加载，见 Lifecycle.md。
  private requiredFiles(): { ready: () => boolean; enqueue: () => void }[] {
    // 按 AssetWiring.md 解析非空地址。必需槽为空时保留缺项，不向 Loader 传空 URL。
    // { ready: () => this.textures.exists(key), enqueue: () => { if (url) this.load.image(key, resolveAssetUrl(url, cdn)); } }
    return ['stage','portraits','icons','mark','gd','ln','finish-gd','finish-ln'].map(key => ({
      ready: () => this.textures.exists(key),
      enqueue: () => {
        const path = slotUrl(key);
        if (path) this.load.image(key, resolveAssetUrl(path, { cdnBaseUrl: runtime.cdnBase }));
      }
    }));
  }

  private enqueueAndStart(): void {
    const missing = this.requiredFiles().filter(file => !file.ready());
    if (!missing.length) {
      this.enterPlay();
      return;
    }

    const label = document.querySelector<HTMLElement>('#loading .loading-label');
    const original = label?.textContent ?? '';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '重试';
    retry.className = 'loading-retry';
    const offerRetry = (reason: string) => {
      if (label) label.textContent = reason;
      if (!retry.isConnected) document.querySelector('#loading .loading-panel')?.append(retry);
    };

    // 无进展只提示，不打断慢网下载，也不自动刷新页面。
    const hintAfterMs = 15000;
    let lastProgress = performance.now();
    const checkProgress = () => {
      const remaining = hintAfterMs - (performance.now() - lastProgress);
      if (remaining > 0) timer = window.setTimeout(checkProgress, remaining);
      else offerRetry('加载暂无进展，可继续等待或重试');
    };
    let timer = window.setTimeout(checkProgress, hintAfterMs);
    const advanced = () => {
      lastProgress = performance.now();
      if (retry.isConnected) {
        retry.remove();
        if (label) label.textContent = original;
        timer = window.setTimeout(checkProgress, hintAfterMs);
      }
    };
    const progress = (ratio: number) => {
      advanced();
      setProgress(Math.min(ratio, 0.99));
    };
    const complete = () => {
      window.clearTimeout(timer);
      if (missing.some(file => !file.ready())) {
        offerRetry('资源加载失败，请检查网络后重试');
        return;
      }
      cleanup();
      this.enterPlay();
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      this.load.off('progress', progress);
      this.load.off('fileprogress', advanced);
      this.load.off('complete', complete);
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup);
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup);
      retry.onclick = null;
      retry.remove();
      if (label) label.textContent = original;
    };
    retry.onclick = () => {
      // 替换本轮 Scene 和加载器，保留游戏缓存，隔离迟到的解码回调。
      const manager = this.game.scene;
      const pending = this.load.inflight.getArray();
      cleanup();
      manager.remove('LoadScene');
      for (const file of pending) file.xhrLoader?.abort();
      manager.add('LoadScene', LoadScene, true);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    this.load.on('progress', progress);
    this.load.on('fileprogress', advanced);
    this.load.once('complete', complete);
    for (const file of missing) file.enqueue();
    this.load.start();
  }

  private enterPlay(): void {
    if (!this.scene.get('PlayScene')) {
      throw new Error("Scene 'PlayScene' 未注册");
    }
    hideLoading();
    this.scene.start('PlayScene');
  }
}
