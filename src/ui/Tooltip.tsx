import { computePosition, flip, offset, shift, type VirtualElement } from '@floating-ui/dom';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Rect } from '../dom/track';

export interface TooltipProps {
  /**
   * Tooltip bu sahənin yanında yerləşir (işıqlı "deşik"; select-də dropdown da daxil).
   * null – ekranın ortasında.
   */
  anchor: Rect | null;
  warn?: boolean;
  children: ReactNode;
}

const HOLE_PADDING = 6;

function virtualElement(r: Rect): VirtualElement {
  const x = r.left - HOLE_PADDING;
  const y = r.top - HOLE_PADDING;
  const width = r.width + HOLE_PADDING * 2;
  const height = r.height + HOLE_PADDING * 2;
  return {
    getBoundingClientRect: () => ({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height }),
  };
}

export function Tooltip({ anchor, warn = false, children }: TooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const centered = anchor === null;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!anchor) {
      el.style.removeProperty('left');
      el.style.removeProperty('top');
      el.style.visibility = 'visible';
      return;
    }
    let cancelled = false;
    void computePosition(virtualElement(anchor), el, {
      strategy: 'fixed',
      placement: 'bottom',
      // crossAxis: element ekrandan çıxanda da tooltip (və düymələri) ekranın kənarında görünür qalır.
      middleware: [offset(10), flip({ padding: 8 }), shift({ padding: 8, crossAxis: true })],
    }).then(({ x, y, placement }) => {
      if (cancelled) return;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.visibility = 'visible';
      el.dataset['placement'] = placement;
    });
    return () => {
      cancelled = true;
    };
  }, [anchor]);

  return (
    <div
      ref={ref}
      className="tg-tooltip"
      role="dialog"
      aria-live="polite"
      data-tg-tooltip=""
      data-centered={centered ? '' : undefined}
      data-warn={warn ? '' : undefined}
      style={{ visibility: centered ? 'visible' : 'hidden' }}
    >
      {children}
    </div>
  );
}
