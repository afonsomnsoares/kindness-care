const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const source = path.join(publicDir, 'logo.jpg');

// Recorta apenas o símbolo do logótipo, deixando de fora o nome e o slogan.
const symbolCrop = { left: 165, top: 0, width: 275, height: 265 };
const background = { background: '#ffffff' };
const icoSizes = [16, 24, 32, 48, 64];

function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const directory = Buffer.alloc(16 * images.length);
  let offset = header.length + directory.length;

  images.forEach(({ size, png }, index) => {
    const entry = index * 16;
    directory.writeUInt8(size === 256 ? 0 : size, entry);
    directory.writeUInt8(size === 256 ? 0 : size, entry + 1);
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });

  return Buffer.concat([header, directory, ...images.map(({ png }) => png)]);
}

async function render(size) {
  return sharp(source)
    .extract(symbolCrop)
    .resize(size, size, { fit: 'contain', ...background })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function writePng(master, size, filename) {
  const png = await sharp(master)
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

  fs.writeFileSync(path.join(publicDir, filename), png);
  return png;
}

(async () => {
  const master = await render(512);

  await writePng(master, 512, 'icon-512.png');
  await writePng(master, 192, 'icon-192.png');
  await writePng(master, 180, 'apple-touch-icon.png');
  const favicon16 = await writePng(master, 16, 'favicon-16x16.png');
  const favicon32 = await writePng(master, 32, 'favicon-32x32.png');

  const icoImages = await Promise.all(
    icoSizes.map(async size => ({
      size,
      png: await sharp(master)
        .resize(size, size)
        .png({ compressionLevel: 9 })
        .toBuffer(),
    }))
  );

  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), buildIco(icoImages));

  console.log(`Favicon gerado (${favicon16.length} B / ${favicon32.length} B) a partir de logo.jpg`);
})();
