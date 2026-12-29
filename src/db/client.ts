import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import sampleOrders from '../../data/orders.json';
import { DATABASE_FILE } from '../config';
import { importOrders } from '../rules/importOrders';
import { orders } from './schema';

/** Opens the database, brings its tables up to date, and loads the sample orders if it is empty. */
export function openDatabase(file: string) {
  const sqlite = new Database(file);
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: 'drizzle' });
  const isEmpty = db.select().from(orders).limit(1).get() === undefined;
  if (isEmpty) {
    db.insert(orders).values(importOrders(sampleOrders)).run();
  }
  return db;
}

export type Db = ReturnType<typeof openDatabase>;

// Next.js can load this file more than once, so the open connection is kept on the global object.
const shared = globalThis as { papertrailDb?: Db };

export function getDb(): Db {
  shared.papertrailDb ??= openDatabase(DATABASE_FILE);
  return shared.papertrailDb;
}

/** For tests: start again with a fresh copy of the sample data, in memory. */
export function resetDatabaseForTests(): Db {
  shared.papertrailDb = openDatabase(':memory:');
  return shared.papertrailDb;
}
