import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { SqliteUnitOfWork } from "../src/transactions/sqlite-unit-of-work.js";

describe("SqliteUnitOfWork persistence", () => {
    let database: SqliteDatabase;

    beforeEach(async () => {
        database = new SqliteDatabase();
        await database.initialize();

        database.connection.run(`
      CREATE TABLE test_items (
        id TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    });

    afterEach(() => {
        database.close();
    });

    it("calls onCommit after a successful transaction", async () => {
        const onCommit = vi.fn(async () => {
            const result = database.connection.exec(
                "SELECT value FROM test_items WHERE id = '1'"
            );

            expect(result[0]?.values[0]?.[0]).toBe("saved");
        });

        const unitOfWork = new SqliteUnitOfWork(
            database.connection,
            onCommit
        );

        await unitOfWork.execute(async () => {
            database.connection.run(
                "INSERT INTO test_items (id, value) VALUES ('1', 'saved')"
            );
        });

        expect(onCommit).toHaveBeenCalledOnce();
    });

    it("does not call onCommit after a rollback", async () => {
        const onCommit = vi.fn(async () => { });

        const unitOfWork = new SqliteUnitOfWork(
            database.connection,
            onCommit
        );

        await expect(
            unitOfWork.execute(async () => {
                database.connection.run(
                    "INSERT INTO test_items (id, value) VALUES ('1', 'temporary')"
                );

                throw new Error("Transaction failed");
            })
        ).rejects.toThrow("Transaction failed");

        expect(onCommit).not.toHaveBeenCalled();

        const result = database.connection.exec(
            "SELECT * FROM test_items"
        );

        expect(result).toHaveLength(0);
    });

    it("keeps committed data when onCommit fails", async () => {
        const onCommit = vi.fn(async () => {
            throw new Error("Save failed");
        });

        const unitOfWork = new SqliteUnitOfWork(
            database.connection,
            onCommit
        );

        await expect(
            unitOfWork.execute(async () => {
                database.connection.run(
                    "INSERT INTO test_items (id, value) VALUES ('1', 'committed')"
                );
            })
        ).rejects.toThrow("Save failed");

        const result = database.connection.exec(
            "SELECT value FROM test_items WHERE id = '1'"
        );

        expect(result[0]?.values[0]?.[0]).toBe("committed");
        expect(onCommit).toHaveBeenCalledOnce();
    });
});
