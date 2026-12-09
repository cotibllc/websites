'use strict';
// Dependency-free reader for the guide PDF, for tests that must run on a CI
// runner without poppler. It handles the one shape of PDF this site ships:
// PDF 1.4 written by headless Chrome (Skia), uncompressed object layout,
// FlateDecode streams, Type3 fonts with ToUnicode CMaps, and text drawn with
// Tf, Tm, Td and Tj only. Skia does not write space glyphs, so a space is
// rebuilt from the gap between glyphs, the way pdftotext does it.
// If a future PDF uses another layout, readPdf() throws instead of guessing.
const fs = require('node:fs');
const zlib = require('node:zlib');

function parseObjects(raw) {
  const objs = new Map();
  for (const m of raw.matchAll(/(?<![0-9])(\d+) 0 obj(.*?)endobj/gs)) objs.set(Number(m[1]), m[2]);
  return objs;
}

function streamOf(obj) {
  const at = obj.indexOf('stream');
  if (at === -1) throw new Error('object has no stream');
  let body = obj.slice(at + 6, obj.lastIndexOf('endstream'));
  body = body.startsWith('\r\n') ? body.slice(2) : body.startsWith('\n') ? body.slice(1) : body;
  const buf = Buffer.from(body, 'latin1');
  if (!/\/Filter\s*\/FlateDecode/.test(obj.slice(0, at))) return buf.toString('latin1');
  return zlib.inflateSync(buf, { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1');
}

function parseToUnicode(cmap) {
  const map = new Map();
  const u16 = (hex) => String.fromCharCode(...(hex.match(/.{4}/g) || []).map((h) => parseInt(h, 16)));
  for (const block of cmap.matchAll(/beginbfchar(.*?)endbfchar/gs)) {
    for (const m of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(parseInt(m[1], 16), u16(m[2]));
  }
  for (const block of cmap.matchAll(/beginbfrange(.*?)endbfrange/gs)) {
    for (const m of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const lo = parseInt(m[1], 16);
      const hi = parseInt(m[2], 16);
      const start = parseInt(m[3], 16);
      for (let c = lo; c <= hi; c += 1) map.set(c, String.fromCharCode(start + (c - lo)));
    }
  }
  return map;
}

function fontOf(objs, id) {
  const obj = objs.get(id);
  const tu = /\/ToUnicode (\d+) 0 R/.exec(obj);
  if (!tu) throw new Error(`font ${id} has no ToUnicode`);
  const fm = /\/FontMatrix \[([-\d.e ]+)\]/.exec(obj);
  const first = Number((/\/FirstChar (\d+)/.exec(obj) || [])[1] || 0);
  const widths = (/\/Widths \[([^\]]*)\]/.exec(obj) || [null, ''])[1].trim().split(/\s+/).map(Number);
  return {
    unicode: parseToUnicode(streamOf(objs.get(Number(tu[1])))),
    scale: fm ? Number(fm[1].trim().split(/\s+/)[0]) : 0.001,
    first,
    widths,
  };
}

function pageIds(objs) {
  const root = [...objs.values()].find((o) => /\/Type\s*\/Pages\b/.test(o) && /\/Kids/.test(o) && !/\/Parent/.test(o));
  if (!root) throw new Error('no root Pages object');
  const kids = [...(/\/Kids \[([^\]]*)\]/.exec(root)[1]).matchAll(/(\d+) 0 R/g)].map((m) => Number(m[1]));
  const count = Number(/\/Count (\d+)/.exec(root)[1]);
  return { kids, count };
}

function pageText(objs, pageId, fontCache) {
  const page = objs.get(pageId);
  const fonts = new Map();
  const fontDict = /\/Font <<(.*?)>>/s.exec(page);
  if (fontDict) for (const m of fontDict[1].matchAll(/\/(\w+) (\d+) 0 R/g)) fonts.set(m[1], Number(m[2]));
  const contents = /\/Contents (\d+) 0 R/.exec(page);
  if (!contents) throw new Error(`page ${pageId} has no single /Contents stream`);
  const content = streamOf(objs.get(Number(contents[1])));

  let out = '';
  let font = null;
  let size = 0;
  let tx = 0;
  let ty = 0;
  let sx = 1;
  let prev = null; // { x, y, width } of the last glyph in text space
  const add = (code) => {
    const width = (font.widths[code - font.first] || 0) * font.scale * size * sx;
    const ch = font.unicode.get(code) || '';
    if (prev) {
      const sameLine = Math.abs(prev.y - ty) < 0.5 * size;
      const gap = tx - (prev.x + prev.width);
      if (!sameLine || gap > 0.15 * size * sx) out += ' ';
    }
    out += ch;
    prev = { x: tx, y: ty, width };
  };

  const tokens = content.matchAll(/(\/\w+)\s+([-\d.]+)\s+Tf|([-\d.]+)\s+([-\d.]+)\s+Td|([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm|<([0-9A-Fa-f]+)>\s*Tj|\bTj\b/g);
  for (const t of tokens) {
    if (t[1]) {
      const id = fonts.get(t[1].slice(1));
      if (!id) throw new Error(`font ${t[1]} not in page resources`);
      if (!fontCache.has(id)) fontCache.set(id, fontOf(objs, id));
      font = fontCache.get(id);
      size = Number(t[2]);
    } else if (t[3] !== undefined) {
      tx += Number(t[3]) * sx;
      ty += Number(t[4]);
    } else if (t[5] !== undefined) {
      sx = Math.abs(Number(t[5])) || 1;
      tx = Number(t[9]);
      ty = Number(t[10]);
    } else if (t[11]) {
      for (const byte of t[11].match(/../g)) add(parseInt(byte, 16));
    }
  }
  return out;
}

function readPdf(file) {
  const raw = fs.readFileSync(file).toString('latin1');
  if (!raw.startsWith('%PDF-')) throw new Error('not a PDF');
  const objs = parseObjects(raw);
  const { kids, count } = pageIds(objs);
  const pageObjects = [...objs.values()].filter((o) => /\/Type\s*\/Page\b(?!s)/.test(o)).length;
  const fontCache = new Map();
  const pages = kids.map((id) => pageText(objs, id, fontCache));
  return { pages: kids.length, count, pageObjects, text: pages.join(' ').replace(/\s+/g, ' ').trim() };
}

module.exports = { readPdf };
