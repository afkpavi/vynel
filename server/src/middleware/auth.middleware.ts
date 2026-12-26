import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler } from "express";
import { auth, type AuthSession } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";

export interface AuthenticatedRequest extends Request {
  auth?: AuthSession;
}

export const optionalAuth: RequestHandler = async (req, _res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session) {
      (req as AuthenticatedRequest).auth = session;
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    (req as AuthenticatedRequest).auth = session;
    next();
  } catch (err) {
    next(err);
  }
};
