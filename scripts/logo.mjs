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
  crossbar: { x0: 0.1, y0: 0.335, x1: 0.9, y1: 0.41 },
  stem: { x0: 0.44, y0: 0.335, x1: 0.56, y1: 0.735 },
  ring: { cx: 0.5, cy: 0.535, r: 0.265, stroke: 0.085 },
};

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
  if (d >= ring.r - ring.stroke / 2 && d <= ring.r + ring.stroke / 2) {
    return COLORS.ink;
  }

  return COLORS.tile;
}

/** SVG source for the mark, on a 48×48 grid (2 decimals is plenty). */
export function markSvg(size = 48, label = null) {
  const k = size / 48;
  const n = (value) => Number((value * k).toFixed(2));
  const { crossbar, stem, ring, tileRadius } = MARK;
  const radius = 48 * tileRadius;

  const a11y = label
    ? ` role="img" aria-label="${label}"`
    : ' aria-hidden="true"';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"${a11y}>`,
    `  <rect width="${size}" height="${size}" rx="${n(radius)}" fill="${COLORS.tile}"/>`,
    `  <rect x="${n(crossbar.x0 * size)}" y="${n(crossbar.y0 * size)}" width="${n((crossbar.x1 - crossbar.x0) * size)}" height="${n((crossbar.y1 - crossbar.y0) * size)}" fill="${COLORS.accent}"/>`,
    `  <rect x="${n(stem.x0 * size)}" y="${n(stem.y0 * size)}" width="${n((stem.x1 - stem.x0) * size)}" height="${n((stem.y1 - stem.y0) * size)}" fill="${COLORS.ink}"/>`,
    `  <circle cx="${n(ring.cx * size)}" cy="${n(ring.cy * size)}" r="${n(ring.r * size)}" fill="none" stroke="${COLORS.ink}" stroke-width="${n(ring.stroke * size)}"/>`,
    '</svg>',
  ].join('\n');
}
