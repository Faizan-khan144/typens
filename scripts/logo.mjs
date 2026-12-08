/**
 * TypeLens — brand geometry.
 *
 * One source of truth for the mark, expressed in unit coordinates (0–1) so it
 * can be rasterised to any icon size and emitted as SVG. The mark is an
 * aperture ring with a type baseline rule passing behind it: a lens focused on
 * letterforms.
 *
 *   aperture ring  → inspect / focus
 *   crossbar       → the typographic baseline, in signal vermilion
 *   stem           → the letter "T"
 */

export const COLORS = {
  tile: '#111114',
  ink: '#f5f2ec',
  accent: '#ff6a3d',
};

/** Unit-space geometry (multiply by the icon size for pixels). */
export const MARK = {
  tileRadius: 0.225,
  crossbar: { x0: 0.12, y0: 0.33, x1: 0.88, y1: 0.415 },
  stem: { x0: 0.435, y0: 0.33, x1: 0.565, y1: 0.735 },
  // The ring is open at the lower right: an aperture, not a closed "0".
  ring: { cx: 0.5, cy: 0.535, r: 0.265, stroke: 0.075, gapCenter: 45, gapHalf: 25 },
};

/** Ring as an SVG path with the aperture gap left open. */
export function ringPath(size) {
  const { cx, cy, r, gapCenter, gapHalf } = MARK.ring;
  const point = (deg) => {
    const rad = (deg * Math.PI) / 180;
    return [cx * size + r * size * Math.cos(rad), cy * size + r * size * Math.sin(rad)];
  };
  const [x1, y1] = point(gapCenter + gapHalf);
  const [x2, y2] = point(gapCenter - gapHalf + 360);
  const f = (n) => Number(n.toFixed(2));
  return {
    d: `M${f(x1)} ${f(y1)}A${f(r * size)} ${f(r * size)} 0 1 1 ${f(x2)} ${f(y2)}`,
    strokeWidth: f(MARK.ring.stroke * size),
  };
}

function insideRoundedRect(x, y, radius, inset = 0) {
  const qx = Math.abs(x - 0.5) - (0.5 - radius - inset);
  const qy = Math.abs(y - 0.5) - (0.5 - radius - inset);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) <= radius;
}

/**
 * Colour of the mark at a unit-space point, in paint order.
 * Returns null outside the tile (transparent).
 */
export function markColorAt(x, y) {
  if (!insideRoundedRect(x, y, MARK.tileRadius)) return null;

  const { crossbar, stem, ring } = MARK;
  if (x >= crossbar.x0 && x <= crossbar.x1 && y >= crossbar.y0 && y <= crossbar.y1) {
    return COLORS.accent;
  }
  if (x >= stem.x0 && x <= stem.x1 && y >= stem.y0 && y <= stem.y1) {
    return COLORS.ink;
  }

  const dx = x - ring.cx;
  const dy = y - ring.cy;
  const d = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const diff = ((angle - ring.gapCenter + 540) % 360) - 180;
  const inGap = Math.abs(diff) < ring.gapHalf;
  if (!inGap && d >= ring.r - ring.stroke / 2 && d <= ring.r + ring.stroke / 2) {
    return COLORS.ink;
  }

  return COLORS.tile;
}

/** SVG source for the mark, on a fixed 48×48 grid, scaled by width/height. */
export function markSvg(size = 48, label = null) {
  const f = (value) => Number(value.toFixed(2));
  const { crossbar, stem, tileRadius } = MARK;
  const grid = 48;
  const arc = ringPath(grid);

  const a11y = label
    ? ` role="img" aria-label="${label}"`
    : ' aria-hidden="true"';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid} ${grid}" width="${size}" height="${size}"${a11y}>`,
    `  <rect width="${grid}" height="${grid}" rx="${f(grid * tileRadius)}" fill="${COLORS.tile}"/>`,
    `  <rect x="${f(crossbar.x0 * grid)}" y="${f(crossbar.y0 * grid)}" width="${f((crossbar.x1 - crossbar.x0) * grid)}" height="${f((crossbar.y1 - crossbar.y0) * grid)}" fill="${COLORS.accent}"/>`,
    `  <rect x="${f(stem.x0 * grid)}" y="${f(stem.y0 * grid)}" width="${f((stem.x1 - stem.x0) * grid)}" height="${f((stem.y1 - stem.y0) * grid)}" fill="${COLORS.ink}"/>`,
    `  <path d="${arc.d}" fill="none" stroke="${COLORS.ink}" stroke-width="${arc.strokeWidth}" stroke-linecap="round"/>`,
    '</svg>',
  ].join('\n');
}
