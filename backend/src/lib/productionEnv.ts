export const DEV_DATABASE_PASSWORD = "jerlia_dev_password";

export class ProductionEnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductionEnvError";
  }
}

const REQUIRED_KEYS = [
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
  "DATABASE_URL",
  "FRONTEND_URL",
] as const;

/**
 * Validates production-only environment settings. Error messages name the
 * variable that is wrong and never include secret values.
 */
export function getProductionEnvErrors(env: NodeJS.ProcessEnv = process.env): string[] {
  const errors: string[] = [];

  for (const key of REQUIRED_KEYS) {
    if (!env[key] || !env[key]!.trim()) {
      errors.push(`${key} is required`);
    }
  }

  const password = env.POSTGRES_PASSWORD?.trim() ?? "";
  if (password) {
    if (password === DEV_DATABASE_PASSWORD) {
      errors.push("POSTGRES_PASSWORD must not use the development password");
    } else if (password.length < 12) {
      errors.push("POSTGRES_PASSWORD must be at least 12 characters");
    } else if (/^(change-me|changeme|password|secret|postgres)$/i.test(password)) {
      errors.push("POSTGRES_PASSWORD is too weak");
    }
  }

  const databaseUrl = env.DATABASE_URL?.trim() ?? "";
  if (databaseUrl) {
    if (databaseUrl.includes(DEV_DATABASE_PASSWORD)) {
      errors.push("DATABASE_URL must not use the development password");
    }
    if (/YOUR_DB_PASSWORD|CHANGE_ME|<password>/i.test(databaseUrl)) {
      errors.push("DATABASE_URL still contains a placeholder password");
    }
    try {
      const parsed = new URL(databaseUrl);
      if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
        errors.push("DATABASE_URL must be a PostgreSQL URL");
      } else if (!parsed.password) {
        errors.push("DATABASE_URL must include a database password");
      } else if (password && decodeURIComponent(parsed.password) !== password) {
        errors.push("DATABASE_URL password must match POSTGRES_PASSWORD");
      }
    } catch {
      errors.push("DATABASE_URL is not a valid URL");
    }
  }

  const siteUrl = env.SITE_URL?.trim() ?? "";
  if (siteUrl) {
    try {
      const parsed = new URL(siteUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        errors.push("SITE_URL must be an http(s) URL");
      }
    } catch {
      errors.push("SITE_URL is not a valid URL");
    }
  }

  const frontendUrl = env.FRONTEND_URL?.trim() ?? "";
  if (frontendUrl) {
    try {
      const parsed = new URL(frontendUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        errors.push("FRONTEND_URL must be an http(s) URL");
      }
      if (parsed.hostname === "your-domain.example" || parsed.hostname.endsWith(".example")) {
        errors.push("FRONTEND_URL must use your real domain, not the example placeholder");
      }
    } catch {
      errors.push("FRONTEND_URL is not a valid URL");
    }
  }

  // Payment providers: razorpay is the default and the only production
  // option. The development-only fake provider must never be enabled here.
  const paymentProvider = env.PAYMENT_PROVIDER?.trim().toLowerCase() ?? "";
  if (paymentProvider === "fake") {
    errors.push("PAYMENT_PROVIDER=fake is not allowed in production");
  } else if (paymentProvider && paymentProvider !== "razorpay") {
    errors.push("PAYMENT_PROVIDER must be razorpay in production");
  }

  // Razorpay is optional (checkout refuses orders while keys are missing), but
  // if keys are supplied they must be a complete pair. Live keys also need the
  // webhook secret: without it, a customer who pays and closes the tab is
  // charged for an order that never becomes paid. Messages never include values.
  const razorpayKeyId = env.RAZORPAY_KEY_ID?.trim() ?? "";
  const razorpayKeySecret = env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (razorpayKeyId || razorpayKeySecret) {
    if (!razorpayKeyId) {
      errors.push("RAZORPAY_KEY_ID is required when RAZORPAY_KEY_SECRET is set");
    } else if (!/^rzp_(test|live)_/.test(razorpayKeyId)) {
      errors.push("RAZORPAY_KEY_ID must be a Razorpay key (rzp_test_... or rzp_live_...)");
    } else if (razorpayKeyId.startsWith("rzp_live_") && !env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
      errors.push("RAZORPAY_WEBHOOK_SECRET is required with a live Razorpay key");
    }
    if (!razorpayKeySecret) {
      errors.push("RAZORPAY_KEY_SECRET is required when RAZORPAY_KEY_ID is set");
    }
  }

  // Admin variables are optional for normal startup (admins live in the DB),
  // but if either is set they must form a valid pair for `admin:create`.
  const adminEmail = env.ADMIN_EMAIL?.trim() ?? "";
  const adminPassword = env.ADMIN_PASSWORD?.trim() ?? "";
  if (adminEmail || adminPassword) {
    if (!adminEmail) {
      errors.push("ADMIN_EMAIL is required when ADMIN_PASSWORD is set");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      errors.push("ADMIN_EMAIL must be a valid email address");
    }
    if (!adminPassword) {
      errors.push("ADMIN_PASSWORD is required when ADMIN_EMAIL is set");
    } else if (adminPassword === DEV_DATABASE_PASSWORD) {
      errors.push("ADMIN_PASSWORD must not use the development password");
    } else if (adminPassword.length < 8) {
      errors.push("ADMIN_PASSWORD must be at least 8 characters");
    }
  }

  const trackingSecret = env.TRACKING_LINK_SECRET?.trim() ?? "";
  if (!trackingSecret) {
    errors.push("TRACKING_LINK_SECRET is required");
  } else if (trackingSecret.length < 32) {
    errors.push("TRACKING_LINK_SECRET must be at least 32 characters");
  } else if (/(change-me|changeme|placeholder|your[-_ ]?secret|replace[-_ ]?me|^secret$)/i.test(trackingSecret)) {
    errors.push("TRACKING_LINK_SECRET must not use a placeholder value");
  }

  // SMTP is optional (failed order emails are recorded for admin retry), but
  // when any SMTP value is supplied the required host/port/from must be valid.
  const smtpHost = env.SMTP_HOST?.trim() ?? "";
  const smtpPortRaw = env.SMTP_PORT?.trim() ?? "";
  const smtpUser = env.SMTP_USER?.trim() ?? "";
  const smtpPassword = env.SMTP_PASSWORD?.trim() ?? "";
  const mailFrom = env.MAIL_FROM?.trim() ?? "";
  const hasAnySmtp = Boolean(smtpHost || smtpPortRaw || smtpUser || smtpPassword || mailFrom);
  if (hasAnySmtp) {
    if (!smtpHost) errors.push("SMTP_HOST is required when SMTP settings are set");
    if (!smtpPortRaw) {
      errors.push("SMTP_PORT is required when SMTP settings are set");
    } else {
      const port = Number(smtpPortRaw);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        errors.push("SMTP_PORT must be a whole number between 1 and 65535");
      }
    }
    if (!mailFrom) errors.push("MAIL_FROM is required when SMTP settings are set");
  }
  if (smtpUser || smtpPassword) {
    if (!smtpUser) errors.push("SMTP_USER is required when SMTP_PASSWORD is set");
    if (!smtpPassword) errors.push("SMTP_PASSWORD is required when SMTP_USER is set");
  }
  const alertEmail = env.STORE_ALERT_EMAIL?.trim() ?? "";
  if (alertEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(alertEmail)) {
    errors.push("STORE_ALERT_EMAIL must be a valid email address");
  }

  return errors;
}

export function assertProductionEnv(env: NodeJS.ProcessEnv = process.env): void {
  const errors = getProductionEnvErrors(env);
  if (errors.length > 0) {
    throw new ProductionEnvError(`Refusing to start production with invalid environment:\n- ${errors.join("\n- ")}`);
  }
}
