export async function loadCustomFont(family: string, url: string, weight = 'normal', style = 'normal') {
  try {
    const font = new FontFace(family, `url(${url})`, { weight, style });
    const loadedFont = await font.load();
    document.fonts.add(loadedFont);
    return true;
  } catch (error) {
    console.error(`Failed to load font: ${family}`, error);
    return false;
  }
}

// Pre-loading highly used fonts during idle time
if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
  (window as any).requestIdleCallback(() => {
    loadCustomFont('Inter-Bold', '/fonts/Inter-Bold.woff2', '700');
  });
}
