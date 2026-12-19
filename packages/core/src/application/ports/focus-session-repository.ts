import type { FocusSession } from "../../domain/entities/focus-session.js";
import type { EntityId } from "../../shared/identity.js";

export interface FocusSessionRepository {
    findById(id: EntityId): Promise<FocusSession | null>;

    findAll(): Promise<readonly FocusSession[]>;

    findByTaskId(taskId: EntityId): Promise<readonly FocusSession[]>;

    save(session: FocusSession): Promise<void>;

    delete(id: EntityId): Promise<void>;
}
