import type { UnitOfWork } from "@sephira/core";
import type { Database } from "sql.js";

export class SqliteUnitOfWork implements UnitOfWork {
    private transactionQueue: Promise<void> = Promise.resolve();
    private acceptingTransactions = true;

    constructor(
        private readonly database: Database,
        private readonly onCommit?: () => Promise<void>
    ) { }

    async shutdown(): Promise<void> {
        this.acceptingTransactions = false;

        await this.transactionQueue;
    }

    async execute<T>(operation: () => Promise<T>): Promise<T> {
        if (!this.acceptingTransactions) {
            throw new Error("Unit of work is shutting down");
        }

        let release!: () => void;

        const previousTransaction = this.transactionQueue;

        this.transactionQueue = new Promise<void>((resolve) => {
            release = resolve;
        });

        await previousTransaction;

        try {
            this.database.run("BEGIN TRANSACTION");

            let result: T;

            try {
                result = await operation();
                this.database.run("COMMIT");
            } catch (error) {
                try {
                    this.database.run("ROLLBACK");
                } catch (rollbackError) {
                    throw new AggregateError(
                        [error, rollbackError],
                        "Transaction failed and rollback could not be completed"
                    );
                }

                throw error;
            }

            if (this.onCommit) {
                await this.onCommit();
            }

            return result;
        } finally {
            release();
        }
    }
}