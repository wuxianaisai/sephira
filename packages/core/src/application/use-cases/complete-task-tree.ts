import type { Clock } from "../../shared/clock.js";
import type {
    EntityId,
    IdGenerator
} from "../../shared/identity.js";

import { NotFoundError } from "../../shared/errors.js";

import { Task } from "../../domain/entities/task.js";
import { TaskUpdatedEvent } from "../../domain/events/task-updated.event.js";
import { serializeDomainEvent } from "../../domain/events/domain-event-serializer.js";

import type { Repository } from "../ports/repository.js";
import type { RelationRepository } from "../ports/relation-repository.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { OutboxRepository } from "../ports/outbox-repository.js";

export const TASK_SUBTASK_RELATION_TYPE = "task_subtask";

export interface CompleteTaskTreeInput {
    id: EntityId;
}

export class CompleteTaskTree {
    constructor(
        private readonly taskRepository: Repository<Task>,
        private readonly relationRepository: RelationRepository,
        private readonly unitOfWork: UnitOfWork,
        private readonly clock: Clock,
        private readonly idGenerator?: IdGenerator,
        private readonly outboxRepository?: OutboxRepository
    ) { }

    async execute(input: CompleteTaskTreeInput): Promise<Task[]> {
        if (this.outboxRepository && !this.idGenerator) {
            throw new Error(
                "IdGenerator is required when OutboxRepository is configured"
            );
        }

        return this.unitOfWork.execute(async () => {
            const tasks = await this.taskRepository.findAll();

            const taskById = new Map(
                tasks.map((task) => [task.id, task])
            );

            const rootTask = taskById.get(input.id);

            if (!rootTask) {
                throw new NotFoundError("Task not found", input.id);
            }

            const relations = await this.relationRepository.findByType(
                TASK_SUBTASK_RELATION_TYPE
            );

            const childrenByParent = new Map<EntityId, EntityId[]>();

            for (const relation of relations) {
                const children = childrenByParent.get(relation.sourceId) ?? [];

                children.push(relation.targetId);

                childrenByParent.set(relation.sourceId, children);
            }

            const descendants: Task[] = [];
            const visited = new Set<EntityId>([rootTask.id]);
            const queue: EntityId[] = [rootTask.id];

            while (queue.length > 0) {
                const parentId = queue.shift()!;

                const childIds = childrenByParent.get(parentId) ?? [];

                for (const childId of childIds) {
                    if (visited.has(childId)) {
                        continue;
                    }

                    visited.add(childId);

                    const childTask = taskById.get(childId);

                    if (!childTask) {
                        continue;
                    }

                    descendants.push(childTask);
                    queue.push(childTask.id);
                }
            }

            const taskTree = [rootTask, ...descendants];
            const tasksToComplete = taskTree.filter(
                (task) => task.status !== "completed"
            );

            if (tasksToComplete.length === 0) {
                return [];
            }

            const now = this.clock.now();
            const updatedTasks: Task[] = [];

            for (const task of tasksToComplete) {
                const updatedTask = task.changeStatus("completed", now);

                await this.taskRepository.save(updatedTask);

                if (this.outboxRepository) {
                    const event = new TaskUpdatedEvent({
                        eventId: this.idGenerator!.generate(),
                        aggregateId: updatedTask.id,
                        occurredAt: updatedTask.updatedAt,
                        title: updatedTask.title,
                        description: updatedTask.description,
                        status: updatedTask.status,
                        priority: updatedTask.priority,
                        dueDate: updatedTask.dueDate,
                        estimatedDurationSeconds:
                            updatedTask.estimatedDurationSeconds
                    });

                    await this.outboxRepository.enqueue(
                        serializeDomainEvent(event)
                    );
                }

                updatedTasks.push(updatedTask);
            }

            return updatedTasks;
        });
    }
}