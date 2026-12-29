import { createHash, createHmac, timingSafeEqual } from "crypto";
import { orm } from "../database/db";
import { AppError } from "../utils/appError";

export type Status = "pending" | "approved" | "blocked";

const MAX_PENDING = 50;
// Each song is many requests, so a phone's row is remembered for a moment.
const CACHE_MS = 30 * 1000;
const SEEN_EVERY_MS = 5 * 60 * 1000;

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Goes into song links, because the audio player cannot send headers. */
export const streamSignature = (keyHash: string) =>
  createHmac("sha256", keyHash).update("stream").digest("base64url");

export const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Shown on the waiting screen and in the admin app, to match a request to a phone. */
const codeOf = (keyHash: string | null) => (keyHash ?? "").slice(0, 6).toUpperCase();

const find = (id: string) => orm.Device.where({ id }).first();
const cache = new Map<string, { device: Awaited<ReturnType<typeof find>>; expires: number }>();

export class AccessService {
  /** The phone's row, when it is approved. */
  static async approved(id: string) {
    let hit = cache.get(id);
    if (!hit || hit.expires < Date.now()) {
      hit = { device: await find(id), expires: Date.now() + CACHE_MS };
      if (cache.size > 1000) cache.clear();
      cache.set(id, hit);
    }
    const { device } = hit;
    if (device?.status !== "approved" || !device.keyHash) return null;

    if (Date.now() - new Date(device.lastSeenAt ?? 0).getTime() > SEEN_EVERY_MS) {
      device.lastSeenAt = new Date();
      await orm.Device.where({ id }).updateFirst({ lastSeenAt: device.lastSeenAt });
    }
    return device;
  }

  static async status(id: string, key: string) {
    const device = await find(id);
    if (!device?.keyHash || !same(device.keyHash, hashKey(key))) {
      return { status: device?.status === "blocked" ? ("blocked" as const) : ("none" as const) };
    }
    return {
      status: device.status as Status,
      code: codeOf(device.keyHash),
      ...(device.status === "approved" && { stream: streamSignature(device.keyHash) }),
    };
  }

  static async request(id: string, key: string, name: string, model: string) {
    const device = await find(id);
    const keyHash = hashKey(key);
    // A blocked phone stays blocked, even after reinstalling the app.
    if (device?.status === "blocked") return AccessService.status(id, key);

    // A phone that lost its key (reinstall) has to be approved again.
    const known = !!device?.keyHash && same(device.keyHash, keyHash);
    if (!known) {
      const waiting = await orm.Device.where({ status: "pending" }).all();
      if (waiting.filter((d) => d.keyHash).length >= MAX_PENDING) {
        throw new AppError("Too many requests are waiting. Try again later.", 429);
      }
    }

    const changes = {
      name,
      model,
      keyHash,
      ...(!known && { status: "pending" as const, requestedAt: new Date() }),
    };
    if (device) await orm.Device.where({ id }).updateFirst(changes);
    else await orm.Device.createAndCount([{ id, ...changes }]);
    cache.delete(id);
    return AccessService.status(id, key);
  }

  static async list() {
    const devices = await orm.Device.all();
    return devices
      // Rows without a key are from before approval existed and cannot sign in.
      .filter((d) => d.keyHash || d.status === "blocked")
      .map((d) => ({
        id: d.id,
        name: d.name,
        model: d.model,
        code: codeOf(d.keyHash),
        status: d.status as Status,
        requestedAt: d.requestedAt,
        lastSeenAt: d.lastSeenAt,
      }))
      .sort((a, b) => new Date(b.requestedAt ?? 0).getTime() - new Date(a.requestedAt ?? 0).getTime());
  }

  static async setStatus(id: string, status: Status) {
    const updated = await orm.Device.where({ id }).updateFirst({ status });
    if (!updated) throw new AppError("Phone not found", 404);
    cache.delete(id);
  }

  static async remove(id: string) {
    await orm.Device.where({ id }).deleteAndCount();
    cache.delete(id);
  }
}
