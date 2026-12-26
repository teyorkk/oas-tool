import { beforeEach, describe, expect, it } from 'vitest';
import {
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  applyZoomLevel,
  clampZoom,
  formatZoomPercent,
  loadZoomLevel,
  saveZoomLevel,
  stepZoom,
} from './zoom';

describe('zoom helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.zoom = '';
  });

  it('clamps zoom levels cleanly within 80% to 150%', () => {
    expect(clampZoom(0.5)).toBe(ZOOM_MIN);
    expect(clampZoom(2.0)).toBe(ZOOM_MAX);
    expect(clampZoom(Number.NaN)).toBe(ZOOM_DEFAULT);
  });

  it('steps zoom without floating-point drift', () => {
    const twice = stepZoom(stepZoom(1.0, ZOOM_STEP), ZOOM_STEP);
    expect(twice).toBe(1.2);
    expect(formatZoomPercent(twice)).toBe('120%');
  });

  it('persists and applies zoom to documentElement', () => {
    saveZoomLevel(1.3);
    expect(loadZoomLevel()).toBe(1.3);

    applyZoomLevel(1.3);
    expect(document.documentElement.style.zoom).toBe('1.3');

    applyZoomLevel(1.0);
    expect(document.documentElement.style.zoom).toBe('');
  });
});
