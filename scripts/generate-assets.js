/**
 * Generates the app icon / adaptive icon / splash icon PNGs from an inline
 * SVG: the dark-ink "v~" wave glyph on white. Run: npm run generate-assets
 */
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const INK = '#14171C';
const OUT = path.join(__dirname, '..', 'assets', 'images');

/**
 * The v~ glyph, drawn as strokes (no fonts — deterministic rendering).
 * viewBox is 1024x1024; `scale` shrinks the glyph toward the center
 * (used for the Android adaptive icon safe zone).
 */
function glyphSvg({ background, scale = 1 }) {
  const bg = background ? `<rect width="1024" height="1024" fill="${background}"/>` : '';
  const cx = 512;
  const cy = 512;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  ${bg}
  <g transform="translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})"
     fill="none" stroke="${INK}" stroke-width="58" stroke-linecap="round" stroke-linejoin="round">
    <!-- v -->
    <polyline points="236,392 380,650 524,392"/>
    <!-- ~ wave -->
    <path d="M 588 520 C 622 468, 668 468, 700 520 C 732 572, 778 572, 812 520"/>
  </g>
</svg>`;
}

async function render(svg, size, file) {
  await sharp(Buffer.from(svg), { density: 300 })
    .resize(size, size)
    .png()
    .toFile(path.join(OUT, file));
  console.log(`wrote assets/images/${file} (${size}x${size})`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // App icon: glyph on white
  await render(glyphSvg({ background: '#FFFFFF' }), 1024, 'icon.png');
  // Android adaptive foreground: transparent bg, glyph scaled into the safe zone
  await render(glyphSvg({ background: null, scale: 0.62 }), 1024, 'adaptive-icon.png');
  // Splash icon: transparent bg (splash background color comes from app.json)
  await render(glyphSvg({ background: null }), 512, 'splash-icon.png');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
