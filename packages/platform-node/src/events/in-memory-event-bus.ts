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

        if (!handlers) {
            return;
        }

        for (const handler of [...handlers]) {
            await handler(event);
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
