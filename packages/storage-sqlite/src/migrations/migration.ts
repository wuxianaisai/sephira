import type { Database } from "sql.js";

export interface Migration {
  readonly id: string;
  readonly name: string;
  up(database: Database): void;
}