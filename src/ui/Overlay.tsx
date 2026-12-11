import type { Rect } from '../dom/track';

export interface OverlayProps {
  /** "Deşik"in yeri. null – bütün ekran qaranlıq. */
  hole: Rect | null;
  padding?: number;
  radius?: number;
}

/**
 * Tam ekran SVG. Mask-da ağ = görünür (qaranlıq), qara = deşik.
 * `pointer-events: none` – klikləri guard idarə edir.
 */
export function Overlay({ hole, padding = 6, radius = 8 }: OverlayProps) {
  const h = hole
    ? {
        x: hole.left - padding,
        y: hole.top - padding,
        width: Math.max(0, hole.width + padding * 2),
        height: Math.max(0, hole.height + padding * 2),
      }
    : null;

  return (
    <svg className="tg-overlay" aria-hidden="true" data-tg-overlay="">
      <defs>
        <mask id="tg-mask">
          <rect x="0" y="0" width="100%" height="100%" fill="white" />
          {h && <rect {...h} rx={radius} ry={radius} fill="black" />}
        </mask>
      </defs>
      <rect className="tg-dim" x="0" y="0" width="100%" height="100%" mask="url(#tg-mask)" />
      {h && <rect className="tg-ring" data-tg-ring="" {...h} rx={radius} ry={radius} />}
    </svg>
  );
}
