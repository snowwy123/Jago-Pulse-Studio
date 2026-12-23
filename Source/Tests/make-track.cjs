// SPDX-License-Identifier: MIT
// Writes short beat tracks for the browser checks, so none of them needs anyone's own music.
const fs = require('fs'), path = require('path');
module.exports = function makeTrack(file, { bpm = 120, seconds = 75 } = {}) {
  const rate = 24000, count = rate * seconds, b = Buffer.alloc(44 + count * 2), beat = 60 / bpm;
  let noise = 7;
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    const t = i / rate, u = t % beat, loud = t % 50 > seconds / 3 ? 1 : 0.45;
    noise = (noise * 16807) % 2147483647;
    const kick = Math.exp(-u * 18) * Math.sin(2 * Math.PI * (50 + 60 * Math.exp(-u * 30)) * u),
      hat = Math.exp(-((t + beat / 2) % beat) * 60) * (noise / 2147483647 - 0.5),
      tune = Math.sin(2 * Math.PI * [220, 277, 330, 262][Math.floor(t / beat / 4) % 4] * t) * 0.18;
    b.writeInt16LE(Math.round(20000 * loud * (kick * 0.7 + hat * 0.4 + tune)), 44 + i * 2);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, b);
  return file;
};
