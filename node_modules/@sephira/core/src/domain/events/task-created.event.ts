import {
  DomainEvent,
  type DomainEventProps
} from "./domain-event.js";

interface TaskCreatedProps extends DomainEventProps {
  readonly title: string;
}

export class TaskCreatedEvent extends DomainEvent {
  readonly eventType = "task.created";

  readonly title: string;

  constructor(props: TaskCreatedProps) {
    super(props);
    this.title = props.title;
  }
}
