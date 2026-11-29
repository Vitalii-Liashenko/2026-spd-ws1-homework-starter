import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRepo, type Repo } from "./git-fixture";

const checker = join(__dirname, "check-migrations.mjs");

let repo: Repo;

afterEach(() => repo?.cleanup());

function run(args: string[] = []) {
  const result = spawnSync(process.execPath, [checker, ...args], { cwd: repo.dir, encoding: "utf8" });
  return { code: result.status, stderr: result.stderr };
}

describe("check-migrations", () => {
  beforeEach(() => {
    repo = makeRepo();
  });

  it("passes when nothing changed", () => {
    expect(run().code).toBe(0);
  });

  it("allows adding a new, next-numbered migration", () => {
    repo.write("db/migrations/002_add_thing.sql", "-- new\n");
    repo.commit("add 002");
    expect(run().code).toBe(0);
  });

  it("blocks a migration inserted between applied ones (001a after 001)", () => {
    repo.write("db/migrations/001a_x.sql", "-- squeezed in\n");
    repo.commit("add 001a");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("001a_x.sql");
  });

  it("blocks a migration that sorts before the last applied one", () => {
    repo.write("db/migrations/002_add_thing.sql", "-- applied\n");
    repo.commit("add 002");
    repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
    repo.write("db/migrations/001a_x.sql", "-- squeezed in\n");
    repo.commit("add 001a");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("001a_x.sql");
  });

  it("blocks a second migration with an applied number", () => {
    repo.write("db/migrations/001_other.sql", "-- duplicate number\n");
    repo.commit("add second 001");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("001_other.sql");
  });

  it("blocks two new migrations with the same number", () => {
    repo.write("db/migrations/002_a.sql", "-- new\n");
    repo.write("db/migrations/002_b.sql", "-- new\n");
    repo.commit("add two 002");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("002_b.sql");
  });

  describe("Git-quoted migration names", () => {
    beforeEach(() => {
      // Reproduce Git's default quoting regardless of the developer's global config.
      repo.git("config", "core.quotePath", "true");
    });

    it("allows a next-numbered Unicode migration with spaces", () => {
      repo.write("db/migrations/002_нові дані.sql", "-- new\n");
      repo.commit("add next Unicode migration");
      expect(run().code).toBe(0);
    });

    it("blocks a Unicode migration before the last applied migration", () => {
      repo.write("db/migrations/002_add_thing.sql", "-- applied\n");
      repo.commit("apply 002");
      repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
      repo.write("db/migrations/001_раніше.sql", "-- out of order\n");
      repo.commit("add earlier Unicode migration");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("001_раніше.sql: sorts before");
    });

    it("blocks a Unicode migration reusing an applied number", () => {
      repo.write("db/migrations/001_інша.sql", "-- duplicate number\n");
      repo.commit("reuse applied number with Unicode name");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("001_інша.sql: number 001 is already used");
    });

    it("blocks two new Unicode migrations with the same number", () => {
      repo.write("db/migrations/002_нова.sql", "-- new\n");
      repo.write("db/migrations/002_інша.sql", "-- new\n");
      repo.commit("add duplicate Unicode migrations");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("number 002 is already used");
    });

    it("includes Unicode applied migrations when checking order", () => {
      repo.write("db/migrations/002_остання.sql", "-- applied\n");
      repo.commit("apply Unicode migration");
      repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
      repo.write("db/migrations/001a_before.sql", "-- out of order\n");
      repo.commit("add earlier ASCII migration");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("sorts before or at the last applied migration 002_остання.sql");
    });

    it("includes Unicode applied migrations when checking used numbers", () => {
      repo.write("db/migrations/002_остання.sql", "-- applied\n");
      repo.commit("apply Unicode migration");
      repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
      repo.write("db/migrations/002_я.sql", "-- duplicate number\n");
      repo.commit("reuse Unicode applied migration number");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("number 002 is already used by 002_остання.sql");
    });

    it("reports the original Unicode name when an applied migration changes", () => {
      repo.write("db/migrations/002_остання.sql", "-- applied\n");
      repo.commit("apply Unicode migration");
      repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
      repo.write("db/migrations/002_остання.sql", "-- changed\n");
      const r = run();
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("M  db/migrations/002_остання.sql");
    });
  });

  it("blocks an edit to an applied migration in a commit", () => {
    repo.write("db/migrations/001_create_tasks.sql", "-- changed\n");
    repo.commit("edit 001");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("001_create_tasks.sql");
  });

  it("blocks an uncommitted edit to an applied migration", () => {
    repo.write("db/migrations/001_create_tasks.sql", "-- changed\n");
    expect(run().code).toBe(1);
  });

  it("blocks deleting an applied migration", () => {
    repo.git("rm", "-q", "db/migrations/001_create_tasks.sql");
    repo.commit("delete 001");
    expect(run().code).toBe(1);
  });

  it("blocks renaming an applied migration", () => {
    repo.git("mv", "db/migrations/001_create_tasks.sql", "db/migrations/001_renamed.sql");
    repo.commit("rename 001");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("001_create_tasks.sql");
  });

  it("ignores changes outside db/migrations", () => {
    repo.write("lib/tasks.ts", "export const x = 1;\n");
    repo.commit("change lib");
    expect(run().code).toBe(0);
  });

  it("accepts an explicit base-ref argument", () => {
    repo.write("db/migrations/001_create_tasks.sql", "-- changed\n");
    repo.commit("edit 001");
    expect(run(["HEAD~1"]).code).toBe(1);
  });

  it("exits 3 when the base cannot be found", () => {
    repo.cleanup();
    repo = makeRepo({ withOriginMain: false });
    expect(run().code).toBe(3);
  });
});
