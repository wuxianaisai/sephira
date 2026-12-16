import type { EntityId } from "../../shared/identity.js";
import { ValidationError } from "../../shared/errors.js";
import { assertNonEmptyString } from "../../shared/validation.js";

export interface RelationProps {
    id: EntityId;
    sourceId: EntityId;
    targetId: EntityId;
    type: string;
    createdAt: Date;
}

export class Relation {
    readonly id: EntityId;
    readonly sourceId: EntityId;
    readonly targetId: EntityId;
    readonly type: string;
    readonly createdAt: Date;

    constructor(props: RelationProps) {
        if (props.sourceId === props.targetId) {
            throw new ValidationError(
                "An entity cannot be related to itself"
            );
        }

        assertNonEmptyString(props.type, "Relation type");

        if (!(props.createdAt instanceof Date) ||
            Number.isNaN(props.createdAt.getTime())) {
            throw new ValidationError("Invalid relation creation date");
        }

        this.id = props.id;
        this.sourceId = props.sourceId;
        this.targetId = props.targetId;
        this.type = props.type.trim();
        this.createdAt = new Date(props.createdAt);
    }
}