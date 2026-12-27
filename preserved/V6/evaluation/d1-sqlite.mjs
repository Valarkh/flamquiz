import { DatabaseSync } from 'node:sqlite';

class Statement {
  constructor(database, sql, params = []) {
    this.database = database;
    this.sql = sql;
    this.params = params;
  }

  bind(...params) {
    return new Statement(this.database, this.sql, params);
  }

  runSync() {
    const result = this.database.sqlite.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: Number(result.changes) } };
  }

  async run() {
    return this.runSync();
  }

  async all() {
    const results = this.database.sqlite.prepare(this.sql).all(...this.params);
    return { success: true, results };
  }
}

export class D1Sqlite {
  constructor() {
    this.sqlite = new DatabaseSync(':memory:');
  }

  prepare(sql) {
    return new Statement(this, sql);
  }

  exec(sql) {
    this.sqlite.exec(sql);
  }

  async batch(statements) {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      for (const statement of statements) statement.runSync();
      this.sqlite.exec('COMMIT');
      return { success: true };
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  close() {
    this.sqlite.close();
  }
}
