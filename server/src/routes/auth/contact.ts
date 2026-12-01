import { Router, Request, Response } from "express";
import nodemailer from "nodemailer";
import { verifyRecaptcha } from "../../utils/verifyRecaptcha";
import { z } from "zod";

const router = Router();
const contactSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(5000),
  recaptchaToken: z.string().optional(),
});

router.post("/contact", async (req: Request, res: Response) => {
  const parsedBody = contactSchema.safeParse(req.body);

  if (!parsedBody.success) {
    return res.status(400).json({
      ok: false,
      error: "Please enter a valid name, email, and message.",
    });
  }

  const { name, email, message, recaptchaToken } = parsedBody.data;
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev) console.log("[contact] called", { ip: req.ip });

  // --- reCAPTCHA (verifyRecaptcha itself respects RECAPTCHA_ENABLED) ---
  const isHuman = await verifyRecaptcha(recaptchaToken, req.ip);
  if (!isHuman) {
    return res.status(400).json({
      ok: false,
      error: "reCAPTCHA verification failed.",
    });
  }

  // --- SMTP ENV ---
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || "587");
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const adminEmail = process.env.ADMIN_EMAIL;
  const fromEmail = process.env.SMTP_FROM || smtpUser;

  if (!smtpHost || !smtpUser || !smtpPass || !adminEmail || !fromEmail) {
    console.error("[contact_error] Email service not configured (missing env vars)");
    return res.status(500).json({
      ok: false,
      error: "Email service not configured.",
    });
  }

  // --- Nodemailer transport (465 + implicit TLS, 587 + STARTTLS) ---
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

  const adminMail = {
    from: fromEmail,
    to: adminEmail,
    replyTo: email,
    subject: "New Contact Form Message",
    text: `You received a message from:

Name: ${name}
Email: ${email}
Message: ${message}`,
  };

  const userMail = {
    from: fromEmail,
    to: email,
    subject: "We received your message",
    text: `Hello ${name},

Thank you for contacting us. We will get back to you shortly.

Best regards,
DKReactive`,
  };

  try {
    await transporter.verify();
    const adminResult = await transporter.sendMail(adminMail);
    const userResult = await transporter.sendMail(userMail);

    if (isDev) {
      console.log("[contact] admin email result", {
        messageId: adminResult.messageId,
        accepted: adminResult.accepted,
        rejected: adminResult.rejected,
        response: adminResult.response,
      });

      console.log("[contact] confirmation email result", {
        messageId: userResult.messageId,
        accepted: userResult.accepted,
        rejected: userResult.rejected,
        response: userResult.response,
      });
    }
    return res.status(200).json({
      ok: true,
      message: "Message sent successfully.",
    });
  } catch (error: unknown) {
    console.error("[contact_error] send failed", error);

    return res.status(500).json({
      ok: false,
      error: "Failed to send email.",
    });
  }
});

export default router;
