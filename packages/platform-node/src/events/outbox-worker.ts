import type { OutboxDispatcher } from "./outbox-dispatcher.js";

export interface OutboxWorkerOptions {
    readonly intervalMs?: number;
}

const DEFAULT_INTERVAL_MS = 5_000;

export class OutboxWorker {
    private readonly intervalMs: number;

    private running = false;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private dispatchPromise: Promise<void> | null = null;
    private lastError: unknown = null;

    constructor(
        private readonly dispatcher: OutboxDispatcher,
        options: OutboxWorkerOptions = {}
    ) {
        this.intervalMs =
            options.intervalMs ?? DEFAULT_INTERVAL_MS;

        if (
            !Number.isFinite(this.intervalMs) ||
            this.intervalMs <= 0
        ) {
            throw new Error(
                "Outbox worker intervalMs must be positive"
            );
        }
    }

    get isRunning(): boolean {
        return this.running;
    }

    get lastDispatchError(): unknown {
        return this.lastError;
    }

    start(): void {
        if (this.running) {
            throw new Error("Outbox worker is already running");
        }

        this.running = true;

        void this.runCycle();
    }

    async stop(): Promise<void> {
        if (!this.running && !this.dispatchPromise) {
            return;
        }

        this.running = false;

        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }

        if (this.dispatchPromise) {
            await this.dispatchPromise;
        }
    }

    private async runCycle(): Promise<void> {
        if (!this.running || this.dispatchPromise) {
            return;
        }

        this.dispatchPromise = this.dispatch();

        try {
            await this.dispatchPromise;
        } finally {
            this.dispatchPromise = null;

            if (this.running) {
                this.timer = setTimeout(() => {
                    this.timer = null;
                    void this.runCycle();
                }, this.intervalMs);
            }
        }
    }

    private async dispatch(): Promise<void> {
        try {
            await this.dispatcher.dispatchPending();
            this.lastError = null;
        } catch (error) {
            this.lastError = error;
        }
    }
}