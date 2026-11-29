#!/usr/bin/env node
/**
 * Build CSS custom properties, JSON, and a browser JS bundle from the
 * W3C DTCG token file. No dependencies.
 *
 *   node design-system/scripts/build-tokens.mjs
 *
 * Source:  design-system/tokens/focus-tokens.dtcg.json
 * Output:  design-system/css/focus-tokens.css
 *          design-system/css/tokens.json
 *          design-system/css/tokens.js
 *
 * Themes:
 *   :root                         dark colour tokens (the app default)
 *   @media (prefers-color-scheme: light) on :root:not([data-theme])
 *   :root[data-theme="dark"]      force dark
 *   :root[data-theme="light"]     force light
 * Pinned variables (--focus-dark-*, --focus-light-*) are always available.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ds = dirname(here);
const sourcePath = join(ds, 'tokens', 'focus-tokens.dtcg.json');
const outDir = join(ds, 'css');
const raw = JSON.parse(readFileSync(sourcePath, 'utf8'));

function resolve(value) {
  if (typeof value === 'string') {
    return value.replace(/\{([^}]+)\}/g, (_, ref) => {
      let cur = raw;
      for (const part of ref.split('.')) {
        if (!cur || typeof cur !== 'object' || !(part in cur)) {
          throw new Error(`Unresolved token reference {${ref}}`);
        }
        cur = cur[part];
      }
      if (!cur || typeof cur !== 'object' || !('$value' in cur)) {
        throw new Error(`Token reference {${ref}} does not point at a token`);
      }
      return resolve(cur.$value);
    });
  }
  if (Array.isArray(value)) return value.map(resolve);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = resolve(item);
    return out;
  }
  return value;
}

function visit(node, path, list) {
  if (node && typeof node === 'object' && '$value' in node) {
    list.push({ path, type: node.$type || null, value: resolve(node.$value) });
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, child] of Object.entries(node)) visit(child, path.concat(key), list);
  }
}

const tokens = [];
visit(raw, [], tokens);

function kebab(value) {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function cssName(parts) {
  return '--focus-' + parts.map(kebab).join('-');
}

function cssValue(value) {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (/\s/.test(value) && !value.startsWith('"') && !value.endsWith('ms') && !value.endsWith('px')) {
      return `"${value}"`;
    }
    return value;
  }
  throw new Error(`Cannot emit CSS for ${JSON.stringify(value)}`);
}

const primitives = [];
const themes = { dark: [], light: [] };
const space = [];
const radius = [];
const blur = [];
const motionMap = new Map();
const typography = [];

for (const token of tokens) {
  const [root, ...rest] = token.path;
  if (root === 'primitives') {
    primitives.push({
      path: rest.join('.'),
      css: cssName(rest),
      value: token.value,
    });
  } else if (root === 'color') {
    const [mode, group, name] = rest;
    const key = mode.toLowerCase();
    if (key !== 'dark' && key !== 'light') throw new Error(`Unknown colour mode ${mode}`);
    themes[key].push({
      group,
      name,
      path: `${group}.${name}`,
      css: cssName([group, name]),
      pinned: cssName([key, group, name]),
      value: token.value,
    });
  } else if (root === 'space') {
    space.push({ name: rest[0], css: cssName(['space', rest[0]]), value: token.value });
  } else if (root === 'radius') {
    radius.push({ name: rest[0], css: cssName(['radius', rest[0]]), value: token.value });
  } else if (root === 'blur') {
    blur.push({ name: rest[0], css: cssName(['blur', rest[0]]), value: token.value });
  } else if (root === 'motion') {
    const [name, prop] = rest;
    if (!motionMap.has(name)) motionMap.set(name, { name });
    const entry = motionMap.get(name);
    entry[prop] = token.value;
    entry[prop + 'Css'] = cssName(['motion', name, prop]);
  } else if (root === 'typography') {
    const name = rest[0];
    const value = token.value;
    if (!value || typeof value !== 'object') throw new Error(`Typography token ${name} is not a composite`);
    typography.push({
      name,
      fontFamily: value.fontFamily,
      fontWeight: value.fontWeight,
      fontSize: value.fontSize,
      lineHeight: value.lineHeight,
      letterSpacing: value.letterSpacing,
      fontFamilyCss: cssName(['type', name, 'fontFamily']),
      fontWeightCss: cssName(['type', name, 'fontWeight']),
      fontSizeCss: cssName(['type', name, 'fontSize']),
      lineHeightCss: cssName(['type', name, 'lineHeight']),
      letterSpacingCss: cssName(['type', name, 'letterSpacing']),
    });
  } else {
    throw new Error(`Unexpected token group ${root}`);
  }
}

const motion = [...motionMap.values()];

function decl(name, value) {
  return `  ${name}: ${cssValue(value)};`;
}

function colourBlock(list) {
  return list.map((item) => decl(item.css, item.value)).join('\n');
}

const lines = [];
lines.push(`/**
 * Focus design tokens
 * Generated from tokens/focus-tokens.dtcg.json — do not edit by hand.
 * Regenerate: node design-system/scripts/build-tokens.mjs
 *
 * Dark is the default. Light follows prefers-color-scheme unless the
 * document sets data-theme="dark" or data-theme="light".
 * Pinned names (--focus-dark-* and --focus-light-*) do not switch.
 */`);

lines.push(':root {');
lines.push('  color-scheme: dark;');
lines.push('');
lines.push('  /* Primitives */');
for (const item of primitives) lines.push(decl(item.css, item.value));
lines.push('');
lines.push('  /* Space */');
for (const item of space) lines.push(decl(item.css, item.value));
lines.push('');
lines.push('  /* Radius */');
for (const item of radius) lines.push(decl(item.css, item.value));
lines.push('');
lines.push('  /* Blur */');
for (const item of blur) lines.push(decl(item.css, item.value));
lines.push('');
lines.push('  /* Motion: damping ratio (unitless) and response */');
for (const item of motion) {
  lines.push(decl(item.dampingCss, item.damping));
  lines.push(decl(item.responseCss, item.response));
}
lines.push('');
lines.push('  /* Type */');
for (const item of typography) {
  for (const prop of ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing']) {
    lines.push(decl(item[prop + 'Css'], item[prop]));
  }
}
lines.push('');
lines.push('  /* Colour, pinned, both modes */');
for (const mode of ['dark', 'light']) {
  for (const item of themes[mode]) lines.push(decl(item.pinned, item.value));
}
lines.push('');
lines.push('  /* Colour, dark (default) */');
lines.push(colourBlock(themes.dark));
lines.push('}');
lines.push('');
lines.push('@media (prefers-color-scheme: light) {');
lines.push('  :root:not([data-theme]) {');
lines.push('    color-scheme: light;');
lines.push(colourBlock(themes.light));
lines.push('  }');
lines.push('}');
lines.push('');
lines.push(':root[data-theme="dark"] {');
lines.push('  color-scheme: dark;');
lines.push(colourBlock(themes.dark));
lines.push('}');
lines.push('');
lines.push(':root[data-theme="light"] {');
lines.push('  color-scheme: light;');
lines.push(colourBlock(themes.light));
lines.push('}');
lines.push('');

const css = lines.join('\n');
if (css.includes('{primitives.') || css.includes('{color.')) {
  throw new Error('A token alias was emitted without being resolved');
}

const json = {
  source: 'tokens/focus-tokens.dtcg.json',
  primitives,
  color: themes,
  space,
  radius,
  blur,
  motion,
  typography,
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'focus-tokens.css'), css);
writeFileSync(join(outDir, 'tokens.json'), JSON.stringify(json, null, 2) + '\n');
writeFileSync(
  join(outDir, 'tokens.js'),
  '/* Generated from tokens/focus-tokens.dtcg.json — do not edit by hand.\n   Regenerate: node design-system/scripts/build-tokens.mjs */\nwindow.FOCUS_TOKENS = ' +
    JSON.stringify(json, null, 2) +
    ';\n',
);

const darkWindow = themes.dark.find((item) => item.path === 'bg.window');
const lightBreak = themes.light.find((item) => item.path === 'break.text');
const fling = motion.find((item) => item.name === 'fling');
const display = typography.find((item) => item.name === 'display');
if (darkWindow.value !== '#1E1E1E') throw new Error('dark bg.window drifted');
if (lightBreak.value !== '#248A3D') throw new Error('light break.text drifted');
if (fling.damping !== 0.8 || fling.response !== '400ms') throw new Error('fling spring drifted');
if (display.letterSpacing !== '-0.022em') throw new Error('display tracking drifted');

console.log(
  `Wrote ${primitives.length} primitives, ${themes.dark.length} semantic colours × 2 themes, ${motion.length} springs → ${outDir}`,
);
