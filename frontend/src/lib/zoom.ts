export const ZOOM_MIN = 0.8;
export const ZOOM_MAX = 1.5;
export const ZOOM_STEP = 0.1;
export const ZOOM_DEFAULT = 1.0;
export const ZOOM_STORAGE_KEY = 'oas-guardian-zoom';

/** Clamps and rounds zoom level to 2 decimals to prevent floating-point drift (e.g., 1.2000000000000002). */
export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return ZOOM_DEFAULT;
  const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
  return Math.round(clamped * 100) / 100;
}

export function stepZoom(current: number, delta: number): number {
  return clampZoom(current + delta);
}

export function formatZoomPercent(zoom: number): string {
  return `${Math.round(clampZoom(zoom) * 100)}%`;
}

export function loadZoomLevel(): number {
  try {
    const raw = localStorage.getItem(ZOOM_STORAGE_KEY);
    if (!raw) return ZOOM_DEFAULT;
    return clampZoom(Number.parseFloat(raw));
  } catch {
    return ZOOM_DEFAULT;
  }
}

export function saveZoomLevel(zoom: number): number {
  const safe = clampZoom(zoom);
  try {
    localStorage.setItem(ZOOM_STORAGE_KEY, String(safe));
  } catch {
    // Ignore storage errors in restricted webviews.
  }
  return safe;
}

export function applyZoomLevel(zoom: number): number {
  const safe = clampZoom(zoom);
  if (typeof document !== 'undefined') {
    document.documentElement.style.zoom = safe === 1 ? '' : String(safe);
  }
  return safe;
}
