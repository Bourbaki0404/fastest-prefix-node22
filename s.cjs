'use strict';
const fs = process.getBuiltinModule('fs');

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const files = fs.readdirSync(inputDir);
const inFile = files.length === 1 ? files[0] : files.find((f) => f.endsWith('.in'));
const outPath = outputDir + '/' + inFile.slice(0, -3) + '.out';
const buf = fs.readFileSync(inputDir + '/' + inFile);
const n = buf.length;

if (n < 17) {
  fs.writeFileSync(outPath, '\n0\n');
  return;
}

const initCap = n < 4096 ? 128 : 1024;
let lineCap = initCap;
let lineStart = new Int32Array(lineCap);
let lineEnd = new Int32Array(lineCap);
let lineNext = new Int32Array(lineCap);
let lineCount = 0;

let tabCap = initCap;
let tabMask = tabCap - 1;
let tabHead = new Int32Array(tabCap).fill(-1);
let tabCount = new Int32Array(tabCap);
let tabP8Len = new Int32Array(tabCap);
let tabHash = new Uint32Array(tabCap);
let numBuckets = 0;
let maxCount = 0;
let winSlot = -1;
let winCount = 0;

function growLines() {
  const nextCap = lineCap << 1;
  const ns = new Int32Array(nextCap);
  const ne = new Int32Array(nextCap);
  const nn = new Int32Array(nextCap);
  ns.set(lineStart);
  ne.set(lineEnd);
  nn.set(lineNext);
  lineStart = ns;
  lineEnd = ne;
  lineNext = nn;
  lineCap = nextCap;
}

function growTable() {
  const oldCap = tabCap;
  const oldHead = tabHead;
  const oldCount = tabCount;
  const oldP8Len = tabP8Len;
  const oldHash = tabHash;

  tabCap = oldCap << 1;
  tabMask = tabCap - 1;
  tabHead = new Int32Array(tabCap).fill(-1);
  tabCount = new Int32Array(tabCap);
  tabP8Len = new Int32Array(tabCap);
  tabHash = new Uint32Array(tabCap);

  for (let i = 0; i < oldCap; i++) {
    const head = oldHead[i];
    if (head === -1) continue;
    const h = oldHash[i];
    let slot = h & tabMask;
    while (tabHead[slot] !== -1) slot = (slot + 1) & tabMask;
    tabHead[slot] = head;
    const c = oldCount[i];
    tabCount[slot] = c;
    tabP8Len[slot] = oldP8Len[i];
    tabHash[slot] = h;
    if (c === maxCount && winCount === 1) winSlot = slot;
  }
}

function countCodePoints(b, start, end) {
  let count = 0;
  for (let i = start; i < end; i++) {
    if ((b[i] & 0xc0) !== 0x80) count++;
  }
  return count;
}

let pos = 0;
while (pos < n) {
  let nl = buf.indexOf(10, pos);
  if (nl === -1) nl = n;
  if (nl - pos >= 8) {
    let p8Len;
    let h;
    const b0 = buf[pos];
    const b1 = buf[pos + 1];
    const b2 = buf[pos + 2];
    const b3 = buf[pos + 3];
    const b4 = buf[pos + 4];
    const b5 = buf[pos + 5];
    const b6 = buf[pos + 6];
    const b7 = buf[pos + 7];
    if ((b0 | b1 | b2 | b3 | b4 | b5 | b6 | b7) < 128) {
      p8Len = 8;
      const w0 = (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) | 0;
      const w1 = (b4 | (b5 << 8) | (b6 << 16) | (b7 << 24)) | 0;
      h = Math.imul(w0 ^ 0x811c9dc5, 0x01000193);
      h = Math.imul(h ^ w1, 0x01000193);
      h = (h ^ (h >>> 16)) >>> 0;
    } else {
      let p = pos;
      let cp = 0;
      while (p < nl && cp < 8) {
        const b = buf[p];
        p += b < 0x80 ? 1 : b < 0xe0 ? 2 : b < 0xf0 ? 3 : 4;
        cp++;
      }
      if (cp < 8) {
        pos = nl + 1;
        continue;
      }
      p8Len = p - pos;
      h = 2166136261;
      for (let i = pos; i < p; i++) {
        h = Math.imul(h ^ buf[i], 16777619);
      }
      h = (h ^ (h >>> 16)) >>> 0;
    }

    let slot = h & tabMask;
    let found = false;
    while (tabHead[slot] !== -1) {
      if (tabHash[slot] === h && tabP8Len[slot] === p8Len) {
        const rs = lineStart[tabHead[slot]];
        if (p8Len === 8) {
          if (
            buf[rs] === b0 &&
            buf[rs + 1] === b1 &&
            buf[rs + 2] === b2 &&
            buf[rs + 3] === b3 &&
            buf[rs + 4] === b4 &&
            buf[rs + 5] === b5 &&
            buf[rs + 6] === b6 &&
            buf[rs + 7] === b7
          ) {
            found = true;
            break;
          }
        } else {
          let eq = true;
          for (let k = 0; k < p8Len; k++) {
            if (buf[pos + k] !== buf[rs + k]) {
              eq = false;
              break;
            }
          }
          if (eq) {
            found = true;
            break;
          }
        }
      }
      slot = (slot + 1) & tabMask;
    }

    if (lineCount === lineCap) growLines();
    const li = lineCount++;
    lineStart[li] = pos;
    lineEnd[li] = nl;

    if (found) {
      lineNext[li] = tabHead[slot];
      tabHead[slot] = li;
      const c = tabCount[slot] + 1;
      tabCount[slot] = c;
      if (c > maxCount) {
        maxCount = c;
        winSlot = slot;
        winCount = 1;
      } else if (c === maxCount) {
        winCount++;
      }
    } else {
      lineNext[li] = -1;
      tabHead[slot] = li;
      tabCount[slot] = 1;
      tabP8Len[slot] = p8Len;
      tabHash[slot] = h;
      if (maxCount === 0) {
        maxCount = 1;
        winSlot = slot;
        winCount = 1;
      } else if (maxCount === 1) {
        winCount++;
      }
      numBuckets++;
      if (numBuckets * 2 >= tabCap) growTable();
    }
  }
  pos = nl + 1;
}

if (maxCount < 2) {
  fs.writeFileSync(outPath, '\n0\n');
  return;
}

let bestStart = -1;
let bestBytes = 0;
let bestP8Len = 0;
let bestChars = -1;

const slotStart = winCount === 1 ? winSlot : 0;
const slotEnd = winCount === 1 ? winSlot + 1 : tabCap;

for (let slot = slotStart; slot < slotEnd; slot++) {
  if (tabCount[slot] !== maxCount) continue;
  const first = tabHead[slot];
  const s0 = lineStart[first];
  const len0 = lineEnd[first] - s0;
  const p8Len = tabP8Len[slot];
  let lcpBytes = len0;

  for (let li = lineNext[first]; li !== -1; li = lineNext[li]) {
    const si = lineStart[li];
    const leni = lineEnd[li] - si;
    if (leni < lcpBytes) lcpBytes = leni;
    if (lcpBytes <= p8Len) {
      lcpBytes = p8Len;
      break;
    }
    if (lcpBytes - p8Len <= 32) {
      let k = p8Len;
      while (k < lcpBytes && buf[s0 + k] === buf[si + k]) k++;
      lcpBytes = k;
    } else if (buf.compare(buf, si + p8Len, si + lcpBytes, s0 + p8Len, s0 + lcpBytes) !== 0) {
      let lo = p8Len;
      let hi = lcpBytes;
      while (hi - lo > 32) {
        const mid = (lo + hi) >>> 1;
        if (buf.compare(buf, si + lo, si + mid, s0 + lo, s0 + mid) === 0) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      while (lo < hi && buf[s0 + lo] === buf[si + lo]) lo++;
      lcpBytes = lo;
    }
    if (lcpBytes === p8Len) break;
  }

  if (lcpBytes < len0) {
    while ((buf[s0 + lcpBytes] & 0xc0) === 0x80) lcpBytes--;
  }

  if (bestStart === -1) {
    bestStart = s0;
    bestBytes = lcpBytes;
    bestP8Len = p8Len;
  } else {
    if (bestChars === -1) {
      bestChars = 8 + countCodePoints(buf, bestStart + bestP8Len, bestStart + bestBytes);
    }
    const candChars = 8 + countCodePoints(buf, s0 + p8Len, s0 + lcpBytes);
    if (candChars > bestChars) {
      bestStart = s0;
      bestBytes = lcpBytes;
      bestP8Len = p8Len;
      bestChars = candChars;
    } else if (candChars === bestChars) {
      if (buf.compare(buf, bestStart, bestStart + bestBytes, s0, s0 + lcpBytes) < 0) {
        bestStart = s0;
        bestBytes = lcpBytes;
        bestP8Len = p8Len;
        bestChars = candChars;
      }
    }
  }
}

const countStr = String(maxCount);
const outBuf = Buffer.allocUnsafe(bestBytes + 1 + countStr.length + 1);
buf.copy(outBuf, 0, bestStart, bestStart + bestBytes);
outBuf[bestBytes] = 10;
outBuf.write(countStr, bestBytes + 1, 'ascii');
outBuf[bestBytes + 1 + countStr.length] = 10;
fs.writeFileSync(outPath, outBuf);
