
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

export class SqliteDatabase {
  private database: Database | null = null;

  async initialize(data?: Uint8Array): Promise<void> {
    const SQL: SqlJsStatic = await initSqlJs();

    this.database = data
      ? new SQL.Database(data)
      : new SQL.Database();

    this.database.run("PRAGMA foreign_keys = ON;");
  }

  get connection(): Database {
    if (!this.database) {
      throw new Error("Database has not been initialized");
    }

    return this.database;
  }

  export(): Uint8Array {
    return this.connection.export();
  }

  close(): void {
    this.database?.close();
    this.database = null;
  }
}
