import { AppError } from "../utils/appError";
import { ZodError } from "zod";
import type { Request, Response, NextFunction } from "express";

export const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (res.headersSent) return next(err);

  let statusCode = 500;
  let message = "Internal server error";

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = err.issues[0]?.message ?? "Invalid request";
  } else if (err instanceof SyntaxError && "status" in err) {
    statusCode = 400;
    message = "Invalid JSON body";
  } else {
    console.error(err);
  }

  return res.status(statusCode).json({ status: "error", message });
};
