
import type { EntityId } from "../../shared/identity.js";

export type EntityType =
  | "task"
  | "project"
  | "note"
  | "goal"
  | "habit"
  | "skill"
  | "event"
  | "custom";

export interface EntityProps {
  readonly id: EntityId;
  readonly type: EntityType;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export abstract class Entity {
  protected constructor(
    private readonly props: EntityProps
  ) {}

  get id(): EntityId {
    return this.props.id;
  }

  get type(): EntityType {
    return this.props.type;
  }

  get createdAt(): Date {
    return new Date(this.props.createdAt.getTime());
  }

  get updatedAt(): Date {
    return new Date(this.props.updatedAt.getTime());
  }
}
