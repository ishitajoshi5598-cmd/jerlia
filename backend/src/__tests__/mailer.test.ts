import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MailConfigurationError, isMailConfigured, safeMailError, sendMail } from "../lib/mailer";

const MAIL_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM"] as const;
const savedMailEnv = Object.fromEntries(MAIL_KEYS.map((key) => [key, process.env[key]]));

function clearMailEnv() {
  for (const key of MAIL_KEYS) delete process.env[key];
}

function restoreMailEnv() {
  for (const key of MAIL_KEYS) {
    const value = savedMailEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("SMTP mailer configuration and safe error reporting", () => {
  beforeEach(() => {
    clearMailEnv();
  });

  afterEach(() => {
    restoreMailEnv();
  });

  it("is configured only when host, a valid port, and MAIL_FROM are present", () => {
    expect(isMailConfigured()).toBe(false);

    process.env.SMTP_HOST = "smtp.example.test";
    expect(isMailConfigured()).toBe(false);

    process.env.SMTP_PORT = "not-a-port";
    process.env.MAIL_FROM = "Jerlia <orders@example.test>";
    expect(isMailConfigured()).toBe(false);

    process.env.SMTP_PORT = "70000";
    expect(isMailConfigured()).toBe(false);

    process.env.SMTP_PORT = "2525";
    expect(isMailConfigured()).toBe(true);
  });

  it("refuses to send when SMTP is not configured", async () => {
    await expect(
      sendMail({ to: "customer@example.test", subject: "Receipt", text: "Text", html: "<p>Text</p>" })
    ).rejects.toMatchObject({
      name: "MailConfigurationError",
      message: "SMTP is not configured",
    });
    expect(new MailConfigurationError("missing")).toBeInstanceOf(Error);
  });

  it("maps delivery errors to short safe codes and never includes raw SMTP messages or recipients", () => {
    const raw = Object.assign(new Error("550 mailbox secret-customer@example.com rejected: receipt body"), {
      code: "EENVELOPE",
      responseCode: 550,
    });
    expect(safeMailError(raw)).toBe("SMTP delivery failed (EENVELOPE)");
    expect(safeMailError({ responseCode: 550 })).toBe("SMTP delivery failed (550)");
    expect(safeMailError({ code: "bad code with spaces" })).toBe("SMTP delivery failed");
    expect(safeMailError({ code: "recipient@example.com" })).toBe("SMTP delivery failed");
    expect(safeMailError(new Error("smtp password secret-value-123"))).toBe("SMTP delivery failed");
    expect(safeMailError(null)).toBe("SMTP delivery failed");
    expect(safeMailError(new MailConfigurationError("STORE_ALERT_EMAIL is not configured"))).toBe(
      "STORE_ALERT_EMAIL is not configured"
    );
  });
});
