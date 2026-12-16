
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeleteRelation } from "../src/application/use-cases/delete-relation.js";
import type { RelationRepository } from "../src/application/ports/relation-repository.js";
import type { UnitOfWork } from "../src/application/ports/unit-of-work.js";
import { Relation } from "../src/domain/entities/relation.js";
import { NotFoundError } from "../src/shared/errors.js";
import { toEntityId } from "../src/shared/identity.js";

describe("DeleteRelation", () => {
    const relationId = toEntityId("relation-1");
    const sourceId = toEntityId("entity-1");
    const targetId = toEntityId("entity-2");

    const relation = new Relation({
        id: relationId,
        sourceId,
        targetId,
        type: "depends_on",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    let foundRelation: Relation | null;
    let relationRepository: RelationRepository;
    let unitOfWork: UnitOfWork;
    let useCase: DeleteRelation;

    beforeEach(() => {
        foundRelation = relation;

        relationRepository = {
            findById: vi.fn(async () => foundRelation),
            findAll: vi.fn(async () => []),
            findBySourceId: vi.fn(async () => []),
            findByTargetId: vi.fn(async () => []),
            findByEntityId: vi.fn(async () => []),
            findByType: vi.fn(async () => []),
            save: vi.fn(async () => { }),
            delete: vi.fn(async () => { }),
            deleteByEntityId: vi.fn(async () => { }),
            exists: vi.fn(async () => false),
        };

        unitOfWork = {
            execute: vi.fn(async (operation) => operation()),
        };

        useCase = new DeleteRelation(relationRepository, unitOfWork);
    });

    it("should delete an existing relation", async () => {
        await useCase.execute({ id: relationId });

        expect(relationRepository.findById).toHaveBeenCalledWith(relationId);
        expect(relationRepository.delete).toHaveBeenCalledWith(relationId);
    });

    it("should execute deletion inside a unit of work", async () => {
        await useCase.execute({ id: relationId });

        expect(unitOfWork.execute).toHaveBeenCalledTimes(1);
    });

    it("should throw NotFoundError when relation does not exist", async () => {
        foundRelation = null;

        await expect(
            useCase.execute({ id: relationId })
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(relationRepository.delete).not.toHaveBeenCalled();
    });
});
