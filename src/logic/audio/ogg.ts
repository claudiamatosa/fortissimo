/**
 * Puts Opus packets into an Ogg file (RFC 3533 and RFC 7845), which browsers play, and takes them out again. Reads only
 * files as written here, because a file may come from anyone.
 */

/** Opus always counts time in 48 000ths of a second. */
export const OPUS_RATE = 48_000;
const PAGE_HEADER = 27;
const MOST_SEGMENTS = 255;
/** About a second of 20 ms packets on each page, so a player finds its way quickly. */
const PACKETS_PER_PAGE = 50;
const FIRST = 2;
const LAST = 4;
const CONTINUED = 1;
const SERIAL = 1;

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const broken = (why: string) => new Error(`Not an Opus recording: ${why}`);

const CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let bit = 0; bit < 8; bit++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r;
});
export function checksum(page: Uint8Array) {
  let crc = 0;
  for (const byte of page) crc = (crc << 8) ^ CRC[((crc >>> 24) ^ byte) & 0xff];
  return crc >>> 0;
}

/** The start of every Opus file: stereo, with the samples a player skips while the decoder settles. */
export function opusHeader(preSkip: number): Uint8Array {
  const header = new Uint8Array(19);
  const view = new DataView(header.buffer);
  header.set(ascii('OpusHead'));
  header[8] = 1;
  header[9] = 2;
  view.setUint16(10, preSkip, true);
  view.setUint32(12, OPUS_RATE, true);
  return header;
}

function preSkipOf(header: Uint8Array) {
  const expected = ascii('OpusHead');
  const isOurs =
    header.length === 19 &&
    expected.every((c, i) => header[i] === c) &&
    header[8] === 1 &&
    header[9] === 2 &&
    !header[18];
  const view = new DataView(header.buffer, header.byteOffset);
  // The gain makes the sound louder while it is decoded, up to far more than full volume.
  if (!isOurs || view.getInt16(16, true) !== 0) throw broken('header');
  return view.getUint16(10, true);
}

/** How long a packet sounds, in 48 000ths of a second, from its first bytes. */
function framesIn(packet: Uint8Array) {
  if (packet.length === 0) throw broken('empty packet');
  const config = packet[0] >> 3;
  const frame =
    config < 12
      ? [480, 960, 1920, 2880][config & 3]
      : config < 16
        ? [480, 960][config & 1]
        : [120, 240, 480, 960][config & 3];
  const code = packet[0] & 3;
  if (code === 3 && packet.length < 2) throw broken('packet');
  const count = code === 0 ? 1 : code < 3 ? 2 : packet[1] & 0x3f;
  const frames = count * frame;
  if (frames === 0 || frames > 5760) throw broken('packet length');
  return frames;
}

/** `frames` is how long the recording is, in 48 000ths of a second. Packets after that are left out. */
export function writeOgg(packets: Uint8Array[], header: Uint8Array, frames: number): ArrayBuffer {
  if (packets.length === 0) throw broken('no sound');
  const end = preSkipOf(header) + frames;
  const pages: Uint8Array[] = [];
  const page = (type: number, position: number, segments: number[], parts: Uint8Array[]) => {
    const size = segments.reduce((sum, n) => sum + n, 0);
    const bytes = new Uint8Array(PAGE_HEADER + segments.length + size);
    const view = new DataView(bytes.buffer);
    bytes.set(ascii('OggS'));
    bytes[5] = type;
    view.setBigInt64(6, BigInt(position), true);
    view.setUint32(14, SERIAL, true);
    view.setUint32(18, pages.length, true);
    bytes[26] = segments.length;
    bytes.set(segments, PAGE_HEADER);
    let at = PAGE_HEADER + segments.length;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
    view.setUint32(22, checksum(bytes), true);
    pages.push(bytes);
  };

  page(FIRST, 0, [header.length], [header]);
  const VENDOR = 'fortissimo';
  const tags = new Uint8Array([...ascii('OpusTags'), VENDOR.length, 0, 0, 0, ...ascii(VENDOR), 0, 0, 0, 0]);
  page(0, 0, [tags.length], [tags]);

  let position = 0;
  let segments: number[] = [];
  let parts: Uint8Array[] = [];
  let onPage = 0;
  let isContinued = false;
  /** -1 says that no packet ends on the page. */
  const flush = (isLast: boolean) => {
    page((isContinued ? CONTINUED : 0) | (isLast ? LAST : 0), onPage ? (isLast ? end : position) : -1, segments, parts);
    segments = [];
    parts = [];
    onPage = 0;
  };
  for (const packet of packets) {
    if (position >= end) break;
    if (onPage === PACKETS_PER_PAGE) {
      flush(false);
      isContinued = false;
    }
    // A packet is a row of segments of 255 bytes that ends with a shorter one, even if that one is empty.
    for (let at = 0; at <= packet.length; at += 255) {
      if (segments.length === MOST_SEGMENTS) {
        flush(false);
        isContinued = at > 0;
      }
      const part = packet.subarray(at, at + 255);
      segments.push(part.length);
      parts.push(part);
    }
    position += framesIn(packet);
    onPage++;
  }
  flush(true);

  const file = new Uint8Array(pages.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const bytes of pages) {
    file.set(bytes, at);
    at += bytes.length;
  }
  return file.buffer;
}

/**
 * The packets of a file, and how long it really sounds: added up from the packets, whatever the file claims. Stops at
 * `longest` seconds, because a small file can hold so many tiny packets that listing them takes all memory.
 */
export function readOgg(
  bytes: Uint8Array,
  longest = Number.POSITIVE_INFINITY,
): { packets: Uint8Array[]; seconds: number } {
  const found: Uint8Array[] = [];
  let unfinished: Uint8Array[] = [];
  let total = 0;
  let preSkip = 0;
  // The start and the last packet can hold a little more than is heard.
  const most = (longest + 1) * OPUS_RATE;
  let isOver = false;
  let claimed = 0;
  let at = 0;
  for (let number = 0; at < bytes.length; number++) {
    if (isOver) throw broken('bytes after the end');
    const view = new DataView(bytes.buffer, bytes.byteOffset + at, bytes.length - at);
    if (view.byteLength < PAGE_HEADER || view.getUint32(0) !== 0x4f676753 || view.getUint8(4) !== 0)
      throw broken('page');
    const count = view.getUint8(26);
    const start = at + PAGE_HEADER + count;
    const sizes = bytes.subarray(at + PAGE_HEADER, start);
    const next = start + sizes.reduce((sum, n) => sum + n, 0);
    if (start > bytes.length || next > bytes.length) throw broken('cut off');
    const page = bytes.slice(at, next);
    page.fill(0, 22, 26);
    if (checksum(page) !== view.getUint32(22, true)) throw broken('checksum');
    if (view.getUint32(14, true) !== SERIAL || view.getUint32(18, true) !== number) throw broken('page order');
    const type = view.getUint8(5);
    if (Boolean(type & FIRST) !== (number === 0) || Boolean(type & CONTINUED) !== unfinished.length > 0)
      throw broken('page type');

    let from = start;
    let ended = 0;
    for (const size of sizes) {
      unfinished.push(bytes.subarray(from, from + size));
      from += size;
      if (size === 255) continue;
      const packet = join(unfinished);
      unfinished = [];
      found.push(packet);
      ended++;
      if (found.length === 1) preSkip = preSkipOf(packet);
      if (found.length > 2) total += framesIn(packet);
      if (total > most) throw broken('too long');
    }
    // The header and the tags have a page each, so all the sound is on pages that are checked below.
    const isStart = number < 2;
    if (isStart && (found.length !== number + 1 || unfinished.length || view.getBigInt64(6, true) !== 0n))
      throw broken('header');
    isOver = Boolean(type & LAST);
    if (isOver) claimed = Number(view.getBigInt64(6, true));
    // Every page says how far it gets. A player may trust that, so it must be true.
    else if (!isStart && Number(view.getBigInt64(6, true)) !== (ended ? total : -1)) throw broken('length');
    at = next;
  }
  if (!isOver || unfinished.length || found.length < 3) throw broken('cut off');
  if (claimed > total || claimed <= total - 5760 || claimed < preSkip) throw broken('length');
  return { packets: found.slice(2), seconds: (claimed - preSkip) / OPUS_RATE };
}

function join(parts: Uint8Array[]) {
  if (parts.length === 1) return parts[0];
  const whole = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
