export interface CssRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const REPORT_DELAY_MS = 16;
const MAX_PENDING_REVISIONS = 64;

type HostStatus = 'unknown' | 'none' | 'measured';
interface HostViewportMessage {
  type: 'craft:host-viewport';
  frame: string;
  version: string;
  viewport: { width: number; height: number };
  status: HostStatus;
  source: string;
  profile?: string;
  revision?: number;
  rects: CssRect[];
}

export function intersectCssRect(rect: CssRect, viewport: CssRect): CssRect | null {
  const x = Math.max(rect.x, viewport.x);
  const y = Math.max(rect.y, viewport.y);
  const right = Math.min(rect.x + rect.width, viewport.x + viewport.width);
  const bottom = Math.min(rect.y + rect.height, viewport.y + viewport.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/**
 * Host rectangles already include their hit targets. Clip them once for
 * layout and input. Accept the old third argument so previous callers still
 * compile, but never inflate hit targets. An intentional visual gap belongs
 * to the affected panel's placement, not the shared input exclusion zone.
 */
export function hostExclusionRects(
  viewport: { width: number; height: number },
  rects: readonly CssRect[],
  _legacyGap?: number,
): CssRect[] {
  const bounds = { x: 0, y: 0, ...viewport };
  return rects.flatMap(rect => {
    const hit = intersectCssRect(rect, bounds);
    return hit ? [hit] : [];
  });
}

/** Vertical displacement in container CSS pixels for one top-anchored HUD element.
 * Test its original bounds against unpadded host rectangles. A null result leaves
 * horizontal placement or local reflow to the caller; siblings keep their anchors.
 */
export function topHudOffsetY(
  preferred: CssRect,
  hostRects: readonly CssRect[],
  bottomLimit: number,
  gap = 0,
  occupied: readonly CssRect[] = [],
): number | null {
  if (!hostRects.some(rect => intersectCssRect(preferred, rect))) return 0;

  const blockers = [...hostRects, ...occupied]
    .filter(rect => rect.width > 0 && rect.height > 0 &&
      preferred.x < rect.x + rect.width && rect.x < preferred.x + preferred.width)
    .sort((first, second) => first.y - second.y);
  let y = preferred.y;
  for (const rect of blockers) {
    if (y < rect.y + rect.height && rect.y < y + preferred.height) {
      y = rect.y + rect.height + Math.max(0, gap);
    }
  }
  return y + preferred.height <= bottomLimit ? y - preferred.y : null;
}

interface TopHudPlacementOptions {
  bounds: CssRect;
  orientation: 'landscape' | 'portrait';
  gap?: number;
  occupied?: readonly CssRect[];
  rowLimits?: { left: number; right: number };
}

/**
 * Measure anchors that follow the authored layout, in game-container CSS pixels.
 * Apply host displacement on their inner panels so these rectangles stay at the
 * preferred positions when host data is resent or changes.
 */
export function measureTopHudAnchors(container: HTMLElement, anchors: readonly Element[]): CssRect[] {
  const containerRect = container.getBoundingClientRect();
  return anchors.map(anchor => {
    const { left, top, width, height } = anchor.getBoundingClientRect();
    return { x: left - containerRect.left, y: top - containerRect.top, width, height };
  });
}

/** Find a local displacement in container CSS pixels for one top HUD. */
export function topHudOffset(
  preferred: CssRect,
  hostRects: readonly CssRect[],
  { bounds, orientation, gap = 0, occupied = [], rowLimits }: TopHudPlacementOptions,
): { x: number; y: number } | null {
  if (!validHostRect(preferred) || !validHostRect(bounds)) return null;
  const measuredHosts = hostRects.filter(validHostRect);
  if (!measuredHosts.some(rect => intersectCssRect(preferred, rect))) return { x: 0, y: 0 };

  const clearance = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const hostBlockers = measuredHosts.map(rect => ({
    x: rect.x - clearance,
    y: rect.y - clearance,
    width: rect.width + 2 * clearance,
    height: rect.height + 2 * clearance,
  }));
  // Preserve existing HUD spacing. Only host controls add clearance.
  const blockers = [...hostBlockers, ...occupied.filter(validHostRect)];
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  const fits = (x: number, y: number) =>
    x >= bounds.x && x + preferred.width <= right &&
    y >= bounds.y && y + preferred.height <= bottom &&
    blockers.every(rect => !intersectCssRect({ ...preferred, x, y }, rect));

  if (orientation === 'landscape') {
    const columns = blockers.flatMap(rect => [rect.x + rect.width, rect.x - preferred.width]);
    if (rowLimits) columns.push(rowLimits.left, rowLimits.right - preferred.width);
    columns.sort((a, b) => Math.abs(a - preferred.x) - Math.abs(b - preferred.x));
    const x = columns.find(candidate =>
      (!rowLimits || (candidate >= rowLimits.left && candidate + preferred.width <= rowLimits.right)) &&
      fits(candidate, preferred.y));
    if (x !== undefined) return { x: x - preferred.x, y: 0 };
  }

  const rows = blockers.map(rect => rect.y + rect.height).sort((a, b) => a - b);
  const y = rows.find(candidate => candidate >= preferred.y && fits(preferred.x, candidate));
  return y === undefined ? null : { x: 0, y: y - preferred.y };
}

/**
 * Layout independent DOM HUD panels. The CSS translate for each panel consumes
 * --host-shift-x/y and must update immediately. The properties belong only to
 * this function; authored anchors and editor offsets stay in the base layout.
 */
export function layoutTopHudPanels(
  container: HTMLElement,
  panels: readonly HTMLElement[],
  hostRects: readonly CssRect[],
  { uiScale, ...options }: TopHudPlacementOptions & { uiScale: number },
): HTMLElement[] {
  // Clear all previous host shifts before any layout reads. Both phases run in
  // the same turn, so no unshifted frame is painted while the host covers it.
  for (const panel of panels) {
    panel.style.setProperty('--host-shift-x', '0px');
    panel.style.setProperty('--host-shift-y', '0px');
  }
  if (hostRects.length === 0) return [];

  const preferred = measureTopHudAnchors(container, panels);
  const affected = preferred.map(rect => hostRects.some(host => intersectCssRect(rect, host)));
  const placed = new Map<number, CssRect>();
  const pending: number[] = [];
  preferred.forEach((rect, i) => {
    if (affected[i]) pending.push(i);
    else placed.set(i, rect);
  });
  // Place the outer button of each side first. Otherwise a right-aligned
  // cluster can reverse itself when several panels slide into the same gap.
  const { bounds, orientation } = options;
  if (orientation === 'landscape') {
    const edge = (r: CssRect) => Math.min(r.x - bounds.x, bounds.x + bounds.width - r.x - r.width);
    pending.sort((a, b) => edge(preferred[a]) - edge(preferred[b]));
  }
  const unplaced: HTMLElement[] = [];
  for (const i of pending) {
    const panel = panels[i];
    const rect = preferred[i];
    const occupied = [...(options.occupied ?? []), ...placed.values()];
    // Stay on the original side of each neighbour in this row. If the
    // released button occupies the last gap, only the blocked items wrap.
    let left = bounds.x, right = bounds.x + bounds.width;
    if (orientation === 'landscape') {
      const gap = Number.isFinite(options.gap) ? Math.max(0, options.gap ?? 0) : 0;
      for (const [j, box] of placed) {
        if (box.y >= rect.y + rect.height || box.y + box.height <= rect.y) continue;
        const anchor = preferred[j];
        if (anchor.x + anchor.width <= rect.x) left = Math.max(left, box.x + box.width + gap);
        if (rect.x + rect.width <= anchor.x) right = Math.min(right, box.x - gap);
      }
    }
    const rowLimits = left > bounds.x || right < bounds.x + bounds.width ? { left, right } : undefined;
    const offset = topHudOffset(rect, hostRects, { ...options, occupied, rowLimits });
    if (offset === null) {
      unplaced.push(panel);
      continue;
    }
    panel.style.setProperty('--host-shift-x', `${offset.x / uiScale}px`);
    panel.style.setProperty('--host-shift-y', `${offset.y / uiScale}px`);
    placed.set(i, { ...rect, x: rect.x + offset.x, y: rect.y + offset.y });
  }
  return unplaced;
}

function validHostRect(rect: CssRect | null): rect is CssRect {
  return !!rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) &&
    rect.width > 0 && rect.height > 0;
}

// Revisions are delivery IDs, not geometry. Only coalesce equivalent inputs
// from the same frame. In particular, switching profiles must take effect now.
function sameHostLayout(a: HostViewportMessage, b: HostViewportMessage): boolean {
  return a.frame === b.frame && a.status === b.status && a.source === b.source && a.profile === b.profile &&
    a.viewport.width === b.viewport.width && a.viewport.height === b.viewport.height &&
    a.rects.length === b.rects.length && a.rects.every((r, i) => {
      const other = b.rects[i];
      return !!other && r.x === other.x && r.y === other.y && r.width === other.width && r.height === other.height;
    });
}

/** The bridge reads facts from the embedding page, the display and input owners decide how to lay out. */
export function connectHostViewport(container: HTMLElement): () => void {
  const referrer = document.referrer;
  if (window.parent === window || !referrer) return () => {};
  let parentOrigin: string;
  try {
    const parentUrl = new URL(referrer);
    if (parentUrl.protocol !== 'http:' && parentUrl.protocol !== 'https:') return () => {};
    parentOrigin = parentUrl.origin;
  } catch {
    return () => {};
  }
  const version = new URLSearchParams(window.location.search).get('config') ?? '';
  let host: HostViewportMessage | undefined;
  let previous = '';
  const pending = new Set<HostViewportMessage['revision']>();
  let pointerType = '';
  let scheduled: ReturnType<typeof setTimeout> | undefined;
  const abort = new AbortController();
  const { signal } = abort;
  const report = () => {
    if (!host) return;
    if (scheduled !== undefined) {
      clearTimeout(scheduled);
      scheduled = undefined;
    }
    const viewport = { width: innerWidth, height: innerHeight };
    const bounds = container.getBoundingClientRect();
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height || !bounds.width || !bounds.height) {
      // No valid measurement yet. Keep only the current request until visible.
      pending.clear();
      pending.add(host.revision);
      return;
    }
    const matchesViewport = viewport.width === host.viewport.width && viewport.height === host.viewport.height;
    const status = matchesViewport ? host.status : 'unknown';
    const rects = status === 'measured' ? host.rects.flatMap(rect => {
      const hit = intersectCssRect(rect, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
      return hit ? [{
        x: (hit.x - bounds.x) * width / bounds.width,
        y: (hit.y - bounds.y) * height / bounds.height,
        width: hit.width * width / bounds.width,
        height: hit.height * height / bounds.height,
      }] : [];
    }) : [];
    const info = {
      viewport, container: { width, height }, orientation: width >= height ? 'landscape' : 'portrait',
      platform: container.dataset.platform, pointerType, dpr: devicePixelRatio,
      hostStatus: status === 'measured' && !rects.length ? 'none' : status,
      source: host.source, profile: host.profile,
    };
    const signature = JSON.stringify([info, rects]);
    if (signature !== previous) {
      previous = signature;
      pending.add(host.revision);
      container.dispatchEvent(new CustomEvent('craft:host-occlusion-changed', {
        detail: { status: info.hostStatus, source: host.source, profile: host.profile, rects },
      }));
    }
    for (const revision of pending) {
      parent.postMessage({ type: 'craft:viewport-report', frame: host.frame, version: host.version, revision, info }, parentOrigin);
    }
    pending.clear();
  };
  const scheduleReport = () => {
    if (!host || scheduled !== undefined) return;
    scheduled = setTimeout(report, REPORT_DELAY_MS);
  };
  addEventListener('message', (event: MessageEvent<HostViewportMessage>) => {
    if (event.source !== parent || event.origin !== parentOrigin) return;
    const data = event.data;
    if (data?.type !== 'craft:host-viewport' || typeof data.frame !== 'string' ||
      data.version !== version ||
      !['unknown', 'none', 'measured'].includes(data.status) || !Array.isArray(data.rects) ||
      data.rects.length > 16 || !data.rects.every(validHostRect) || typeof data.source !== 'string' ||
      (data.profile !== undefined && (typeof data.profile !== 'string' || !/^[a-z][a-z0-9-]{1,31}$/.test(data.profile))) ||
      (data.revision !== undefined && (!Number.isSafeInteger(data.revision) || data.revision < 0)) ||
      !Number.isFinite(data.viewport?.width) || !Number.isFinite(data.viewport?.height)) return;
    if (host && sameHostLayout(host, data)) {
      if (host.revision !== data.revision) pending.add(data.revision);
      host = data;
      if (pending.size >= MAX_PENDING_REVISIONS) report();
      else scheduleReport();
      return;
    }
    // Flush earlier replies against their own layout before changing hosts.
    if (pending.size) report();
    pending.clear();
    host = data;
    pending.add(data.revision);
    report();
  }, { signal });
  container.addEventListener('pointerdown', event => {
    if (event.isTrusted && pointerType !== event.pointerType) {
      pointerType = event.pointerType;
      scheduleReport();
    }
  }, { capture: true, signal });
  const resize = new ResizeObserver(scheduleReport);
  resize.observe(container);
  const attributes = new MutationObserver(scheduleReport);
  attributes.observe(container, { attributes: true, attributeFilter: ['data-platform'] });
  addEventListener('resize', scheduleReport, { signal });
  return () => {
    abort.abort();
    if (scheduled !== undefined) clearTimeout(scheduled);
    resize.disconnect();
    attributes.disconnect();
  };
}
