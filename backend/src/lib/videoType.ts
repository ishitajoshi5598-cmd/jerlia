export type AllowedVideoType = "mp4";

/**
 * Detect an MP4 container from the file bytes, never from the filename or the
 * client-supplied MIME type. MP4 files carry an "ftyp" box at offset 4.
 */
export function detectVideoType(buffer: Buffer): AllowedVideoType | null {
  if (buffer.length < 12) return null;
  if (buffer.subarray(4, 8).toString("ascii") !== "ftyp") return null;
  return "mp4";
}
