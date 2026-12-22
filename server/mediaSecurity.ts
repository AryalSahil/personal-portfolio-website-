import path from 'path';

export const ALLOWED_MIME_EXTENSIONS = new Map<string, string[]>([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
  ['image/gif', ['.gif']],
  ['image/avif', ['.avif']],
  ['image/svg+xml', ['.svg']],
  ['application/pdf', ['.pdf']],
  ['application/msword', ['.doc']],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['.docx']],
  ['application/vnd.ms-powerpoint', ['.ppt']],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', ['.pptx']],
  ['application/vnd.ms-excel', ['.xls']],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ['.xlsx']],
  ['text/plain', ['.txt']],
]);

export const SAFE_UPLOAD_EXT_RE =
  /^[a-f0-9-]{36}\.(jpg|jpeg|png|webp|gif|avif|svg|pdf|doc|docx|ppt|pptx|xls|xlsx|txt)$/;

export const LOCAL_MEDIA_URL_EXPANDED_RE =
  /\/api\/media\/file\/([a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif|avif|svg|pdf|doc|docx|ppt|pptx|xls|xlsx|txt))/gi;

export const INLINE_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg']);

export function safeResolveUploadPath(uploadDir: string, filename: string): string | null {
  if (!SAFE_UPLOAD_EXT_RE.test(filename)) return null;
  const resolved = path.resolve(uploadDir, filename);
  if (!resolved.startsWith(uploadDir + path.sep)) return null;
  return resolved;
}

export function isImageMimeType(mimeType: string): boolean {
  return mimeType.startsWith('image/');
}

function isOleCompoundDoc(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1
  );
}

function isZipArchive(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  );
}

export function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4 && mimeType !== 'text/plain') return false;

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/avif') {
    if (buffer.length < 12) return false;
    const ftyp = buffer.subarray(4, 8).toString('ascii');
    const brand = buffer.subarray(8, 12).toString('ascii');
    return ftyp === 'ftyp' && (brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'heic');
  }
  if (mimeType === 'image/svg+xml') {
    const head = buffer.subarray(0, 1024).toString('utf8').trimStart();
    return head.includes('<svg') || head.startsWith('<?xml');
  }
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (
    mimeType === 'application/msword' ||
    mimeType === 'application/vnd.ms-powerpoint' ||
    mimeType === 'application/vnd.ms-excel'
  ) {
    return isOleCompoundDoc(buffer);
  }
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return isZipArchive(buffer);
  }
  if (mimeType === 'text/plain') {
    // Reject binary content containing null bytes
    const sampleLen = Math.min(buffer.length, 4096);
    for (let i = 0; i < sampleLen; i++) {
      if (buffer[i] === 0x00) return false;
    }
    return true;
  }
  return false;
}

/**
 * Strictly sanitize SVG markup before storing to disk.
 * Rejects XXE/DTD declarations and removes scripts, foreignObject, inline event handlers,
 * javascript:/vbscript:/data: URIs, and external href references.
 */
export function sanitizeSvgBuffer(input: Buffer): { ok: true; buffer: Buffer } | { ok: false; reason: string } {
  const raw = input.toString('utf8').replace(/^\uFEFF/, '');
  if (raw.length === 0 || raw.length > 2 * 1024 * 1024) {
    return { ok: false, reason: 'SVG file is empty or exceeds the safe size limit.' };
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(raw)) {
    return { ok: false, reason: 'SVG files with DTD or entity declarations are not permitted.' };
  }
  if (!/<svg[\s>]/i.test(raw) || !/<\/svg>/i.test(raw)) {
    return { ok: false, reason: 'Invalid SVG document structure.' };
  }

  let cleaned = raw
    // Strip XML comments
    .replace(/<!--[\s\S]*?-->/g, '')
    // Strip dangerous container elements
    .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|audio|video|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|audio|video|link|meta)\b[^>]*\/?\s*>/gi, '')
    // Strip inline event handler attributes (on*)
    .replace(/\s+on[a-zA-Z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Neutralize javascript:, vbscript:, data:text/html inside href / xlink:href / src
    .replace(
      /\s+(xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi,
      (_match, attr: string, _quoted: string, dbl?: string, sgl?: string) => {
        const val = (dbl ?? sgl ?? '').trim();
        if (val.startsWith('#')) {
          return ` ${attr}="${val}"`;
        }
        return '';
      },
    )
    // Remove url(...) references pointing outside internal #ids in style attributes
    .replace(/style\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, _q, dbl?: string, sgl?: string) => {
      const styleVal = dbl ?? sgl ?? '';
      const safeStyle = styleVal
        .replace(/expression\s*\([^)]*\)/gi, '')
        .replace(/url\s*\(\s*['"]?(?!#)[^)]*\)/gi, 'none')
        .replace(/javascript:/gi, '');
      return `style="${safeStyle}"`;
    });

  // Remove any remaining javascript:/vbscript: tokens
  cleaned = cleaned.replace(/javascript\s*:/gi, '').replace(/vbscript\s*:/gi, '');

  // Ensure XML declaration is clean and xmlns exists
  if (!/<svg[^>]*\bxmlns\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return { ok: true, buffer: Buffer.from(cleaned, 'utf8') };
}

export function extractSafeMimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  for (const [mime, exts] of ALLOWED_MIME_EXTENSIONS.entries()) {
    if (exts.includes(ext)) return mime;
  }
  return 'application/octet-stream';
}
