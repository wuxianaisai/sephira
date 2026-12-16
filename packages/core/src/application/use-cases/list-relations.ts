import type { Relation } from "../../domain/entities/relation.js";
import type {
    RelationRepository,
    RelationFilters
} from "../ports/relation-repository.js";

export interface ListRelationsInput extends RelationFilters { }

export class ListRelations {
    constructor(
        private readonly relationRepository: RelationRepository
    ) { }

    async execute(
        input: ListRelationsInput = {}
    ): Promise<readonly Relation[]> {
        return this.relationRepository.findMatching(input);
    }
}