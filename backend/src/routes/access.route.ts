import { Router, type Request } from "express";
import { z } from "zod";
import { deviceSchema } from "../middlewares/access.middleware";
import { AccessService } from "../services/access.service";
import { AppError } from "../utils/appError";
import { rateLimit } from "../utils/rateLimit";

const router = Router();
const requests = rateLimit(10, 10 * 60 * 1000);

const identity = (req: Request) => {
  const id = req.get("X-Device-Id") ?? "";
  const key = req.get("X-Device-Key") ?? "";
  if (!deviceSchema.test(id) || key.length < 32 || key.length > 128) {
    throw new AppError("Missing device ID or key", 400);
  }
  return [id, key] as const;
};

const requestSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  model: z.string().trim().max(100).default(""),
});

router.get("/status", async (req, res) => {
  res.json({ success: true, data: await AccessService.status(...identity(req)) });
});

router.post("/request", async (req, res) => {
  requests.check(req.ip!);
  const [id, key] = identity(req);
  const { name, model } = requestSchema.parse(req.body);
  requests.add(req.ip!);
  res.json({ success: true, data: await AccessService.request(id, key, name, model) });
});

export default router;
