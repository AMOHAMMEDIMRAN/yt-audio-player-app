// Run with TEST_DATABASE_URL pointing at a throwaway database.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "http";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.ADMIN_KEY = "test-admin-password-123";

let server: Server;
let base = "";
let root = "";

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL");
  const { app } = await import("../src/app");
  server = app.listen(0);
  root = `http://127.0.0.1:${(server.address() as any).port}/api/v1`;
  base = `${root}/me`;
  for (const device of [phoneA, phoneB]) {
    await access(device, "POST", "/request", { name: device });
    await admin("PATCH", `/devices/${device}`, { status: "approved" });
  }
});
afterAll(() => void server?.close());

const run = Date.now().toString(36);
const keyOf = (device: string) => `${device}-`.padEnd(40, "k");

async function send(url: string, method: string, headers: Record<string, string>, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: ((await res.json().catch(() => null)) as any)?.data };
}
const access = (device: string, method: string, path: string, body?: unknown, key = keyOf(device)) =>
  send(`${root}/access${path}`, method, { "X-Device-Id": device, "X-Device-Key": key }, body);
const admin = (method: string, path: string, body?: unknown, password = "test-admin-password-123") =>
  send(`${root}/admin${path}`, method, { Authorization: `Bearer ${password}` }, body);
const phoneA = `test-a-${run}`;
const phoneB = `test-b-${run}`;
const song = { videoId: "jNQXAC9IVRw", title: "Me at the zoo", duration: 19 };

async function call(device: string, method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Device-Id": device, "X-Device-Key": keyOf(device) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: ((await res.json()) as any).data };
}

test("a request without a device ID is refused", async () => {
  expect((await fetch(`${base}/library`)).status).toBe(400);
});

test("each phone sees only its own library", async () => {
  await call(phoneA, "PUT", "/favorites", song);
  await call(phoneA, "POST", "/events", { ...song, listened: 19 });
  const { data } = await call(phoneA, "POST", "/playlists", { name: "Mine", tracks: [song, song] });

  const a = (await call(phoneA, "GET", "/library")).data;
  expect(a.favorites).toHaveLength(1);
  expect(a.history).toHaveLength(1);
  expect(a.playlists[0].tracks).toHaveLength(1);

  const b = (await call(phoneB, "GET", "/library")).data;
  expect([b.favorites, b.history, b.playlists]).toEqual([[], [], []]);

  expect((await call(phoneB, "DELETE", `/playlists/${data.id}`)).status).toBe(404);
  expect((await call(phoneB, "POST", `/playlists/${data.id}/songs`, song)).status).toBe(404);
});

test("bad input is rejected", async () => {
  expect((await call(phoneA, "PUT", "/favorites", { videoId: "x", title: "t" })).status).toBe(400);
  expect((await call(phoneA, "POST", "/playlists", { name: " " })).status).toBe(400);
});

test("clearing taste history leaves favourites", async () => {
  await call(phoneA, "DELETE", "/events");
  const a = (await call(phoneA, "GET", "/library")).data;
  expect(a.history).toHaveLength(0);
  expect(a.favorites).toHaveLength(1);
});

test("each phone keeps its own languages", async () => {
  await call(phoneA, "PUT", "", { languages: ["Telugu", "Hindi"] });
  expect((await call(phoneA, "GET", "/library")).data.languages).toEqual(["Telugu", "Hindi"]);
  expect((await call(phoneB, "GET", "/library")).data.languages).toEqual([]);
  expect((await call(phoneA, "PUT", "", { languages: ["Klingon"] })).status).toBe(400);
});

test("a new phone waits for approval, and blocking cuts it off", async () => {
  const phone = `test-c-${run}`;
  expect((await call(phone, "GET", "/library")).status).toBe(403);
  expect((await access(phone, "GET", "/status")).data.status).toBe("none");

  const asked = (await access(phone, "POST", "/request", { name: "Friend" })).data;
  expect(asked.status).toBe("pending");
  expect(asked.code).toHaveLength(6);
  expect((await call(phone, "GET", "/library")).status).toBe(403);
  expect((await admin("GET", "/devices")).data.map((d: any) => d.id)).toContain(phone);

  await admin("PATCH", `/devices/${phone}`, { status: "approved" });
  const approved = (await access(phone, "GET", "/status")).data;
  expect((await call(phone, "GET", "/library")).status).toBe(200);

  const song = `${root}/yt/stream/notavideo?d=${phone}`;
  expect((await fetch(`${song}&s=wrong`)).status).toBe(403);
  expect((await fetch(`${song}&s=${approved.stream}`)).status).toBe(400);
  // The signature only opens songs.
  expect((await fetch(`${root}/yt/search?q=a&d=${phone}&s=${approved.stream}`)).status).toBe(400);
  // Knowing the phone's ID is not enough, and another key needs approval again.
  expect((await access(phone, "GET", "/status", undefined, "x".repeat(40))).data.status).toBe("none");

  await admin("PATCH", `/devices/${phone}`, { status: "blocked" });
  expect((await call(phone, "GET", "/library")).status).toBe(403);
  expect((await fetch(`${song}&s=${approved.stream}`)).status).toBe(403);
  expect((await access(phone, "POST", "/request", { name: "Friend" })).data.status).toBe("blocked");
});

test("the admin routes need the password, with limited tries", async () => {
  for (let i = 0; i < 5; i++) expect((await admin("GET", "/devices", undefined, "wrong")).status).toBe(401);
  expect((await admin("GET", "/devices")).status).toBe(429);
});
