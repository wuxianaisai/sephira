import {
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    ListFocusSessions
} from "../src/application/use-cases/list-focus-sessions.js";

import type {
    FocusSessionRepository
} from "../src/application/ports/focus-session-repository.js";

import {
    FocusSession
} from "../src/domain/entities/focus-session.js";

import {
    toEntityId
} from "../src/shared/identity.js";

describe("ListFocusSessions", () => {
    const sessions = [
        new FocusSession({
            id: toEntityId("session-1"),
            startedAt: new Date("2026-12-19T10:00:00.000Z"),
            endedAt: new Date("2026-12-19T10:25:00.000Z"),
            durationSeconds: 1500
        }),
        new FocusSession({
            id: toEntityId("session-2"),
            startedAt: new Date("2026-12-19T11:00:00.000Z"),
            endedAt: new Date("2026-12-19T11:25:00.000Z"),
            durationSeconds: 1500
        })
    ];

    it("should return all focus sessions", async () => {
        const repository = {
            findAll: vi.fn().mockResolvedValue(sessions)
        } as unknown as FocusSessionRepository;

        const useCase = new ListFocusSessions(repository);

        const result = await useCase.execute();

        expect(result).toEqual(sessions);
        expect(repository.findAll).toHaveBeenCalledOnce();
    });

    it("should return an empty array when there are no sessions", async () => {
        const repository = {
            findAll: vi.fn().mockResolvedValue([])
        } as unknown as FocusSessionRepository;

        const useCase = new ListFocusSessions(repository);

        const result = await useCase.execute();

        expect(result).toEqual([]);
    });
});
