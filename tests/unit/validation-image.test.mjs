import assert from "node:assert/strict";
import test from "node:test";

import nextConfig from "../../next.config.ts";
import {
  MAX_SHOP_IMAGE_BYTES,
  SHOP_IMAGE_TYPES,
  detectImageType,
  validateShopImage,
} from "../../src/lib/validation/image.ts";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38,
]);
const GIF_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const SVG_BYTES = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
);

test("shop image limits mirror the storage bucket configuration", () => {
  assert.equal(MAX_SHOP_IMAGE_BYTES, 2_621_440);
  assert.equal(MAX_SHOP_IMAGE_BYTES, 2.5 * 1024 * 1024);
  assert.deepEqual([...SHOP_IMAGE_TYPES], ["image/png", "image/jpeg", "image/webp"]);
});

test("Server Action body limit leaves room for maximum-size shop uploads", () => {
  const limit = nextConfig.experimental?.serverActions?.bodySizeLimit;
  assert.equal(typeof limit, "string");
  const match = /^(\d+(?:\.\d+)?)(kb|mb)$/i.exec(limit);
  assert.ok(match, `unexpected bodySizeLimit format: ${limit}`);
  const bytes = Number(match[1]) * (match[2].toLowerCase() === "mb" ? 1024 ** 2 : 1024);
  assert.ok(
    bytes >= MAX_SHOP_IMAGE_BYTES + 100 * 1024,
    `bodySizeLimit ${limit} must allow a 2.5 MiB image plus multipart overhead`,
  );
});

test("detectImageType identifies PNG, JPEG and WebP from magic bytes alone", () => {
  assert.deepEqual(detectImageType(PNG_BYTES), { mime: "image/png", extension: "png" });
  assert.deepEqual(detectImageType(JPEG_BYTES), { mime: "image/jpeg", extension: "jpg" });
  assert.deepEqual(detectImageType(WEBP_BYTES), { mime: "image/webp", extension: "webp" });
});

test("detectImageType rejects unsupported, truncated and deceptive files", () => {
  assert.equal(detectImageType(GIF_BYTES), null);
  assert.equal(detectImageType(SVG_BYTES), null);
  assert.equal(detectImageType(new Uint8Array([])), null);
  assert.equal(detectImageType(new TextEncoder().encode("not an image")), null);
  assert.equal(detectImageType(PNG_BYTES.slice(0, 7)), null);
  assert.equal(detectImageType(JPEG_BYTES.slice(0, 2)), null);
  assert.equal(detectImageType(WEBP_BYTES.slice(0, 11)), null);
  assert.equal(
    detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])),
    null,
    "RIFF WAVE audio must not be detected as WebP",
  );
});

test("validateShopImage accepts supported images up to the size limit", () => {
  const png = validateShopImage({
    size: PNG_BYTES.length,
    declaredType: "image/png",
    bytes: PNG_BYTES,
  });
  assert.deepEqual(png, { ok: true, image: { mime: "image/png", extension: "png" } });

  const jpeg = validateShopImage({
    size: JPEG_BYTES.length,
    declaredType: "IMAGE/JPEG",
    bytes: JPEG_BYTES,
  });
  assert.deepEqual(jpeg, { ok: true, image: { mime: "image/jpeg", extension: "jpg" } });

  const webp = validateShopImage({
    size: WEBP_BYTES.length,
    declaredType: "image/webp",
    bytes: WEBP_BYTES,
  });
  assert.deepEqual(webp, { ok: true, image: { mime: "image/webp", extension: "webp" } });
});

test("validateShopImage falls back to content when the browser omits the MIME type", () => {
  for (const declaredType of ["", "   ", null, undefined]) {
    const result = validateShopImage({
      size: PNG_BYTES.length,
      declaredType,
      bytes: PNG_BYTES,
    });
    assert.equal(result.ok, true);
  }
});

test("validateShopImage rejects empty, oversized and unsupported files", () => {
  for (const input of [
    { size: 0, declaredType: "image/png", bytes: new Uint8Array([]) },
    { size: 0, declaredType: "image/png", bytes: PNG_BYTES },
    { size: PNG_BYTES.length, declaredType: "image/png", bytes: new Uint8Array([]) },
  ]) {
    const result = validateShopImage(input);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /choose an image file/i);
  }

  const oversizedBySize = validateShopImage({
    size: MAX_SHOP_IMAGE_BYTES + 1,
    declaredType: "image/png",
    bytes: PNG_BYTES,
  });
  assert.equal(oversizedBySize.ok, false);
  if (!oversizedBySize.ok) assert.match(oversizedBySize.error, /2\.5 MB or smaller/i);

  const hugeBytes = new Uint8Array(MAX_SHOP_IMAGE_BYTES + 1);
  hugeBytes.set(PNG_BYTES);
  const oversizedByBytes = validateShopImage({
    size: PNG_BYTES.length,
    declaredType: "image/png",
    bytes: hugeBytes,
  });
  assert.equal(oversizedByBytes.ok, false);

  const atLimit = validateShopImage({
    size: MAX_SHOP_IMAGE_BYTES,
    declaredType: "image/png",
    bytes: PNG_BYTES,
  });
  assert.equal(atLimit.ok, true);
});

test("validateShopImage rejects GIF, SVG and other unsupported content", () => {
  for (const bytes of [GIF_BYTES, SVG_BYTES, new TextEncoder().encode("%PDF-1.7")]) {
    const result = validateShopImage({
      size: bytes.length,
      declaredType: "image/png",
      bytes,
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.error, /PNG, JPG or WebP/i);
    }
  }
});

test("validateShopImage rejects a declared MIME type that disagrees with content", () => {
  const pngAsJpeg = validateShopImage({
    size: PNG_BYTES.length,
    declaredType: "image/jpeg",
    bytes: PNG_BYTES,
  });
  assert.equal(pngAsJpeg.ok, false);
  if (!pngAsJpeg.ok) assert.match(pngAsJpeg.error, /do not match/i);

  const jpegAsWebp = validateShopImage({
    size: JPEG_BYTES.length,
    declaredType: "image/webp",
    bytes: JPEG_BYTES,
  });
  assert.equal(jpegAsWebp.ok, false);

  const svgClaimedPng = validateShopImage({
    size: SVG_BYTES.length,
    declaredType: "image/png",
    bytes: SVG_BYTES,
  });
  assert.equal(svgClaimedPng.ok, false);
});
