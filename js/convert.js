// 座標轉換器 — convert.js — proj4 definitions + pure conversion logic (no DOM)

'use strict';

/**
 * Coordinate system catalogue.
 *  key     : internal id, also the proj4 name we register
 *  label   : UI display name
 *  kind    : 'geographic' (lon/lat degrees) | 'projected' (TM2 metres)
 *  proj    : proj4 definition string
 *  example : sample coordinate pairs in this system's native order
 *            (geographic = [lon, lat]; projected = [X(E), Y(N)])
 */
const SYSTEMS = [
  {
    key: 'WGS84',
    label: 'WGS84　EPSG:4326',
    labelEn: 'WGS84　EPSG:4326',
    kind: 'geographic',
    proj: '+proj=longlat +datum=WGS84 +no_defs',
    example: [[121.5645, 25.0339], [120.9876, 23.5566]],
  },
  {
    key: 'TWD97_121',
    label: 'TWD97 / TM2 121　EPSG:3826（臺灣本島）',
    labelEn: 'TWD97 / TM2 121　EPSG:3826 (Taiwan)',
    kind: 'projected',
    proj: '+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 ' +
          '+ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
    example: [[306965.579, 2769651.147], [248734.119, 2605919.309]],
  },
  {
    key: 'TWD97_119',
    label: 'TWD97 / TM2 119　EPSG:3825（澎湖、金門、馬祖）',
    labelEn: 'TWD97 / TM2 119　EPSG:3825 (Penghu, Kinmen, Matsu)',
    kind: 'projected',
    proj: '+proj=tmerc +lat_0=0 +lon_0=119 +k=0.9999 +x_0=250000 +y_0=0 ' +
          '+ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
    example: [[307849.012, 2607152.121], [344975.798, 2894618.552]],
  },
  {
    key: 'TWD67_121',
    label: 'TWD67 / TM2 121　EPSG:3828（臺灣本島）',
    labelEn: 'TWD67 / TM2 121　EPSG:3828 (Taiwan)',
    kind: 'projected',
    // TWD67 is based on the Hu Tzu Shan 1950 datum (GRS67 ellipsoid).
    // Use the official 3-param Helmert shift to WGS84 (EPSG:1828). The 7-param
    // form listed for EPSG:3828 is mis-parsed by proj4js and yields a wrong
    // (~87 m) shift; the 3-param gives the expected ~800 m TWD67↔TWD97 offset.
    proj: '+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 ' +
          '+ellps=aust_SA +towgs84=-637,-549,-203 +units=m +no_defs',
    example: [[306135.200, 2769784.793], [247904.260, 2606051.846]],
  },
  {
    key: 'TWD67_119',
    label: 'TWD67 / TM2 119　EPSG:3827（澎湖、金門、馬祖）',
    labelEn: 'TWD67 / TM2 119　EPSG:3827 (Penghu, Kinmen, Matsu)',
    kind: 'projected',
    proj: '+proj=tmerc +lat_0=0 +lon_0=119 +k=0.9999 +x_0=250000 +y_0=0 ' +
          '+ellps=aust_SA +towgs84=-637,-549,-203 +units=m +no_defs',
    example: [[307023.876, 2607279.116], [344149.334, 2894735.684]],
  },
];

const SYSTEM_MAP = {};
SYSTEMS.forEach(s => {
  SYSTEM_MAP[s.key] = s;
  proj4.defs(s.key, s.proj);
});

/** Look up a system descriptor by key. */
function getSystem(key) {
  return SYSTEM_MAP[key];
}

/**
 * Parse one input line into two numbers.
 * Accepts "x y" (whitespace) or "x,y" (comma), with arbitrary surrounding space.
 * Returns [a, b] or throws Error.
 */
function parseLine(line) {
  const parts = line.trim().split(/[\s,]+/).filter(p => p.length > 0);
  if (parts.length !== 2) {
    throw new Error('需要兩個數值');
  }
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error('含非數值');
  }
  return [a, b];
}

/**
 * Convert one parsed coordinate pair from src system to dst system.
 *
 * @param {[number,number]} pair  numbers exactly as the user typed them
 * @param {object} src   source system descriptor
 * @param {object} dst   destination system descriptor
 * @param {'lonlat'|'latlon'} axisOrder  how geographic pairs are ordered in the UI
 * @returns {[number,number]} output numbers in the UI's expected order for dst
 */
function convertPair(pair, src, dst, axisOrder) {
  // Normalise input to proj4's expected order: geographic = [lon, lat].
  let inXY;
  if (src.kind === 'geographic') {
    inXY = axisOrder === 'latlon' ? [pair[1], pair[0]] : [pair[0], pair[1]];
  } else {
    inXY = [pair[0], pair[1]]; // [X(E), Y(N)]
  }

  const out = proj4(src.key, dst.key, inXY); // [x, y] in dst (geographic = [lon, lat])

  // Re-order geographic output to match the UI axis setting.
  if (dst.kind === 'geographic') {
    return axisOrder === 'latlon' ? [out[1], out[0]] : [out[0], out[1]];
  }
  return [out[0], out[1]];
}

/**
 * Format an output pair to 6 decimal places, joined with the same kind of
 * separator the input line used (', ' for comma input, ' ' for space input).
 */
function formatPair(pair, sep) {
  return pair.map(n => n.toFixed(6)).join(sep);
}

/**
 * Convert a whole multi-line text block, returning one output line per input
 * line. Lines that cannot be parsed/converted (non-numeric, wrong field count,
 * out of range) are passed through unchanged rather than flagged as errors.
 *
 * @returns {string[]} one output line per input line
 */
function convertText(text, srcKey, dstKey, axisOrder) {
  const src = getSystem(srcKey);
  const dst = getSystem(dstKey);
  const lines = text.replace(/\r\n/g, '\n').split('\n');

  return lines.map(line => {
    if (line.trim() === '') return '';
    try {
      const pair = parseLine(line);
      const out = convertPair(pair, src, dst, axisOrder);
      if (!out.every(Number.isFinite)) throw new Error('out of range');
      const sep = line.includes(',') ? ', ' : ' '; // mirror the input separator
      return formatPair(out, sep);
    } catch (e) {
      return line; // pass unparseable lines through verbatim
    }
  });
}

/** Short hint describing the expected/produced field order for a system. */
function axisHint(system, axisOrder, lang) {
  if (system.kind === 'geographic') {
    if (lang === 'en') return axisOrder === 'latlon' ? 'Lat, Lon (degrees)' : 'Lon, Lat (degrees)';
    return axisOrder === 'latlon' ? '緯度, 經度（度）' : '經度, 緯度（度）';
  }
  return lang === 'en' ? 'X(E), Y(N) (metres)' : 'X(E), Y(N)（公尺）';
}

/** Build the input placeholder text (example rows) for a source system. */
function examplePlaceholder(system, axisOrder, lang) {
  const rows = system.example.map(pair => {
    const p = (system.kind === 'geographic' && axisOrder === 'latlon')
      ? [pair[1], pair[0]] : pair;
    return p.join(', ');
  });
  return (lang === 'en'
    ? 'One pair per line, "x y" or "x,y"\nExample:\n'
    : '每行一筆，支援「x y」或「x,y」\n例：\n') + rows.join('\n');
}
