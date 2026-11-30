import { beforeAll, describe, expect, it } from "vitest";

let POST: (request: Request) => Promise<Response>;
let GET: () => Response;

beforeAll(async () => {
  process.env.DB_FILE = ":memory:"; // never touch data/tasks.db
  ({ POST, GET } = await import("./route"));
});

const post = (body: unknown) =>
  POST(new Request("http://test/api/tasks", { method: "POST", body: JSON.stringify(body) }));

describe("POST /api/tasks estimateHours (TASK-7)", () => {
  it("returns 201 for an accepted estimate", async () => {
    expect((await post({ title: "ok", estimateHours: 40 })).status).toBe(201);
  });

  it("returns 201 and null when the estimate is omitted", async () => {
    const res = await post({ title: "none" });
    expect(res.status).toBe(201);
    expect((await res.json()).estimateHours).toBeNull();
  });

  it.each([0, 41, 1.5, "3", "abc"])("returns 422 for %j and stores nothing", async (hours) => {
    const before = (await GET().json()).length;
    const res = await post({ title: "bad", estimateHours: hours });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "estimateHours must be a whole number 1..40" });
    expect((await GET().json()).length).toBe(before);
  });
});
