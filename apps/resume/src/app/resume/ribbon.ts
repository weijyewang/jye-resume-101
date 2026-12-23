const THREADS = 46;
const STEPS = 52;

/** Size of the coordinate space the threads are drawn in. */
export const RIBBON_VIEW_BOX = '0 0 1440 640';

/**
 * SVG paths for a twisting ribbon of threads. It enters from the right and
 * narrows into a single horizontal line at the bottom left.
 */
export function ribbonPaths(time: number): string[] {
  return Array.from({ length: THREADS }, (_, i) => {
    const across = i / (THREADS - 1) - 0.5;
    let path = '';

    for (let step = 0; step <= STEPS; step++) {
      const s = step / STEPS;
      const q = 1 - s;

      // Centre line: a cubic Bezier curve and its direction.
      const x = q ** 3 * 1900 + 3 * q * q * s * 1080 + 3 * q * s * s * 560;
      const y =
        q ** 3 * 40 + 3 * q * q * s * 575 + 3 * q * s * s * 639 + s ** 3 * 639;
      const dx = 3 * q * q * -820 + 6 * q * s * -520 + 3 * s * s * -560;
      const dy = 3 * q * q * 535 + 6 * q * s * 64;
      const length = Math.hypot(dx, dy);

      // Distance of this thread from the centre line as the ribbon turns.
      const angle = 3.6 * s + 0.5 + 0.28 * Math.sin(time);
      const curl =
        Math.sin(angle + across * 2.6 + 0.5 * Math.sin(time * 0.7)) *
        (0.25 - across * across);
      const offset =
        440 * q ** 1.45 * (across * Math.cos(angle) + 0.68 * curl);

      path +=
        (step ? 'L' : 'M') +
        (x - (dy / length) * offset).toFixed(1) +
        ' ' +
        (y + (dx / length) * offset).toFixed(1);
    }

    return path;
  });
}
