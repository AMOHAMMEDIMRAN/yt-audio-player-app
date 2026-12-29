import type { NextFunction, Request, Response } from "express";
import { AccessService, hashKey, same, streamSignature } from "../services/access.service";
import { AppError } from "../utils/appError";

export const deviceSchema = /^[A-Za-z0-9_-]{8,64}$/;

/** Lets only approved phones through: by key header, or by signature for songs. */
export async function requireApproved(req: Request, res: Response, next: NextFunction) {
  // Only song links may carry the signature in the address.
  const signed = req.baseUrl.endsWith("/yt") && req.path.startsWith("/stream/");
  const id = req.get("X-Device-Id") ?? (signed ? String(req.query.d ?? "") : "");
  if (!deviceSchema.test(id)) throw new AppError("Missing device ID", 400);

  const device = await AccessService.approved(id);
  const key = req.get("X-Device-Key");
  const allowed =
    device &&
    (key
      ? same(hashKey(key), device.keyHash!)
      : signed && same(String(req.query.s ?? ""), streamSignature(device.keyHash!)));
  if (!allowed) throw new AppError("This phone is not approved", 403);

  res.locals.deviceId = id;
  next();
}
