import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// Temporary git repo for migration-guard tests. It has one applied migration in the first commit,
// and (unless disabled) refs/remotes/origin/main points at that commit.
export type Repo = {
  dir: string;
  git: (...args: string[]) => void;
  write: (rel: string, content: string) => void;
  commit: (message: string) => void;
  cleanup: () => void;
};

export function makeRepo({ withOriginMain = true }: { withOriginMain?: boolean } = {}): Repo {
  const dir = mkdtempSync(join(tmpdir(), "migration-guard-"));
  const git = (...args: string[]) => {
    execFileSync(
      "git",
      ["-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
      { cwd: dir, stdio: "ignore" },
    );
  };
  const write = (rel: string, content: string) => {
    const abs = join(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  };
  const commit = (message: string) => {
    git("add", "-A");
    git("commit", "-q", "-m", message);
  };

  git("init", "-q");
  write("db/migrations/001_create_tasks.sql", "-- applied\n");
  commit("initial");
  if (withOriginMain) git("update-ref", "refs/remotes/origin/main", "HEAD");

  return { dir, git, write, commit, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
