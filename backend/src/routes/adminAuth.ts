import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { adminLoginSchema } from "./adminSchemas";
import {
  clearAdminSessionCookie,
  createAdminSession,
  getAdmin,
  requireAdmin,
  requireCsrf,
  setAdminSessionCookie,
} from "../lib/adminAuth";
import { clearLoginAttempts, loginRateLimiter, recordFailedLogin } from "../lib/loginRateLimit";

// Used only to keep timing similar when an email does not exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-admin-password", 12);

export const adminAuthRouter = Router();

adminAuthRouter.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const input = adminLoginSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    const passwordMatches = await bcrypt.compare(input.password, admin?.passwordHash ?? DUMMY_HASH);

    if (!admin || !passwordMatches) {
      recordFailedLogin(req);
      // Same response for an unknown email and a wrong password.
      throw new ApiError(401, "Invalid email or password");
    }

    clearLoginAttempts(req);
    const session = await createAdminSession(admin.id);
    setAdminSessionCookie(res, session.token, session.expiresAt);
    res.json({ admin: { email: admin.email }, csrfToken: session.csrfToken });
  } catch (err) {
    next(err);
  }
});

adminAuthRouter.get("/me", requireAdmin, (req, res) => {
  const admin = getAdmin(req)!;
  res.json({ admin: { email: admin.email }, csrfToken: admin.csrfToken });
});

adminAuthRouter.post("/logout", requireAdmin, requireCsrf, async (req, res, next) => {
  try {
    const admin = getAdmin(req)!;
    await prisma.adminSession.deleteMany({ where: { id: admin.sessionId } });
    clearAdminSessionCookie(res);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
