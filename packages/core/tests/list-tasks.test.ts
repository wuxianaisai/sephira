import { describe, it, expect, vi } from "vitest";
import { ListTasks } from "../src/application/use-cases/list-tasks.js";
import { Task } from "../src/domain/entities/task.js";
import type { Repository } from "../src/application/ports/repository.js";
import type { EntityId } from "../src/shared/identity.js";

describe("ListTasks", () => {
  it("should return all tasks", async () => {
    const tasks = [
      new Task({
        id: "01912345-6789-7abc-8def-0123456789ab" as EntityId,
        title: "First task",
        createdAt: new Date(),
        updatedAt: new Date()
      }),
      new Task({
        id: "01912345-6789-7abc-8def-0123456789ac" as EntityId,
        title: "Second task",
        createdAt: new Date(),
        updatedAt: new Date()
      })
    ];

    const repository = {
      findAll: vi.fn().mockResolvedValue(tasks)
    } as unknown as Repository<Task>;

    const useCase = new ListTasks(repository);

    const result = await useCase.execute();

    expect(result).toEqual(tasks);
    expect(repository.findAll).toHaveBeenCalledOnce();
  });

  it("should return an empty array when there are no tasks", async () => {
    const repository = {
      findAll: vi.fn().mockResolvedValue([])
    } as unknown as Repository<Task>;

    const useCase = new ListTasks(repository);

    const result = await useCase.execute();

    expect(result).toEqual([]);
  });
});