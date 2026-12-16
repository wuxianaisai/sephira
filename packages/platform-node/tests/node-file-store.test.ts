import { afterEach, describe, expect, it } from "vitest";

import {
    mkdtemp,
    mkdir,
    readFile,
    readdir,
    rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeFileStore } from "../src/file-storage/node-file-store.js";

describe("NodeFileStore", () => {
    let directory: string | null = null;

    afterEach(async () => {
        if (directory) {
            await rm(directory, {
                recursive: true,
                force: true
            });

            directory = null;
        }
    });

    it("should return null when the file does not exist", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const store = new NodeFileStore(
            join(directory, "database.sqlite")
        );

        await expect(store.load()).resolves.toBeNull();
    });

    it("should save and load data", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const store = new NodeFileStore(
            join(directory, "nested", "database.sqlite")
        );

        const data = new Uint8Array([1, 2, 3, 4]);

        await store.save(data);

        const loaded = await store.load();

        expect(loaded).not.toBeNull();
        expect(Array.from(loaded!)).toEqual(Array.from(data));
    });

    it("should replace existing data", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const filePath = join(directory, "database.sqlite");
        const store = new NodeFileStore(filePath);

        await store.save(new Uint8Array([1, 2, 3]));
        await store.save(new Uint8Array([4, 5, 6]));

        const loaded = await store.load();

        expect(loaded).not.toBeNull();
        expect(Array.from(loaded!)).toEqual([4, 5, 6]);
    });

    it("should remove the temporary file when rename fails", async () => {
        directory = await mkdtemp(join(tmpdir(), "sephira-test-"));

        const filePath = join(directory, "database.sqlite");

        await mkdir(filePath);

        const store = new NodeFileStore(filePath);

        await expect(
            store.save(new Uint8Array([1, 2, 3]))
        ).rejects.toThrow();

        const files = await readdir(directory);

        expect(files).toEqual(["database.sqlite"]);
    });
});