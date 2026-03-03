/**
 * build.mjs — Sārathi production build pipeline
 *
 * Pipeline:
 *   1. Clean dist/
 *   2. Concatenate base.css + style.css + page.css
 *   3. PostCSS: autoprefixer → cssnano (minify + vendor prefix)
 *   4. Terser: minify + mangle app.js
 *   5. Content-hash filenames for long-lived cache headers
 *   6. Rewrite HTML references + minify HTML
 *   7. Print size report
 *
 * Usage:  node build.mjs
 */

import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import path from 'path';
import postcss from 'postcss';
import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';
import { minify as terserMinify } from 'terser';
import { minify as htmlMinify } from 'html-minifier-terser';

// ─── Config ──────────────────────────────────────────────────────────────────

// fileURLToPath correctly decodes Unicode chars in directory names (e.g. ā)
const SRC  = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(SRC, 'dist');

// CSS source order matters — cascade must be preserved
const CSS_SOURCES = ['base.css', 'style.css', 'page.css'];
const JS_SOURCE   = 'app.js';
const HTML_SOURCE = 'index.html';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** MD5 content hash, 8 chars — enough for cache busting */
function contentHash(str) {
  return createHash('md5').update(str).digest('hex').slice(0, 8);
}

/** Human-readable byte size */
function prettySize(str) {
  const bytes = Buffer.byteLength(str, 'utf8');
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} kB`;
}

/** Coloured terminal output (no deps) */
const c = {
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  dim:    (s) => `\x1b[2m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
};

function log(icon, label, detail = '') {
  console.log(`  ${icon}  ${c.bold(label)}${detail ? c.dim('  ' + detail) : ''}`);
}

// ─── Step 1: Clean dist ───────────────────────────────────────────────────────

console.log('\n' + c.cyan('▸ Sārathi build') + c.dim(' — production\n'));

if (existsSync(DIST)) {
  rmSync(DIST, { recursive: true, force: true });
}
mkdirSync(DIST, { recursive: true });
log('🗑 ', 'Cleaned', 'dist/');

// ─── Step 2 + 3: CSS ─────────────────────────────────────────────────────────

const rawCSS = CSS_SOURCES
  .map((f) => {
    const src = readFileSync(path.join(SRC, f), 'utf8');
    // Wrap in a comment so errors reference the original file
    return `/* ── ${f} ── */\n${src}`;
  })
  .join('\n\n');

log('📦', 'Bundling CSS', CSS_SOURCES.join(' + '));

const postcssResult = await postcss([
  autoprefixer,
  cssnano({
    preset: [
      'default',
      {
        discardComments: { removeAll: true },
        normalizeWhitespace: true,
      },
    ],
  }),
]).process(rawCSS, {
  from: undefined,   // no source map (static site, not needed)
  to:   undefined,
});

const minCSS     = postcssResult.css;
const cssHash    = contentHash(minCSS);
const cssOutName = `bundle.${cssHash}.css`;

writeFileSync(path.join(DIST, cssOutName), minCSS, 'utf8');
log('✅', 'CSS done', `${cssOutName}  ${c.green(prettySize(minCSS))}`);

// Copy favicon to dist
const faviconPath = path.join(SRC, 'favicon.svg');
if (existsSync(faviconPath)) {
  writeFileSync(path.join(DIST, 'favicon.svg'), readFileSync(faviconPath, 'utf8'), 'utf8');
  log('✅', 'Favicon', 'favicon.svg copied');
}

// ─── Step 4: JS ──────────────────────────────────────────────────────────────

const rawJS = readFileSync(path.join(SRC, JS_SOURCE), 'utf8');

log('📦', 'Minifying JS', JS_SOURCE);

const terserResult = await terserMinify(rawJS, {
  compress: {
    drop_console: false,   // keep intentional console output if any
    passes: 2,             // two-pass compression for better ratio
  },
  mangle: {
    toplevel: true,        // mangle top-level names (IIFE is self-contained)
  },
  format: {
    comments: false,       // strip all comments
  },
});

const minJS     = terserResult.code;
const jsHash    = contentHash(minJS);
const jsOutName = `app.${jsHash}.js`;

writeFileSync(path.join(DIST, jsOutName), minJS, 'utf8');
log('✅', 'JS done', `${jsOutName}  ${c.green(prettySize(minJS))}`);

// ─── Step 5 + 6: HTML ────────────────────────────────────────────────────────

log('📦', 'Processing HTML', HTML_SOURCE);

let html = readFileSync(path.join(SRC, HTML_SOURCE), 'utf8');

// Replace the three individual <link> tags with a single hashed bundle.
// Pattern handles both <link ...> and <link ... /> forms, any attribute order.
html = html.replace(
  /<link\s+(?:rel="stylesheet"\s+href="\.\/base\.css"|href="\.\/base\.css"\s+rel="stylesheet")\s*\/?\s*>\s*\n\s*<link\s+(?:rel="stylesheet"\s+href="\.\/style\.css"|href="\.\/style\.css"\s+rel="stylesheet")\s*\/?\s*>\s*\n\s*<link\s+(?:rel="stylesheet"\s+href="\.\/page\.css"|href="\.\/page\.css"\s+rel="stylesheet")\s*\/?\s*>/,
  `<link rel="stylesheet" href="./${cssOutName}">`
);

// Replace the <script> tag with the hashed version.
html = html.replace(
  /<script\s+src="\.\/app\.js"\s+defer><\/script>/,
  `<script src="./${jsOutName}" defer></script>`
);

// Minify HTML
const minHTML = await htmlMinify(html, {
  collapseWhitespace:         true,
  removeComments:             true,
  removeAttributeQuotes:      false, // keep quotes — safer for all parsers
  removeRedundantAttributes:  true,
  useShortDoctype:            true,
  minifyCSS:                  false, // already handled above
  minifyJS:                   false, // already handled above
  sortAttributes:             true,
  sortClassName:              true,
});

writeFileSync(path.join(DIST, 'index.html'), minHTML, 'utf8');
log('✅', 'HTML done', `index.html  ${c.green(prettySize(minHTML))}`);

// ─── Size report ─────────────────────────────────────────────────────────────

const totalKB = (
  Buffer.byteLength(minCSS,  'utf8') +
  Buffer.byteLength(minJS,   'utf8') +
  Buffer.byteLength(minHTML, 'utf8')
) / 1024;

console.log('');
console.log(c.green('  ✓ Build complete') + c.dim(`  →  dist/  (${totalKB.toFixed(1)} kB total)`));
console.log('');
console.log(c.dim('  Serve with:  npm run preview'));
console.log('');
