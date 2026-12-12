/**
 * Pure helpers for reading a screenshot in tiles. No Tesseract here, so tests feed made-up words and pixels.
 * Coordinates are pixels of the scaled image, y measured from the top.
 */

export type Box = { x0: number; y0: number; x1: number; y1: number };

export type Tile = { index: number; top: number; bottom: number };

/** Tile height and overlap in scaled pixels. A line of text is far shorter than the overlap, so every word is whole in some tile. */
export const TILE_HEIGHT = 1400;
export const TILE_OVERLAP = 160;

/** Splits an image of `height` into overlapping tiles. */
export function tilesFor(height: number, tileHeight = TILE_HEIGHT, overlap = TILE_OVERLAP): Tile[] {
  const tiles: Tile[] = [];
  let top = 0;
  for (let index = 0; ; index += 1) {
    const bottom = Math.min(height, top + tileHeight);
    tiles.push({ index, top, bottom });
    if (bottom >= height) break;
    top = bottom - overlap;
  }
  return tiles;
}

/**
 * The words a tile keeps, moved into image coordinates: those whose centre lies in the tile's own band. Bands
 * meet in the middle of each overlap, so a word read by two tiles is kept once, from the tile where it is whole.
 */
export function keepTileWords<T extends Box>(words: T[], tile: Tile, tiles: Tile[], overlap = TILE_OVERLAP): T[] {
  const first = tile.index === 0;
  const last = tile.index === tiles.length - 1;
  const bandTop = first ? tile.top : tile.top + overlap / 2;
  const bandBottom = last ? Infinity : tile.bottom - overlap / 2;
  return words
    .map((word) => ({ ...word, y0: word.y0 + tile.top, y1: word.y1 + tile.top }))
    .filter((word) => {
      const centre = (word.y0 + word.y1) / 2;
      return centre >= bandTop && centre < bandBottom;
    });
}

/**
 * Whether the text in an RGBA pixel block is drawn in green (money in, in the MariBank app) rather than dark
 * ink. The background is taken from the block's border; "ink" is anything clearly darker or lighter than it.
 * Null when there is too little ink to tell.
 */
export function isGreenText(pixels: Uint8ClampedArray, width: number, height: number): boolean | null {
  if (width < 2 || height < 2) return null;
  const luminance = (i: number) => 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  const border: number[] = [];
  for (let x = 0; x < width; x += 1) {
    border.push(luminance(x * 4), luminance(((height - 1) * width + x) * 4));
  }
  for (let y = 0; y < height; y += 1) {
    border.push(luminance(y * width * 4), luminance((y * width + width - 1) * 4));
  }
  border.sort((a, b) => a - b);
  const background = border[Math.floor(border.length / 2)];
  let ink = 0;
  let green = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (Math.abs(luminance(i) - background) < 60) continue;
    ink += 1;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    if (g > r + 30 && g > b + 10) green += 1;
  }
  if (ink < 6) return null;
  return green / ink > 0.35;
}
