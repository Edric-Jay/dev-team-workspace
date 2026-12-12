// Draws the Kinsenas icon (a white K on teal) into the web and Android icon files.
// Usage: npm run icons. Uses sharp, which Next.js installs.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const TEAL = "#0f766e";
// The K in a 512 box. It stays inside the 80% safe circle that maskable and adaptive icons keep.
const GLYPH = `
  <rect x="150" y="128" width="66" height="256" rx="10" fill="#fff"/>
  <polygon points="206,256 326,128 410,128 250,300" fill="#fff"/>
  <polygon points="248,226 410,384 322,384 206,268" fill="#fff"/>`;

const svg = ({ shape, glyphScale = 1, background = true }) => {
  const offset = (512 - 512 * glyphScale) / 2;
  const back =
    !background ? "" :
    shape === "circle" ? `<circle cx="256" cy="256" r="256" fill="${TEAL}"/>` :
    shape === "rounded" ? `<rect width="512" height="512" rx="112" fill="${TEAL}"/>` :
    `<rect width="512" height="512" fill="${TEAL}"/>`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${back}` +
      `<g transform="translate(${offset} ${offset}) scale(${glyphScale})">${GLYPH}</g></svg>`,
  );
};

async function png(source, size, file) {
  mkdirSync(join(file, ".."), { recursive: true });
  await sharp(source, { density: 300 }).resize(size, size).png().toFile(file);
}

await png(svg({ shape: "rounded", glyphScale: 0.9 }), 192, "public/icons/icon-192.png");
await png(svg({ shape: "rounded", glyphScale: 0.9 }), 512, "public/icons/icon-512.png");
await png(svg({ shape: "square", glyphScale: 0.8 }), 512, "public/icons/maskable-512.png");
await png(svg({ shape: "rounded", glyphScale: 0.9 }), 180, "public/icons/apple-touch-icon.png");
console.log("Wrote public/icons");

const res = "android/app/src/main/res";
if (existsSync(res)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [name, factor] of Object.entries(densities)) {
    const dir = join(res, `mipmap-${name}`);
    await png(svg({ shape: "rounded", glyphScale: 0.8 }), 48 * factor, join(dir, "ic_launcher.png"));
    await png(svg({ shape: "circle", glyphScale: 0.75 }), 48 * factor, join(dir, "ic_launcher_round.png"));
    // Adaptive foreground: 108dp canvas, the glyph inside the central 66dp.
    await png(svg({ shape: "square", glyphScale: 0.55, background: false }), 108 * factor, join(dir, "ic_launcher_foreground.png"));
  }
  writeFileSync(
    join(res, "values", "ic_launcher_background.xml"),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${TEAL}</color>\n</resources>\n`,
  );
  // Splash screens: the icon centred on the app background, at each file's existing size.
  for (const dir of readdirSync(res).filter((name) => name.startsWith("drawable"))) {
    const file = join(res, dir, "splash.png");
    if (!existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const size = Math.round(Math.min(width, height) * 0.28);
    const logo = await sharp(svg({ shape: "rounded", glyphScale: 0.9 }), { density: 300 }).resize(size, size).png().toBuffer();
    const image = await sharp({ create: { width, height, channels: 4, background: "#f5f6f8" } })
      .composite([{ input: logo, gravity: "center" }])
      .png()
      .toBuffer();
    writeFileSync(file, image);
  }
  console.log("Wrote Android launcher icons and splash screens");
}
