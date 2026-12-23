import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";

export async function readLocalUtf8(
  path: string,
  byteLimit: number,
  label:
    | "API rule snapshot"
    | "knowledge snapshot"
    | "OHPM metadata capture"
    | "report JSON"
    | "catalog index"
    | "OHPM registry index",
) {
  let file;
  try {
    const flags =
      constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0);
    const pre = constants.O_NOFOLLOW === undefined ? await lstat(path) : null;
    if (pre && (pre.isSymbolicLink() || !pre.isFile())) throw new Error();
    file = await open(path, flags);
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > byteLimit) throw new Error();
    if (pre && (pre.dev !== stat.dev || pre.ino !== stat.ino))
      throw new Error();
    const bytes = Buffer.alloc(byteLimit + 1);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await file.read(
        bytes,
        length,
        bytes.length - length,
        null,
      );
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > byteLimit) throw new Error();
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes.subarray(0, length),
    );
  } catch {
    throw new Error(
      `Cannot read ${label}: expected a bounded regular UTF-8 file.`,
    );
  } finally {
    await file?.close();
  }
}
