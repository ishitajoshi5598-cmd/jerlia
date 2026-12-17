import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { NextFunction, Request, Response } from "express";
import { prisma } from "./prisma";
import { ApiError } from "../middleware/errorHandler";

export const ADMIN_SESSION_COOKIE = "jerlia_admin_session";
export const ADMIN_CSRF_HEADER = "x-csrf-token";

export type AdminIdentity = {
  id: number;
  email: string;
  sessionId: string;
  csrfToken: string;
};

type AdminRequest = Request & { admin?: AdminIdentity };

function sessionHours(): number {
  const parsed = Number(process.env.ADMIN_SESSION_HOURS ?? "8");
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 24 * 30 ? parsed : 8;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createAdminSession(adminUserId: number) {
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionHours() * 60 * 60 * 1000);

  await prisma.adminSession.create({
    data: {
      tokenHash: hashToken(token),
      csrfToken,
      adminUserId,
      expiresAt,
    },
  });

  // Housekeeping: expired sessions can never authenticate again.
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });

  return { token, csrfToken, expiresAt };
}

export function setAdminSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(ADMIN_SESSION_COOKIE, token, {
    ...cookieOptions(),
    expires: expiresAt,
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  });
}

export function clearAdminSessionCookie(res: Response) {
  res.clearCookie(ADMIN_SESSION_COOKIE, cookieOptions());
}

export function getAdmin(req: Request): AdminIdentity | undefined {
  return (req as AdminRequest).admin;
}

export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[ADMIN_SESSION_COOKIE];
    if (!token || typeof token !== "string") {
      throw new ApiError(401, "Authentication required");
    }

    const session = await prisma.adminSession.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        csrfToken: true,
        expiresAt: true,
        adminUser: { select: { id: true, email: true } },
      },
    });

    if (!session) {
      throw new ApiError(401, "Authentication required");
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.adminSession.deleteMany({ where: { id: session.id } });
      throw new ApiError(401, "Authentication required");
    }

    (req as AdminRequest).admin = {
      id: session.adminUser.id,
      email: session.adminUser.email,
      sessionId: session.id,
      csrfToken: session.csrfToken,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  try {
    const admin = getAdmin(req);
    if (!admin) {
      throw new ApiError(401, "Authentication required");
    }
    const header = req.get(ADMIN_CSRF_HEADER);
    if (!header || !safeEqual(header, admin.csrfToken)) {
      throw new ApiError(403, "Invalid CSRF token");
    }
    next();
  } catch (err) {
    next(err);
  }
}
