import {
    SystemClock
} from "@sephira/core";

import type { EventBus } from "@sephira/core";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

import { OutboxDispatcher } from "../events/outbox-dispatcher.js";
import { OutboxWorker } from "../events/outbox-worker.js";

import { createSephiraApplication } from "./create-sephira-application.js";

export class SephiraApplicationLifecycle {
    private applicationInstance:
        ReturnType<typeof createSephiraApplication> | null = null;

    private outboxWorker: OutboxWorker | null = null;

    private startingPromise: Promise<void> | null = null;
    private stoppingPromise: Promise<void> | null = null;

    constructor(
        private readonly databaseManager: NodeSqliteDatabaseManager,
        private readonly eventBus?: EventBus,
        private readonly outboxPollingIntervalMs = 5_000
    ) {
        if (
            !Number.isFinite(outboxPollingIntervalMs) ||
            outboxPollingIntervalMs <= 0
        ) {
            throw new Error(
                "Outbox polling interval must be positive"
            );
        }
    }

    get application(): ReturnType<typeof createSephiraApplication> {
        if (!this.applicationInstance) {
            throw new Error("Application has not been started");
        }

        return this.applicationInstance;
    }

    async start(): Promise<void> {
        if (this.stoppingPromise) {
            throw new Error("Application is shutting down");
        }

        if (this.applicationInstance) {
            throw new Error("Application is already started");
        }

        if (this.startingPromise) {
            return this.startingPromise;
        }

        this.startingPromise = this.startApplication();

        try {
            await this.startingPromise;
        } finally {
            this.startingPromise = null;
        }
    }

    private async startApplication(): Promise<void> {
        await this.databaseManager.initialize();

        try {
            const application = createSephiraApplication(
                this.databaseManager,
                this.eventBus
            );

            const dispatcher = new OutboxDispatcher(
                this.databaseManager.outboxRepository,
                application.eventBus,
                new SystemClock()
            );

            const worker = new OutboxWorker(
                dispatcher,
                {
                    intervalMs: this.outboxPollingIntervalMs
                }
            );

            this.applicationInstance = application;
            this.outboxWorker = worker;

            worker.start();
        } catch (error) {
            this.applicationInstance = null;
            this.outboxWorker = null;

            await this.databaseManager.close();

            throw error;
        }
    }

    async stop(): Promise<void> {
        if (this.startingPromise) {
            await this.startingPromise;
        }

        if (this.stoppingPromise) {
            return this.stoppingPromise;
        }

        if (!this.applicationInstance) {
            return;
        }

        this.stoppingPromise = this.stopApplication();

        try {
            await this.stoppingPromise;
        } finally {
            this.stoppingPromise = null;
        }
    }

    private async stopApplication(): Promise<void> {
        try {
            if (this.outboxWorker) {
                await this.outboxWorker.stop();
            }
        } finally {
            try {
                await this.databaseManager.close();
            } finally {
                this.outboxWorker = null;
                this.applicationInstance = null;
            }
        }
    }
}