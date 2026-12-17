import { afterEach, describe, expect, it, vi } from "vitest";

import {
    mkdtemp,
    mkdir,
    readFile,
    readdir,
    rm,
    rename
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeFileStore } from "../src/file-storage/node-file-store.js";

vi.mock("node:fs/promises", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("node:fs/promises")>();

    return {
        ...actual,
        rename: vi.fn(actual.rename)
    };
});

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

    it("should preserve existing data when replacing file fails", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const filePath = join(directory, "database.sqlite");
        const store = new NodeFileStore(filePath);

        const originalData = new Uint8Array([1, 2, 3]);
        const newData = new Uint8Array([4, 5, 6]);

        await store.save(originalData);

        vi.mocked(rename).mockRejectedValueOnce(
            new Error("Simulated rename failure")
        );

        await expect(
            store.save(newData)
        ).rejects.toThrow("Simulated rename failure");

        const loaded = await store.load();

        expect(loaded).not.toBeNull();
        expect(Array.from(loaded!)).toEqual([1, 2, 3]);

        const files = await readdir(directory);

        expect(files).toEqual(["database.sqlite"]);
    });

    it("should continue saving after a failed save", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const filePath = join(
            directory,
            "database.sqlite"
        );

        const store = new NodeFileStore(filePath);

        await mkdir(filePath);

        await expect(
            store.save(new Uint8Array([1, 2, 3]))
        ).rejects.toThrow();

        await rm(filePath, {
            recursive: true,
            force: true
        });

        await store.save(new Uint8Array([4, 5, 6]));

        const loaded = await store.load();

        expect(loaded).not.toBeNull();
        expect(Array.from(loaded!)).toEqual([4, 5, 6]);
    });

    it("should process concurrent saves in order", async () => {
        directory = await mkdtemp(
            join(tmpdir(), "sephira-test-")
        );

        const store = new NodeFileStore(
            join(directory, "database.sqlite")
        );

        const firstData = new Uint8Array([1, 2, 3]);
        const secondData = new Uint8Array([4, 5, 6]);
        const thirdData = new Uint8Array([7, 8, 9]);

        await Promise.all([
            store.save(firstData),
            store.save(secondData),
            store.save(thirdData)
        ]);

        const loaded = await store.load();

        expect(loaded).not.toBeNull();
        expect(Array.from(loaded!)).toEqual([7, 8, 9]);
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