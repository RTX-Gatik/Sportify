import { BLUEPRINT_LIMITS, clampString, parseFilenameMetadata } from './playerLogic';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  format: string;
  coverDataUrl: string;
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length <= 1) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 1 || encoding === 2) {
      return new TextDecoder('utf-16').decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function decodeApicFrame(bytes: Uint8Array): string {
  if (bytes.length < 10) return '';
  try {
    const encoding = bytes[0];
    let pos = 1;
    let mimeEnd = pos;
    while (mimeEnd < bytes.length && bytes[mimeEnd] !== 0) mimeEnd++;
    const mime = new TextDecoder('iso-8859-1').decode(bytes.slice(pos, mimeEnd)) || 'image/jpeg';
    pos = mimeEnd + 1;
    pos += 1; // picture type byte

    // Skip description null-terminated string
    if (encoding === 1 || encoding === 2) {
      while (pos + 1 < bytes.length && !(bytes[pos] === 0 && bytes[pos + 1] === 0)) pos += 2;
      pos += 2;
    } else {
      while (pos < bytes.length && bytes[pos] !== 0) pos++;
      pos += 1;
    }

    const imageBytes = bytes.slice(pos);
    if (imageBytes.length === 0 || imageBytes.length > 2 * 1024 * 1024) return '';

    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < imageBytes.length; i += chunkSize) {
      const slice = imageBytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    return `data:${mime};base64,${btoa(binary)}`;
  } catch {
    return '';
  }
}

/**
 * Pure TypeScript ID3v2.3 / ID3v2.4 tag reader with filename fallback.
 * Reads only the leading header slice so large audio files stay instantaneous.
 */
export async function readAudioFileMetadata(file: File): Promise<ParsedAudioMeta> {
  const fallback = parseFilenameMetadata(file.name);
  let title = fallback.title;
  let artist = fallback.artist;
  let album = fallback.album;
  let coverDataUrl = '';

  try {
    const slice = await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer();
    const view = new DataView(slice);
    const bytes = new Uint8Array(slice);

    // Check ID3v2 magic bytes
    if (bytes.length > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const version = bytes[3];
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);

      const limit = Math.min(bytes.length, 10 + tagSize);
      let offset = 10;

      while (offset + 10 <= limit) {
        const frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        const frameSize =
          version === 4
            ? ((bytes[offset + 4] & 0x7f) << 21) |
              ((bytes[offset + 5] & 0x7f) << 14) |
              ((bytes[offset + 6] & 0x7f) << 7) |
              (bytes[offset + 7] & 0x7f)
            : view.getUint32(offset + 4, false);

        if (frameSize <= 0 || offset + 10 + frameSize > limit) break;
        const frameData = bytes.subarray(offset + 10, offset + 10 + frameSize);

        if (frameId === 'TIT2') {
          const val = decodeTextFrame(frameData);
          if (val) title = clampString(val, BLUEPRINT_LIMITS.TITLE_MAX);
        } else if (frameId === 'TPE1') {
          const val = decodeTextFrame(frameData);
          if (val) artist = clampString(val, BLUEPRINT_LIMITS.ARTIST_MAX);
        } else if (frameId === 'TALB') {
          const val = decodeTextFrame(frameData);
          if (val) album = clampString(val, BLUEPRINT_LIMITS.ALBUM_MAX);
        } else if (frameId === 'APIC' && !coverDataUrl) {
          coverDataUrl = decodeApicFrame(frameData);
        }

        offset += 10 + frameSize;
      }
    }
  } catch {
    // Graceful fallback to filename metadata
  }

  return {
    title,
    artist,
    album,
    format: fallback.format,
    coverDataUrl,
  };
}
