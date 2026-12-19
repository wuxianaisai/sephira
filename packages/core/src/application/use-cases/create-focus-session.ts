import { FocusSession } from "../../domain/entities/focus-session.js";
import { Task } from "../../domain/entities/task.js";

import { NotFoundError } from "../../shared/errors.js";
import type { Clock } from "../../shared/clock.js";
import type { EntityId, IdGenerator } from "../../shared/identity.js";

import type { Repository } from "../ports/repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { FocusSessionRepository } from "../ports/focus-session-repository.js";

export interface CreateFocusSessionInput {
    taskId?: EntityId | null;
    startedAt: Date;
    endedAt: Date;
    durationSeconds: number;
}

export class CreateFocusSession {
    constructor(
        private readonly focusSessionRepository: FocusSessionRepository,
        private readonly taskRepository: Repository<Task>,
        private readonly unitOfWork: UnitOfWork,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock
    ) { }

    async execute(
        input: CreateFocusSessionInput
    ): Promise<FocusSession> {
        const session = new FocusSession({
            id: this.idGenerator.generate(),
            taskId: input.taskId,
            startedAt: input.startedAt,
            endedAt: input.endedAt,
            durationSeconds: input.durationSeconds
        });

        await this.unitOfWork.execute(async () => {
            if (session.taskId !== null) {
                const task = await this.taskRepository.findById(
                    session.taskId
                );

                if (!task) {
                    throw new NotFoundError(
                        "Task",
                        session.taskId
                    );
                }
            }

            await this.focusSessionRepository.save(session);
        });

        // Clock is injected to keep the application dependencies
        // consistent with other use cases. Session timestamps are
        // supplied by the timer that measures the actual focus period.
        this.clock.now();

        return session;
    }
}
