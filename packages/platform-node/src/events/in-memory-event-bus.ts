import type {
    DomainEvent,
    EventBus,
    EventHandler
} from "@sephira/core";

export class InMemoryEventBus implements EventBus {
    private readonly handlers = new Map<
        string,
        Set<EventHandler<DomainEvent>>
    >();

    async publish(event: DomainEvent): Promise<void> {
        const handlers = this.handlers.get(event.eventType);

        if (!handlers || handlers.size === 0) {
            return;
        }

        const handlersSnapshot = [...handlers];
        const errors: unknown[] = [];

        for (const handler of handlersSnapshot) {
            try {
                await handler(event);
            } catch (error) {
                errors.push(error);
            }
        }

        if (errors.length > 0) {
            throw new AggregateError(
                errors,
                `One or more handlers failed while publishing "${event.eventType}"`
            );
        }
    }

    subscribe<T extends DomainEvent>(
        eventType: string,
        handler: EventHandler<T>
    ): () => void {
        let handlers = this.handlers.get(eventType);

        if (!handlers) {
            handlers = new Set<EventHandler<DomainEvent>>();
            this.handlers.set(eventType, handlers);
        }

        const typedHandler = handler as EventHandler<DomainEvent>;

        handlers.add(typedHandler);

        return () => {
            const currentHandlers = this.handlers.get(eventType);

            if (!currentHandlers) {
                return;
            }

            currentHandlers.delete(typedHandler);

            if (currentHandlers.size === 0) {
                this.handlers.delete(eventType);
            }
        };
    }
}
