import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import multer from "multer";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, "Resource not found"));
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Invalid request",
      details: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error:
          err.field === "video"
            ? "Video must be 15 MB or smaller"
            : err.field === "photo"
              ? "Photo must be 10 MB or smaller"
              : "Image must be 5 MB or smaller",
      });
    }
    return res.status(400).json({ error: "Invalid file upload" });
  }

  if (err instanceof ApiError) {
    const body: { error: string; details?: unknown } = { error: err.message };
    if (err.details !== undefined) body.details = err.details;
    return res.status(err.status).json(body);
  }

  // Never log request bodies, customer details or full error payloads.
  console.error("Unhandled error:", err instanceof Error ? err.name : "UnknownError");
  return res.status(500).json({ error: "Internal server error" });
}
