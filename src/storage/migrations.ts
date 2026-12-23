import { StorageError, type SqlDatabase } from './sql';

/**
 * Schema migrations, applied in order. The index + 1 is the schema version kept
 * in PRAGMA user_version. Never edit a shipped migration; append a new one.
 */
export const MIGRATIONS: readonly string[] = [
  // 1 — the append-only event log. synced_at is reserved for account sync.
  `CREATE TABLE events (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    recorded_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    synced_at TEXT
  );`,
];

export async function migrate(database: SqlDatabase): Promise<void> {
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const [row] = await transaction.getAllAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    if (version > MIGRATIONS.length) throw new StorageError('newer-schema', `v${version}`);
    for (let index = version; index < MIGRATIONS.length; index += 1) {
      await transaction.execAsync(MIGRATIONS[index]!);
    }
    if (version < MIGRATIONS.length) {
      await transaction.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
    }
  });
}
