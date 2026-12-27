import fs from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

/** The colours of an image as a palette, and the place in it for every pixel. null if there are more than 256. */
function indexColors(image) {
  const places = new Map();
  const indexes = Buffer.alloc(image.width * image.height);
  for (let pixel = 0; pixel < indexes.length; pixel += 1) {
    const color = image.data[pixel * 4 + 3] === 0 ? 0 : image.data.readUInt32BE(pixel * 4);
    if (!places.has(color)) places.set(color, places.size);
    if (places.size > 256) return null;
    indexes[pixel] = places.get(color);
  }
  const colors = [...places.keys()];
  return {
    indexes,
    palette: Buffer.from(colors.flatMap((color) => [color >>> 24, (color >>> 16) & 255, (color >>> 8) & 255])),
    alpha: Buffer.from(colors.map((color) => color & 255)),
  };
}

/** Writes an RGBA image ({ width, height, data }) as a PNG file. small: use a palette if the image has few enough colours. */
export function savePng(file, image, { small = false } = {}) {
  const indexed = small ? indexColors(image) : null;
  const chunk = (type, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length);
    head.write(type, 4, 'latin1');
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header.set([8, indexed ? 3 : 6, 0, 0, 0], 8);
  const source = indexed ? indexed.indexes : image.data;
  const stride = image.width * (indexed ? 1 : 4);
  const rows = Buffer.alloc((stride + 1) * image.height);
  for (let y = 0; y < image.height; y += 1) source.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    ...(indexed ? [chunk('PLTE', indexed.palette), chunk('tRNS', indexed.alpha)] : []),
    chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

/** What a PNG row filter expects a byte to be, judging by its neighbours. */
function predict(filter, left, up, upLeft) {
  if (filter === 0) return 0;
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  const toLeft = Math.abs(up - upLeft);
  const toUp = Math.abs(left - upLeft);
  const toUpLeft = Math.abs(left + up - 2 * upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return left;
  return toUp <= toUpLeft ? up : upLeft;
}

/** Reads an 8-bit PNG without interlacing, RGBA or with a palette, the kinds savePng writes, as { width, height, data } in RGBA. */
export function loadPng(file) {
  const bytes = fs.readFileSync(file);
  const kind = bytes[25];
  if (bytes[24] !== 8 || ![3, 6].includes(kind) || bytes[28] !== 0) throw new Error(`Expected an 8-bit RGBA or palette PNG without interlacing: ${file}`);
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const parts = { PLTE: [], tRNS: [], IDAT: [] };
  for (let at = 8; at < bytes.length; at += bytes.readUInt32BE(at) + 12) {
    parts[bytes.toString('latin1', at + 4, at + 8)]?.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
  }
  const rows = inflateSync(Buffer.concat(parts.IDAT));
  const step = kind === 3 ? 1 : 4;
  const stride = width * step;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const source = y * (stride + 1);
    const target = y * stride;
    for (let i = 0; i < stride; i += 1) {
      const left = i < step ? 0 : data[target + i - step];
      const up = y === 0 ? 0 : data[target + i - stride];
      const upLeft = i < step || y === 0 ? 0 : data[target + i - stride - step];
      data[target + i] = rows[source + 1 + i] + predict(rows[source], left, up, upLeft);
    }
  }
  if (kind === 6) return { width, height, data };
  const colors = Buffer.alloc(width * height * 4);
  data.forEach((place, pixel) => {
    parts.PLTE[0].copy(colors, pixel * 4, place * 3, place * 3 + 3);
    colors[pixel * 4 + 3] = parts.tRNS[0]?.[place] ?? 255;
  });
  return { width, height, data: colors };
}
