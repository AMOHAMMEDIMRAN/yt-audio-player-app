import express from "express";
import youtubeRouter from "./routes/youtube.route";
import libraryRouter from "./routes/library.route";
import accessRouter from "./routes/access.route";
import adminRouter from "./routes/admin.route";
import { requireApproved } from "./middlewares/access.middleware";
import helmet from "helmet";
import cors from "cors";
import { config } from "./config/settings";
import { globalErrorHandler } from "./middlewares/error.middleware";

export const app = express();
// Behind a reverse proxy on the same machine, limit by the real client address.
app.set("trust proxy", "loopback");

// A whole playlist can be saved in one request.
app.use(express.json({ limit: "1mb" }));
// Audio is played by clients on other origins.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// Native mobile apps send no Origin header; this list only matters for browsers.
app.use(cors({ origin: config.get("CORS_ALLOWED_ORIGINS") }));

app.use("/api/v1/access", accessRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/yt", requireApproved, youtubeRouter);
app.use("/api/v1/me", requireApproved, libraryRouter);

app.use(globalErrorHandler);
