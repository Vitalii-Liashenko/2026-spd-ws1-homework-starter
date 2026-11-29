import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDb } from "./db";

// A migration that rebuilds `tasks` must keep rows written by older migrations. This test builds a DB
// the way an existing install has it (migrations up to 002 applied, rows inserted), then lets openDb()
// apply every later migration and checks the rows are still there.
const MIGRATIONS_DIR = join(process.cwd(), "db", "migrations");
const LAST_OLD = "002";

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

describe("migrations keep existing data", () => {
  it(`keeps rows written after migration ${LAST_OLD} when later migrations run`, () => {
    dir = mkdtempSync(join(tmpdir(), "db-test-"));
    const file = join(dir, "tasks.db");

    const old = new DatabaseSync(file);
    old.exec("create table schema_migrations (name text primary key, applied_at text not null)");
    const oldFiles = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql") && f.slice(0, 3) <= LAST_OLD)
      .sort();
    for (const name of oldFiles) {
      old.exec(readFileSync(join(MIGRATIONS_DIR, name), "utf8"));
      old.prepare("insert into schema_migrations (name, applied_at) values (?, ?)").run(name, "2026-01-01T00:00:00Z");
    }
    old.exec(`
      insert into tasks (title, status, assignee, estimate_hours) values ('write docs', 'todo', 'ann', 3);
      insert into tasks (title, status, assignee, estimate_hours) values ('ship it', 'done', null, null);
    `);
    old.close();

    const db = openDb(file);
    try {
      const rows = db.prepare("select title, status, assignee, estimate_hours from tasks order by id").all();
      expect(rows).toEqual([
        { title: "write docs", status: "todo", assignee: "ann", estimate_hours: 3 },
        { title: "ship it", status: "done", assignee: null, estimate_hours: null },
      ]);
    } finally {
      db.close();
    }
  });
});
