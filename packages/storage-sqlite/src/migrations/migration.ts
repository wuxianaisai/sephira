import type { Database } from "sql.js";

export interface Migration {
  id: string;
  name: string;
  up(database: Database): void;
}