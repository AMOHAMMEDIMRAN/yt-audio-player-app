import { Router, type Request } from "express";
import { z } from "zod";
import { config } from "../config/settings";
import { AccessService, hashKey, same } from "../services/access.service";
import { AppError } from "../utils/appError";
import { rateLimit } from "../utils/rateLimit";

const router = Router();
const failures = rateLimit(5, 15 * 60 * 1000);

router.use((req, _res, next) => {
  const expected = config.get("ADMIN_KEY");
  if (!expected) throw new AppError("The admin password is not set on the server", 503);
  failures.check(req.ip!);
  const given = req.get("Authorization")?.replace(/^Bearer /, "") ?? "";
  if (!same(hashKey(given), hashKey(expected))) {
    failures.add(req.ip!);
    throw new AppError("Wrong admin password", 401);
  }
  next();
});

const id = (req: Request) => String(req.params.id);
const statusSchema = z.object({ status: z.enum(["approved", "blocked"]) });

router.get("/devices", async (_req, res) => {
  res.json({ success: true, data: await AccessService.list() });
});
router.patch("/devices/:id", async (req, res) => {
  await AccessService.setStatus(id(req), statusSchema.parse(req.body).status);
  res.json({ success: true, data: null });
});
router.delete("/devices/:id", async (req, res) => {
  await AccessService.remove(id(req));
  res.json({ success: true, data: null });
});

export default router;
