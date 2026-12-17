import type { OutboxRepository } from "@sephira/core";

import {
    MigrationRunner,
    SqliteDatabase,
    SqliteOutboxRepository,
    SqliteUnitOfWork
} from "@sephira/storage-sqlite";

import type { Migration } from "@sephira/storage-sqlite";

import { NodeFileStore } from "../file-storage/node-file-store.js";

export class NodeSqliteDatabaseManager {
    private database: SqliteDatabase | null = null;
    private unitOfWorkInstance: SqliteUnitOfWork | null = null;
    private outboxRepositoryInstance: OutboxRepository | null = null;

    private initializingPromise: Promise<void> | null = null;
    private closingPromise: Promise<void> | null = null;

    private readonly fileStore: NodeFileStore;

    constructor(
        filePath: string,
        private readonly migrations: readonly Migration[]
    ) {
        this.fileStore = new NodeFileStore(filePath);
    }

    async initialize(): Promise<void> {
        if (this.database) {
            throw new Error("Database is already initialized");
        }

        if (this.closingPromise) {
            throw new Error("Database is shutting down");
        }

        if (this.initializingPromise) {
            return this.initializingPromise;
        }

        this.initializingPromise = this.initializeDatabase();

        try {
            await this.initializingPromise;
        } finally {
            this.initializingPromise = null;
        }
    }

    private async initializeDatabase(): Promise<void> {
        const database = new SqliteDatabase();

        try {
            const savedData = await this.fileStore.load();

            await database.initialize(savedData ?? undefined);

            const migrationRunner = new MigrationRunner(
                database.connection,
                this.migrations
            );

            migrationRunner.run();

            await this.fileStore.save(database.export());

            this.database = database;

            this.unitOfWorkInstance = new SqliteUnitOfWork(
                database.connection,
                () => this.save()
            );

            this.outboxRepositoryInstance = new SqliteOutboxRepository(
                database.connection
            );
        } catch (error) {
            database.close();
            throw error;
        }
    }

    get unitOfWork(): SqliteUnitOfWork {
        if (!this.unitOfWorkInstance) {
            throw new Error("Database has not been initialized");
        }

        return this.unitOfWorkInstance;
    }

    get outboxRepository(): OutboxRepository {
        if (!this.outboxRepositoryInstance) {
            throw new Error("Database has not been initialized");
        }

        return this.outboxRepositoryInstance;
    }

    get connection() {
        if (!this.database) {
            throw new Error("Database has not been initialized");
        }

        return this.database.connection;
    }

    async save(): Promise<void> {
        if (!this.database) {
            throw new Error("Database has not been initialized");
        }

        await this.fileStore.save(this.database.export());
    }

    async close(): Promise<void> {
        if (this.initializingPromise) {
            await this.initializingPromise;
        }

        if (this.closingPromise) {
            return this.closingPromise;
        }

        if (!this.database) {
            this.unitOfWorkInstance = null;
            this.outboxRepositoryInstance = null;
            return;
        }

        const database = this.database;
        const unitOfWork = this.unitOfWorkInstance;

        this.closingPromise = (async () => {
            try {
                if (unitOfWork) {
                    await unitOfWork.shutdown();
                }

                await this.save();
            } finally {
                try {
                    database.close();
                } finally {
                    this.database = null;
                    this.unitOfWorkInstance = null;
                    this.outboxRepositoryInstance = null;
                    this.closingPromise = null;
                }
            }
        })();

        return this.closingPromise;
    }
}
