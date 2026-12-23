/// <reference types="node" />
// Test-only adapter: runs the storage layer against Node's built-in SQLite
// through the same async interface the app gets from expo-sqlite.

import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlExecutor, SqlValue } from './sql';

export class NodeSqliteDatabase implements SqlDatabase {
  readonly connection: DatabaseSync;
  /** Throw on the Nth INSERT, to test rollback. */
  failOnInsert = Infinity;
  private inserts = 0;

  constructor(path = ':memory:') {
    this.connection = new DatabaseSync(path);
  }

  async execAsync(sql: string): Promise<void> {
    this.connection.exec(sql);
  }

  async runAsync(sql: string, ...params: SqlValue[]): Promise<unknown> {
    if (sql.startsWith('INSERT') && ++this.inserts === this.failOnInsert) {
      throw new Error('injected write failure');
    }
    return this.connection.prepare(sql).run(...params);
  }

  async getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]> {
    return this.connection.prepare(sql).all(...params) as T[];
  }

  async withExclusiveTransactionAsync(
    task: (transaction: SqlExecutor) => Promise<void>,
  ): Promise<void> {
    this.connection.exec('BEGIN IMMEDIATE');
    try {
      await task(this);
      this.connection.exec('COMMIT');
    } catch (error) {
      this.connection.exec('ROLLBACK');
      throw error;
    }
  }

  close(): void {
    this.connection.close();
  }
}
