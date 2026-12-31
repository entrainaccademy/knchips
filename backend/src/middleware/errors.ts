import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: "Not found" });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
  } else if (err instanceof ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? "Invalid input" });
  } else if (err?.expose === true && err.status >= 400 && err.status < 500) {
    // Raised by express.json(), e.g. malformed or oversized bodies.
    res.status(err.status).json({ error: "Invalid request body" });
  } else {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};
