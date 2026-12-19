import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from "vitest";

import {
    FocusSession,
    toEntityId
} from "@sephira/core";
import type { EntityId } from "@sephira/core";

import { SqliteDatabase } from "../src/database/sqlite-database.js";
import { MigrationRunner } from "../src/migrations/migration-runner.js";
import { defaultMigrations } from "../src/migrations/index.js";
import {
    SqliteFocusSessionRepository
} from "../src/repositories/sqlite-focus-session-repository.js";

describe("SqliteFocusSessionRepository", () => {
    let database: SqliteDatabase;
    let repository: SqliteFocusSessionRepository;

    const taskId = toEntityId("task-1");
    const secondTaskId = toEntityId("task-2");

    const startedAt = new Date("2026-12-19T10:00:00.000Z");
    const endedAt = new Date("2026-12-19T10:25:00.000Z");

    function createSession(
        id: string,
        options: {
            taskId?: EntityId | null;
            startedAt?: Date;
            endedAt?: Date;
            durationSeconds?: number;
        } = {}
    ): FocusSession {
        const sessionStartedAt = options.startedAt ?? startedAt;
        const sessionEndedAt = options.endedAt ?? endedAt;

        return new FocusSession({
            id: toEntityId(id),
            taskId: options.taskId === undefined
                ? taskId
                : options.taskId,
            startedAt: sessionStartedAt,
            endedAt: sessionEndedAt,
            durationSeconds: options.durationSeconds ?? 1500
        });
    }

    function insertTask(id: EntityId): void {
        database.connection.run(
            `INSERT INTO entities (
                id,
                type,
                data,
                created_at,
                updated_at
            ) VALUES (?, ?, ?, ?, ?)`,
            [
                id,
                "task",
                "{}",
                startedAt.toISOString(),
                startedAt.toISOString()
            ]
        );
    }

    beforeEach(async () => {
        database = new SqliteDatabase();
        await database.initialize();

        new MigrationRunner(
            database.connection,
            defaultMigrations
        ).run();

        repository = new SqliteFocusSessionRepository(
            database.connection
        );

        insertTask(taskId);
        insertTask(secondTaskId);
    });

    afterEach(() => {
        database.close();
    });

    it("should save and restore a focus session", async () => {
        const session = createSession("session-1");

        await repository.save(session);

        const restored = await repository.findById(session.id);

        expect(restored).toBeInstanceOf(FocusSession);
        expect(restored?.id).toBe(session.id);
        expect(restored?.taskId).toBe(taskId);
        expect(restored?.startedAt).toEqual(startedAt);
        expect(restored?.endedAt).toEqual(endedAt);
        expect(restored?.durationSeconds).toBe(1500);
    });

    it("should return null for a missing session", async () => {
        const result = await repository.findById(
            toEntityId("missing-session")
        );

        expect(result).toBeNull();
    });

    it("should return all sessions ordered by newest first", async () => {
        const older = createSession("session-1", {
            startedAt: new Date("2026-12-19T09:00:00.000Z"),
            endedAt: new Date("2026-12-19T09:25:00.000Z")
        });

        const newer = createSession("session-2", {
            startedAt: new Date("2026-12-19T11:00:00.000Z"),
            endedAt: new Date("2026-12-19T11:25:00.000Z")
        });

        await repository.save(older);
        await repository.save(newer);

        const sessions = await repository.findAll();

        expect(sessions).toHaveLength(2);
        expect(sessions.map(session => session.id)).toEqual([
            newer.id,
            older.id
        ]);
    });

    it("should return an empty array when there are no sessions", async () => {
        expect(await repository.findAll()).toEqual([]);
    });

    it("should filter sessions by task ID", async () => {
        const first = createSession("session-1", {
            taskId
        });

        const second = createSession("session-2", {
            taskId: secondTaskId
        });

        await repository.save(first);
        await repository.save(second);

        const sessions = await repository.findByTaskId(taskId);

        expect(sessions).toHaveLength(1);
        expect(sessions[0]?.id).toBe(first.id);
    });

    it("should return an empty array for a task without sessions", async () => {
        const sessions = await repository.findByTaskId(secondTaskId);

        expect(sessions).toEqual([]);
    });

    it("should save a session without a task", async () => {
        const session = createSession("session-without-task", {
            taskId: null
        });

        await repository.save(session);

        const restored = await repository.findById(session.id);

        expect(restored).not.toBeNull();
        expect(restored?.taskId).toBeNull();
    });

    it("should update an existing session", async () => {
        const original = createSession("session-1");

        await repository.save(original);

        const updated = createSession("session-1", {
            taskId: secondTaskId,
            durationSeconds: 1800,
            startedAt: new Date("2026-12-19T12:00:00.000Z"),
            endedAt: new Date("2026-12-19T12:30:00.000Z")
        });

        await repository.save(updated);

        const restored = await repository.findById(updated.id);

        expect(restored?.taskId).toBe(secondTaskId);
        expect(restored?.durationSeconds).toBe(1800);
        expect(restored?.startedAt).toEqual(updated.startedAt);
        expect(restored?.endedAt).toEqual(updated.endedAt);
        expect(await repository.findAll()).toHaveLength(1);
    });

    it("should reject a session with a missing task", async () => {
        const session = createSession("session-invalid", {
            taskId: toEntityId("missing-task")
        });

        await expect(
            repository.save(session)
        ).rejects.toThrow();
    });

    it("should delete a session", async () => {
        const session = createSession("session-1");

        await repository.save(session);
        await repository.delete(session.id);

        expect(await repository.findById(session.id)).toBeNull();
        expect(await repository.findAll()).toHaveLength(0);
    });

    it("should preserve a session when its task is deleted", async () => {
        const session = createSession("session-1");

        await repository.save(session);

        database.connection.run(
            "DELETE FROM entities WHERE id = ?",
            [taskId]
        );

        const restored = await repository.findById(session.id);

        expect(restored).not.toBeNull();
        expect(restored?.id).toBe(session.id);
        expect(restored?.taskId).toBeNull();
        expect(restored?.durationSeconds).toBe(1500);
    });
});
