import type { EventBus } from "@sephira/core";

import { NodeSqliteDatabaseManager } from "../database/node-sqlite-database-manager.js";

import { createSephiraApplication } from "./create-sephira-application.js";

export class SephiraApplicationLifecycle {
    private applicationInstance:
        ReturnType<typeof createSephiraApplication> | null = null;

    private startingPromise: Promise<void> | null = null;
    private stoppingPromise: Promise<void> | null = null;

    constructor(
        private readonly databaseManager: NodeSqliteDatabaseManager,
        private readonly eventBus?: EventBus
    ) { }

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

        this.applicationInstance = createSephiraApplication(
            this.databaseManager,
            this.eventBus
        );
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
            await this.databaseManager.close();
        } finally {
            this.applicationInstance = null;
        }
    }
}