import nodemailer from "nodemailer";
import { getServerEnv } from "@/lib/env";

export interface SendInviteEmailInput {
  toEmail: string;
  organizationName: string;
  roleLabel: string;
  inviterName: string;
  inviteUrl: string;
}

export interface SendAlertEmailInput {
  toEmail: string;
  subject: string;
  heading: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

function getTransporter() {
  const env = getServerEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  const port = Number(env.SMTP_PORT || "587");
  return {
    from: env.EMAIL_FROM || `SmartCRM <${env.SMTP_USER}>`,
    transporter: nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    }),
  };
}

export async function sendAlertEmail(
  input: SendAlertEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const smtp = getTransporter();
  if (!smtp) {
    return {
      sent: false,
      reason: "SMTP credentials are not configured.",
    };
  }

  const ctaHtml =
    input.ctaLabel && input.ctaUrl
      ? `<a href="${encodeURI(input.ctaUrl)}" style="display:inline-block; background:#4F46E5; color:#FFFFFF; text-decoration:none; font-weight:600; font-size:14px; padding:10px 18px; border-radius:8px;">${escapeHtml(input.ctaLabel)}</a>`
      : "";

  try {
    await smtp.transporter.sendMail({
      from: smtp.from,
      to: input.toEmail,
      subject: input.subject,
      text: [
        input.heading,
        "",
        input.bodyText,
        ...(input.ctaUrl ? ["", input.ctaUrl] : []),
      ].join("\n"),
      html: `
        <div style="font-family: Inter, Segoe UI, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #F8FAFC; color: #0F172A;">
          <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px;">
            <div style="display:inline-block; background:#EEF2FF; color:#4F46E5; font-size:12px; font-weight:700; padding:4px 10px; border-radius:999px; margin-bottom:12px;">SmartCRM by Tagveda</div>
            <h2 style="margin:0 0 8px 0; font-size:18px;">${escapeHtml(input.heading)}</h2>
            <p style="margin:0 0 18px 0; color:#475569; font-size:14px; line-height:1.5; white-space:pre-line;">${escapeHtml(input.bodyText)}</p>
            ${ctaHtml}
          </div>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Unknown SMTP error",
    };
  }
}

export async function sendTeamInviteEmail(
  input: SendInviteEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  return sendAlertEmail({
    toEmail: input.toEmail,
    subject: `You are invited to join ${input.organizationName} on SmartCRM`,
    heading: `Join ${input.organizationName}`,
    bodyText: `${input.inviterName} invited you to collaborate in ${input.organizationName} as ${input.roleLabel}.\n\nThis invitation expires in 7 days.`,
    ctaLabel: "Accept Invitation",
    ctaUrl: input.inviteUrl,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
