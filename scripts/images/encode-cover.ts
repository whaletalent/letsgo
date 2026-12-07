// Re-encodes a post cover: 1024×1024 JPEG, quality 74, no metadata (sharp
// drops EXIF, XMP and ICC unless asked to keep them).
//
// usage: encode-cover.ts <in.jpg> <out.jpg>
//
// publish.ts runs this as a child process with a bare environment (no
// token) and a timeout: the input is untrusted bytes from the image service,
// so the decoder runs apart from the process that holds the write token.
// publish has already checked the magic bytes and the size.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage: encode-cover.ts <in.jpg> <out.jpg>");
  process.exit(2);
}

sharp.cache(false);
// A 2 MB JPEG can still claim a huge canvas; refuse anything over 25 MP.
const options = { limitInputPixels: 25_000_000, failOn: "error" } as const;
const meta = await sharp(input, options).metadata();
if (meta.format !== "jpeg") {
  console.error(`not a JPEG: ${meta.format}`);
  process.exit(1);
}
const out = await sharp(input, options)
  .resize(1024, 1024, { fit: "cover" })
  .jpeg({ quality: 74, mozjpeg: true })
  .toBuffer();
const check = await sharp(out).metadata();
if (check.width !== 1024 || check.height !== 1024 || check.format !== "jpeg") {
  console.error("re-encoded image is not a 1024×1024 JPEG");
  process.exit(1);
}
writeFileSync(output, out, { flag: "wx" });
