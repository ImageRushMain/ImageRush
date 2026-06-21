import * as PIXI from "pixi.js";

export class AssetPreloader {
  private cache: Map<string, PIXI.Texture> = new Map();

  public async preloadImage(url: string): Promise<PIXI.Texture> {
    if (this.cache.has(url)) {
      return this.cache.get(url)!;
    }

    try {
      const texture = await PIXI.Assets.load(url);
      this.cache.set(url, texture);
      return texture;
    } catch (err) {
      console.error(`Asset load failed for: ${url}`, err);
      throw err;
    }
  }

  public async preloadFont(fontFamily: string, url: string): Promise<void> {
    try {
      const fontFace = new FontFace(fontFamily, `url(${url})`);
      const loadedFace = await fontFace.load();
      document.fonts.add(loadedFace);
    } catch (err) {
      console.error(`Font face import failed: ${fontFamily} from ${url}`, err);
      throw err;
    }
  }

  public destroy(): void {
    for (const [url, texture] of this.cache.entries()) {
      try {
        texture.destroy(true);
      } catch (err) {
        // Ignore errors
      }
      try {
        PIXI.Assets.unload(url);
      } catch (err) {
        // Ignore errors
      }
    }
    this.cache.clear();
  }
}
