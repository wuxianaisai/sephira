import { randomFillSync } from "node:crypto";
import type { RandomSource } from "@sephira/core";

export class NodeRandomSource implements RandomSource {
  getRandomBytes(length: number): Uint8Array {
    if (!Number.isSafeInteger(length) || length <= 0) {
      throw new Error("Length must be a positive integer");
    }

    const bytes = new Uint8Array(length);

    randomFillSync(bytes);

    return bytes;
  }
}