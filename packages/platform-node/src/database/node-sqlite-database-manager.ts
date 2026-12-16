import {
    MigrationRunner,
    SqliteDatabase
} from "@sephira/storage-sqlite";

import { SqliteUnitOfWork } from "@sephira/storage-sqlite";

import type { Migration } from "@sephira/storage-sqlite";

import { NodeFileStore } from "../file-storage/node-file-store.js";

export class NodeSqliteDatabaseManager {
    private database: SqliteDatabase | null = null;
    private unitOfWorkInstance: SqliteUnitOfWork | null = null;

    private readonly fileStore: NodeFileStore;

    constructor(
        filePath: string,
        private readonly migrations: Migration[]
    ) {
        this.fileStore = new NodeFileStore(filePath);
    }

    async initialize(): Promise<void> {
        if (this.database) {
            throw new Error("Database is already initialized");
        }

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
        if (!this.database) {
            this.unitOfWorkInstance = null;
            return;
        }

        const database = this.database;

        try {
            await this.save();
        } finally {
            database.close();
            this.database = null;
            this.unitOfWorkInstance = null;
        }
    }

}
