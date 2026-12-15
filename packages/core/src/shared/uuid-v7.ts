import type { Clock } from "./clock.js";
import {
  toEntityId,
  type EntityId,
  type IdGenerator
} from "./identity.js";
import type { RandomSource } from "./random.js";

export class UuidV7Generator implements IdGenerator {
  constructor(
    private readonly clock: Clock,
    private readonly random: RandomSource
  ) {}

  generate(): EntityId {
    const bytes = this.random.getRandomBytes(16);

    if (bytes.length !== 16) {
      throw new Error("Random source must return exactly 16 bytes");
    }

    const timestamp = this.clock.now().getTime();

    if (
      !Number.isSafeInteger(timestamp) ||
      timestamp < 0 ||
      timestamp > 0xffffffffffff
    ) {
      throw new Error("Invalid UUID timestamp");
    }

    const time = BigInt(timestamp);

    bytes[0] = Number((time >> 40n) & 0xffn);
    bytes[1] = Number((time >> 32n) & 0xffn);
    bytes[2] = Number((time >> 24n) & 0xffn);
    bytes[3] = Number((time >> 16n) & 0xffn);
    bytes[4] = Number((time >> 8n) & 0xffn);
    bytes[5] = Number(time & 0xffn);

    const byte6 = bytes[6];
    const byte8 = bytes[8];

    if (byte6 === undefined || byte8 === undefined) {
      throw new Error("Invalid random byte array");
    }

    bytes[6] = (byte6 & 0x0f) | 0x70;
    bytes[8] = (byte8 & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");

    return toEntityId(
      `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    );
  }
}
