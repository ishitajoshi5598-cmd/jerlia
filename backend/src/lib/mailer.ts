import nodemailer from "nodemailer";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export class MailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailConfigurationError";
  }
}

type SmtpConfig = {
  host: string;
  port: number;
  from: string;
  user: string;
  password: string;
};

function getSmtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim() ?? "";
  const portRaw = process.env.SMTP_PORT?.trim() ?? "";
  const from = process.env.MAIL_FROM?.trim() ?? "";
  if (!host || !portRaw || !from) return null;

  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;

  return {
    host,
    port,
    from,
    user: process.env.SMTP_USER?.trim() ?? "",
    password: process.env.SMTP_PASSWORD ?? "",
  };
}

export function isMailConfigured(): boolean {
  return getSmtpConfig() !== null;
}

export async function sendMail(message: MailMessage): Promise<void> {
  const config = getSmtpConfig();
  if (!config) {
    throw new MailConfigurationError("SMTP is not configured");
  }

  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    ...(config.user ? { auth: { user: config.user, pass: config.password } } : {}),
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });

  await transport.sendMail({
    from: config.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

/**
 * Converts a delivery failure into a short, safe reason for the admin retry
 * record. Raw SMTP errors can include recipient addresses or message content,
 * so they are never stored or logged.
 */
export function safeMailError(error: unknown): string {
  if (error instanceof MailConfigurationError) return error.message;
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && /^[A-Z0-9_]{2,32}$/.test(code)) {
    return `SMTP delivery failed (${code})`;
  }
  const responseCode = (error as { responseCode?: unknown } | null)?.responseCode;
  if (typeof responseCode === "number" && Number.isInteger(responseCode)) {
    return `SMTP delivery failed (${responseCode})`;
  }
  return "SMTP delivery failed";
}
