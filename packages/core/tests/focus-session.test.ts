import { describe, expect, it } from "vitest";
import {
    FocusSession,
    toEntityId,
    ValidationError
} from "../src/index.js";

describe("FocusSession", () => {
    const startedAt = new Date("2026-12-19T10:00:00.000Z");
    const endedAt = new Date("2026-12-19T10:25:00.000Z");

    it("should create a focus session", () => {
        const session = new FocusSession({
            id: toEntityId("session-1"),
            taskId: toEntityId("task-1"),
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(session.id).toBe("session-1");
        expect(session.taskId).toBe("task-1");
        expect(session.durationSeconds).toBe(1500);
        expect(session.startedAt).toEqual(startedAt);
        expect(session.endedAt).toEqual(endedAt);
    });

    it("should allow a session without a task", () => {
        const session = new FocusSession({
            id: toEntityId("session-2"),
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        expect(session.taskId).toBeNull();
    });

    it("should reject zero duration", () => {
        expect(() => new FocusSession({
            id: toEntityId("session-3"),
            startedAt,
            endedAt,
            durationSeconds: 0
        })).toThrow(ValidationError);
    });

    it("should reject negative duration", () => {
        expect(() => new FocusSession({
            id: toEntityId("session-4"),
            startedAt,
            endedAt,
            durationSeconds: -10
        })).toThrow(ValidationError);
    });

    it("should reject fractional duration", () => {
        expect(() => new FocusSession({
            id: toEntityId("session-5"),
            startedAt,
            endedAt,
            durationSeconds: 10.5
        })).toThrow(ValidationError);
    });

    it("should reject an end date before the start date", () => {
        expect(() => new FocusSession({
            id: toEntityId("session-6"),
            startedAt: endedAt,
            endedAt: startedAt,
            durationSeconds: 100
        })).toThrow(ValidationError);
    });

    it("should reject invalid dates", () => {
        expect(() => new FocusSession({
            id: toEntityId("session-7"),
            startedAt: new Date("invalid"),
            endedAt,
            durationSeconds: 100
        })).toThrow(ValidationError);
    });

    it("should protect its dates from external mutation", () => {
        const session = new FocusSession({
            id: toEntityId("session-8"),
            startedAt,
            endedAt,
            durationSeconds: 1500
        });

        session.startedAt.setFullYear(2000);

        expect(session.startedAt).toEqual(startedAt);
    });
});
