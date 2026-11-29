#!/usr/bin/env node
/**
 * Assemble the static documentation site into design-system/dist.
 * The dist folder is what GitHub Pages publishes, and what the local preview serves.
 *
 *   node design-system/scripts/build-site.mjs
 *
 * Run build-tokens.mjs first so css/focus-tokens.css and css/tokens.json exist.
 */

import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ds = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(ds, 'dist');
const tokens = JSON.parse(readFileSync(join(ds, 'css', 'tokens.json'), 'utf8'));

const pages = [
  { id: 'overview', src: 'overview.html', out: 'index.html', nav: 'Overview', title: 'Overview', description: 'Focus design system: colour, type, motion, Orbi, and sounds.' },
  { id: 'colour', src: 'colour.html', out: 'colour.html', nav: 'Colour', title: 'Colour', description: 'Dark and light colour tokens for Focus, with click-to-copy hex values.' },
  { id: 'typography', src: 'typography.html', out: 'typography.html', nav: 'Typography', title: 'Typography', description: 'SF Pro type styles for Focus, with size-specific tracking.' },
  { id: 'foundations', src: 'foundations.html', out: 'foundations.html', nav: 'Spacing', title: 'Spacing, radius, and materials', description: 'Space scale, corner radius, and translucent materials for Focus.' },
  { id: 'motion', src: 'motion.html', out: 'motion.html', nav: 'Motion', title: 'Motion', description: 'Spring values and live interaction demos for Focus.' },
  { id: 'components', src: 'components.html', out: 'components.html', nav: 'Components', title: 'Components', description: 'Buttons, segments, switches, and sliders for Focus.' },
  { id: 'orbi', src: 'orbi.html', out: 'orbi.html', nav: 'Orbi', title: 'Orbi', description: 'Orbi mascot SVGs in mono and reversed ink.' },
  { id: 'sounds', src: 'sounds.html', out: 'sounds.html', nav: 'Sounds', title: 'Sounds', description: 'Original ambient loops for Focus, with players and downloads.' },
  { id: 'screens', src: 'screens.html', out: 'screens.html', nav: 'Screens', title: 'Screens', description: 'Rendered screens of the Focus desktop app.' },
];

const motionUse = {
  default: 'Controls that settle in place',
  tab: 'Segmented control thumb',
  view: 'Changing the main view',
  hover: 'Widget expand and collapse',
  move: 'Reposition, no flick',
  fling: 'Widget after a throw',
  sheet: 'Timer settings sheet',
  ring: 'Timer ring',
};

const typeSamples = {
  display: ['18:42', 'display'],
  h1: ['Good evening', ''],
  h2: ['Ambient sounds', ''],
  h3: ['Session plan', ''],
  body: ['Session 2 of 4 · Deep work block', ''],
  small: ['Rain on the window', ''],
  caption: ['Today', 'caption'],
};

const orbiOrder = [
  'orbi-idle', 'orbi-happy', 'orbi-wink', 'orbi-love', 'orbi-thinking', 'orbi-surprised',
  'orbi-sleeping', 'orbi-sad', 'orbi-angry', 'orbi-dizzy', 'orbi-icon', 'orbi-favicon',
];

const orbiLabel = {
  'orbi-idle': 'Idle',
  'orbi-happy': 'Happy',
  'orbi-wink': 'Wink',
  'orbi-love': 'Love',
  'orbi-thinking': 'Thinking',
  'orbi-surprised': 'Surprised',
  'orbi-sleeping': 'Sleeping',
  'orbi-sad': 'Sad',
  'orbi-angry': 'Angry',
  'orbi-dizzy': 'Dizzy',
  'orbi-icon': 'Icon',
  'orbi-favicon': 'Favicon',
};

const groupTitle = {
  bg: 'Background',
  material: 'Materials',
  separator: 'Separators',
  text: 'Text',
  accent: 'Accent',
  break: 'Short break',
  long: 'Long break',
  status: 'Status',
  control: 'Controls',
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function swatch(item, { live = false, pinned = false } = {}) {
  const name = pinned ? item.pinned : item.css;
  const copyName = pinned ? item.pinned : item.css;
  const fill = live ? `var(${item.css})` : item.value;
  const chip = live
    ? `<button type="button" class="swatch-chip" data-copy-hex data-copy="" aria-label="Copy colour"><span class="chip-fill" style="background:${esc(fill)}"></span></button>`
    : `<button type="button" class="swatch-chip" data-copy="${esc(item.value)}" aria-label="Copy ${esc(item.value)}"><span style="background:${esc(item.value)}"></span></button>`;
  const meta = live
    ? `${esc(item.path)} · <span class="hex">…</span>`
    : `${esc(item.path)} · ${esc(item.value)}`;
  return `<div class="swatch"${live ? ` data-live="${esc(item.css)}"` : ''}>
    ${chip}
    <button type="button" class="token-name" data-copy="${esc(copyName)}" aria-label="Copy ${esc(copyName)}">${esc(name)}</button>
    <p>${meta}</p>
  </div>`;
}

function grouped(list, options) {
  const groups = [];
  for (const item of list) {
    let group = groups.find((entry) => entry.id === item.group);
    if (!group) {
      group = { id: item.group, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups.map((group) => `<section class="token-group"><h3>${esc(groupTitle[group.id] || group.id)}</h3><div class="swatch-grid">${group.items.map((item) => swatch(item, options)).join('')}</div></section>`).join('\n');
}

function primitives() {
  const groups = [];
  for (const item of tokens.primitives) {
    const family = item.path.split('.')[0];
    let group = groups.find((entry) => entry.id === family);
    if (!group) {
      group = { id: family, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups.map((group) => `<section class="token-group"><h3>${esc(group.id)}</h3><div class="swatch-grid">${group.items.map((item) => {
    const token = { ...item, path: item.path, group: group.id };
    return swatch(token);
  }).join('')}</div></section>`).join('\n');
}

function typeBlock() {
  return tokens.typography.map((item) => {
    const sample = typeSamples[item.name] || [item.name, ''];
    const size = String(item.fontSize).replace('px', '');
    const leading = String(item.lineHeight).replace('px', '');
    return `<article class="type-row">
      <p class="type-sample ${esc(sample[1])}" style="font-weight:var(${esc(item.fontWeightCss)});font-size:var(${esc(item.fontSizeCss)});line-height:var(${esc(item.lineHeightCss)});letter-spacing:var(${esc(item.letterSpacingCss)})">${esc(sample[0])}</p>
      <dl class="type-meta">
        <div><dt>Style</dt><dd>${esc(item.name)}</dd></div>
        <div><dt>Size / leading</dt><dd>${esc(size)} / ${esc(leading)}</dd></div>
        <div><dt>Weight</dt><dd>${esc(item.fontWeight)}</dd></div>
        <div><dt>Tracking</dt><dd>${esc(item.letterSpacing)}</dd></div>
        <div><dt>CSS</dt><dd><code>${esc(item.fontSizeCss)}</code></dd></div>
      </dl>
    </article>`;
  }).join('\n');
}

function spaceBlock() {
  return tokens.space.map((item) => `<div class="space-row"><code>${esc(item.css)}</code><span class="space-bar" style="width:${esc(item.value)}"></span><span class="num">${esc(item.value)}</span></div>`).join('\n');
}

function radiusBlock() {
  return `<div class="radius-grid">${tokens.radius.map((item) => `<div class="radius-item"><span class="radius-box" style="border-radius:var(${esc(item.css)})"></span><code>${esc(item.css)}</code><span class="num">${esc(item.value)}</span></div>`).join('')}</div>`;
}

function blurBlock() {
  return tokens.blur.map((item) => `<li><code>${esc(item.css)}</code> · ${esc(item.value)} · ${esc(item.name)}</li>`).join('\n');
}

function motionBlock() {
  return tokens.motion.map((item) => {
    const response = parseFloat(item.response);
    return `<tr>
      <td><code>${esc(item.name)}</code></td>
      <td class="num">${esc(item.damping)}</td>
      <td class="num">${esc(item.response)}</td>
      <td>${esc(motionUse[item.name] || '—')}</td>
      <td><div class="track" data-spring-track data-damping="${esc(item.damping)}" data-response="${esc(response)}"><span class="dot"></span></div></td>
      <td><button type="button" class="btn quiet sm" data-spring-play>Play</button></td>
    </tr>`;
  }).join('\n');
}

function orbiSet(kind) {
  const dir = join(ds, 'orbi', kind, 'svg');
  const files = readdirSync(dir).filter((name) => name.endsWith('.svg'));
  files.sort((a, b) => {
    const ia = orbiOrder.indexOf(a.replace(/\.svg$/, ''));
    const ib = orbiOrder.indexOf(b.replace(/\.svg$/, ''));
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return files.map((file) => {
    const id = file.replace(/\.svg$/, '');
    const href = `orbi/${kind}/svg/${file}`;
    return `<article class="orbi-card">
      <img src="${esc(href)}" alt="${esc(orbiLabel[id] || id)} expression, ${esc(kind)} ink" width="512" height="512">
      <a href="${esc(href)}" download>${esc(orbiLabel[id] || id)}</a>
      <span class="file">${esc(file)}</span>
    </article>`;
  }).join('\n');
}

function fill(content) {
  const map = {
    '{{LIVE}}': grouped(tokens.color.dark, { live: true }),
    '{{DARK}}': grouped(tokens.color.dark, { pinned: true }),
    '{{LIGHT}}': grouped(tokens.color.light, { pinned: true }),
    '{{PRIMITIVES}}': primitives(),
    '{{TYPE}}': typeBlock(),
    '{{SPACE}}': spaceBlock(),
    '{{RADIUS}}': radiusBlock(),
    '{{BLUR}}': blurBlock(),
    '{{MOTION}}': motionBlock(),
    '{{ORBI_MONO}}': orbiSet('mono'),
    '{{ORBI_REVERSED}}': orbiSet('reversed'),
  };
  let html = content;
  for (const [token, value] of Object.entries(map)) html = html.replaceAll(token, value);
  if (html.includes('{{')) {
    const leftover = html.match(/\{\{[A-Z0-9_]+\}\}/);
    throw new Error('Unreplaced placeholder ' + (leftover ? leftover[0] : ''));
  }
  return html;
}

function nav(current) {
  return pages.map((page) => {
    const currentAttr = page.id === current ? ' aria-current="page"' : '';
    return `<a href="${page.out}"${currentAttr}>${esc(page.nav)}</a>`;
  }).join('\n');
}

const shell = readFileSync(join(ds, 'site', '_shell.html'), 'utf8');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const page of pages) {
  const content = fill(readFileSync(join(ds, 'site', 'pages', page.src), 'utf8'));
  const html = shell
    .replaceAll('{{TITLE}}', esc(page.title) + ' · Focus')
    .replaceAll('{{DESCRIPTION}}', esc(page.description))
    .replaceAll('{{NAV}}', nav(page.id))
    .replaceAll('{{CONTENT}}', content);
  writeFileSync(join(dist, page.out), html);
}

cpSync(join(ds, 'site', 'site.css'), join(dist, 'site.css'));
cpSync(join(ds, 'site', 'site.js'), join(dist, 'site.js'));
cpSync(join(ds, 'css'), join(dist, 'css'), { recursive: true });
cpSync(join(ds, 'sounds'), join(dist, 'sounds'), { recursive: true });
cpSync(join(ds, 'orbi'), join(dist, 'orbi'), { recursive: true });
cpSync(join(ds, 'screens'), join(dist, 'screens'), { recursive: true });
cpSync(join(ds, 'prototype'), join(dist, 'prototype'), { recursive: true });
mkdirSync(join(dist, 'images'), { recursive: true });
mkdirSync(join(dist, 'notes'), { recursive: true });
cpSync(join(ds, 'docs', 'overview.png'), join(dist, 'images', 'overview.png'));
cpSync(join(ds, 'docs', 'style-guide.png'), join(dist, 'images', 'style-guide.png'));
cpSync(join(ds, 'docs', 'DESIGN-NOTES.md'), join(dist, 'notes', 'DESIGN-NOTES.md'));

console.log('Assembled ' + pages.length + ' pages → ' + dist);
