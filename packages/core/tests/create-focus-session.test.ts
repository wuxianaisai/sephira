import {
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    CreateFocusSession
} from "../src/application/use-cases/create-focus-session.js";

import type {
    FocusSessionRepository
} from "../src/application/ports/focus-session-repository.js";

import type {
    Repository
} from "../src/application/ports/repository.js";

import type {
    UnitOfWork
} from "../src/application/ports/unit-of-work.js";

import {
    FocusSession
} from "../src/domain/entities/focus-session.js";

import {
    Task
} from "../src/domain/entities/task.js";

import {
    FixedClock
} from "../src/shared/clock.js";

import {
    NotFoundError,
    ValidationError
} from "../src/shared/errors.js";

import {
    toEntityId
} from "../src/shared/identity.js";

describe("CreateFocusSession", () => {
    const now = new Date("2026-12-19T10:25:00.000Z");
    const startedAt = new Date("2026-12-19T10:00:00.000Z");
    const endedAt = now;

    const taskId = toEntityId("task-1");

    function createTask(): Task {
        return new Task({
            id: taskId,
            title: "Test task",
            createdAt: startedAt,
            updatedAt: startedAt
        });
    }

    function setup() {
        const sessions = new Map<string, FocusSession>();

        const focusSessionRepository = {
            findById: vi.fn(async (id: string) => {
                return sessions.get(id) ?? null;
            }),

            findAll: vi.fn(async () => [...sessions.values()]),

            findByTaskId: vi.fn(async (id: string) => {
                return [...sessions.values()].filter(
                    session => session.taskId === id
                );
            }),

            save: vi.fn(async (session: FocusSession) => {
                sessions.set(session.id, session);
            }),

            delete: vi.fn(async (id: string) => {
                sessions.delete(id);
            })
        } satisfies FocusSessionRepository;

        const taskRepository = {
            findById: vi.fn(async (id: string) => {
                return id === taskId ? createTask() : null;
            })
        } as unknown as Repository<Task>;

        const unitOfWork: UnitOfWork = {
            execute: vi.fn(async operation => operation())
        };

        const idGenerator = {
            generate: vi.fn(() => toEntityId("session-1"))
        };

        const clock = new FixedClock(now);

        const useCase = new CreateFocusSession(
            focusSessionRepository,
            taskRepository,
            unitOfWork,
            idGenerator,
            clock
        );

        return {
            useCase,
            sessions,
            focusSessionRepository,
            taskRepository,
            unitOfWork,
            idGenerator
        };
    }

    it("should create a focus session", async () => {
        const { useCase } = setup();

        const session = await useCase.execute({
            taskId,
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(session).toBeInstanceOf(FocusSession);
        expect(session.id).toBe("session-1");
        expect(session.taskId).toBe(taskId);
        expect(session.durationSeconds).toBe(1500);
        expect(session.startedAt).toEqual(startedAt);
        expect(session.endedAt).toEqual(endedAt);
    });

    it("should generate an ID", async () => {
        const { useCase, idGenerator } = setup();

        await useCase.execute({
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(idGenerator.generate).toHaveBeenCalledOnce();
    });

    it("should save the session inside a unit of work", async () => {
        const {
            useCase,
            sessions,
            unitOfWork
        } = setup();

        const session = await useCase.execute({
            taskId,
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(unitOfWork.execute).toHaveBeenCalledOnce();
        expect(sessions.get(session.id)).toBe(session);
    });

    it("should verify that the task exists", async () => {
        const {
            useCase,
            taskRepository
        } = setup();

        await useCase.execute({
            taskId,
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(taskRepository.findById).toHaveBeenCalledWith(taskId);
    });

    it("should reject a missing task", async () => {
        const {
            useCase,
            sessions
        } = setup();

        await expect(
            useCase.execute({
                taskId: toEntityId("missing-task"),
                startedAt,
                endedAt,
                durationSeconds: 1500
            })
        ).rejects.toThrow(NotFoundError);

        expect(sessions.size).toBe(0);
    });

    it("should allow a session without a task", async () => {
        const {
            useCase,
            taskRepository
        } = setup();

        const session = await useCase.execute({
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(session.taskId).toBeNull();
        expect(taskRepository.findById).not.toHaveBeenCalled();
    });

    it("should reject an invalid duration", async () => {
        const { useCase } = setup();

        await expect(
            useCase.execute({
                startedAt,
                endedAt,
                durationSeconds: 0
            })
        ).rejects.toThrow(ValidationError);
    });

    it("should reject an end date before the start date", async () => {
        const { useCase } = setup();

        await expect(
            useCase.execute({
                startedAt: endedAt,
                endedAt: startedAt,
                durationSeconds: 100
            })
        ).rejects.toThrow(ValidationError);
    });

    it("should not save a session when saving fails", async () => {
        const {
            useCase,
            focusSessionRepository
        } = setup();

        vi.mocked(
            focusSessionRepository.save
        ).mockRejectedValue(
            new Error("Database error")
        );

        await expect(
            useCase.execute({
                taskId,
                startedAt,
                endedAt,
                durationSeconds: 1500
            })
        ).rejects.toThrow("Database error");
    });
});
