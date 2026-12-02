import { useCallback, useEffect, useRef, useState } from 'react';
import type { Point } from '../../logic/layout';

export interface Cam {
  x: number;
  y: number;
  s: number;
}

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 4;
const clampS = (s: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, s));

/**
 * Pan / zoom camera over a large board.
 * screen = world * s + (x, y). `smooth` turns on a CSS transition for programmatic flights.
 */
export function useCamera(world: { width: number; height: number }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1200, h: 800 });
  const sizeRef = useRef(size);
  const [cam, setCamState] = useState<Cam>({ x: 0, y: 0, s: 0.6 });
  const camRef = useRef(cam);
  const [smooth, setSmooth] = useState(false);
  const suppressClick = useRef(false);

  const setCam = useCallback((c: Cam) => {
    camRef.current = c;
    setCamState(c);
  }, []);

  // Track viewport size.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const next = { w: entry.contentRect.width, h: entry.contentRect.height };
      sizeRef.current = next;
      setSize(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** Fly to centre a world point (optionally at a given zoom, optionally offset on screen). */
  const focus = useCallback(
    (pt: Point, scale?: number, opts: { smooth?: boolean; offsetY?: number } = {}) => {
      const { w, h } = sizeRef.current;
      const s = clampS(scale ?? camRef.current.s);
      setSmooth(opts.smooth ?? true);
      setCam({ s, x: w / 2 - pt.x * s, y: h / 2 + (opts.offsetY ?? 0) - pt.y * s });
    },
    [setCam],
  );

  /** Fit a world rectangle into the viewport. */
  const fitRect = useCallback(
    (r: { x: number; y: number; w: number; h: number }, maxScale = 1.4, offsetY = 0) => {
      const { w, h } = sizeRef.current;
      const s = clampS(Math.min((w * 0.85) / r.w, (h * 0.7) / r.h, maxScale));
      focus({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, s, { offsetY });
    },
    [focus],
  );

  const fitAll = useCallback(() => fitRect({ x: 0, y: 0, w: world.width, h: world.height }, 2, 0), [fitRect, world.width, world.height]);

  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number, animate = false) => {
      const { w, h } = sizeRef.current;
      const c = camRef.current;
      const px = cx ?? w / 2;
      const py = cy ?? h / 2;
      const s = clampS(c.s * factor);
      const k = s / c.s;
      setSmooth(animate);
      setCam({ s, x: px - (px - c.x) * k, y: py - (py - c.y) * k });
    },
    [setCam],
  );

  // Wheel zoom (non-passive so the page does not scroll).
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - rect.left, e.clientY - rect.top);
      } else {
        const c = camRef.current;
        setSmooth(false);
        setCam({ ...c, x: c.x - e.deltaX });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, setCam]);

  // Drag to pan, two fingers to pinch.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; cam: Cam } | null = null;
    let pinch: { dist: number; cam: Cam; mid: { x: number; y: number } } | null = null;
    let moved = 0;

    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if ((e.target as HTMLElement).closest('[data-no-pan]')) return;
      pointers.set(e.pointerId, local(e));
      moved = 0;
      if (pointers.size === 1) {
        start = { ...local(e), cam: camRef.current };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), cam: camRef.current, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      }
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const p = local(e);
      pointers.set(e.pointerId, p);
      if (pinch && pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const s = clampS(pinch.cam.s * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.dist));
        const k = s / pinch.cam.s;
        setSmooth(false);
        setCam({ s, x: pinch.mid.x - (pinch.mid.x - pinch.cam.x) * k, y: pinch.mid.y - (pinch.mid.y - pinch.cam.y) * k });
        moved = 99;
        return;
      }
      if (!start) return;
      const dx = p.x - start.x;
      const dy = p.y - start.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved > 5) {
        if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
        el.classList.add('is-panning');
        setSmooth(false);
        setCam({ ...start.cam, x: start.cam.x + dx, y: start.cam.y + dy });
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) {
        if (moved > 5) suppressClick.current = true;
        start = null;
        el.classList.remove('is-panning');
      }
    };
    const click = (e: MouseEvent) => {
      if (suppressClick.current) {
        suppressClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, [setCam]);

  return { viewportRef, cam, smooth, size, focus, fitRect, fitAll, zoomAt, setCam: (c: Cam) => (setSmooth(false), setCam(c)) };
}
