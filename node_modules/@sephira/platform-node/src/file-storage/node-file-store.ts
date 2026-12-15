
import {
  mkdir,
  readFile,
  rename,
  rm,
  writeFile
} from "node:fs/promises";

import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export class NodeFileStore {
  constructor(private readonly filePath: string) {}

  async load(): Promise<Uint8Array | null> {
    try {
      return await readFile(this.filePath);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return null;
      }

      throw error;
    }
  }

  async save(data: Uint8Array): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });

    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;

    try {
      await writeFile(temporaryPath, data);
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }
  }
}
