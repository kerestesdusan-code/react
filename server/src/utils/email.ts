import nodemailer from "nodemailer";

function getRequiredEmailVariable(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing email environment variable: ${name}`);
  }

  return value;
}

export async function sendVerificationEmail(
  recipient: string,
  verificationUrl: string
): Promise<void> {
  const smtpHost = getRequiredEmailVariable("SMTP_HOST");
  const smtpPort = Number(process.env.SMTP_PORT || "587");
  const smtpUser = getRequiredEmailVariable("SMTP_USER");
  const smtpPass = getRequiredEmailVariable("SMTP_PASS");
  const fromEmail = process.env.SMTP_FROM?.trim() || smtpUser;

  if (!Number.isInteger(smtpPort) || smtpPort <= 0) {
    throw new Error("SMTP_PORT must be a positive integer");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
    requireTLS: true,
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  await transporter.sendMail({
    from: fromEmail,
    to: recipient,
    subject: "Verify your DK Reactive account",
    text: `Welcome to DK Reactive.

Verify your email address by opening this link:
${verificationUrl}

This link expires in 24 hours. If you did not create this account, you can ignore this email.`,
  });
}
