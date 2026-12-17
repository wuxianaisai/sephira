export interface SerializedDomainEvent {
    readonly eventId: string;
    readonly eventType: string;
    readonly aggregateId: string;
    readonly occurredAt: string;
    readonly version: number;
    readonly payload: Readonly<Record<string, unknown>>;
}
