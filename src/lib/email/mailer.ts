import nodemailer from "nodemailer";
import { getServerEnv } from "@/lib/env";

export interface SendInviteEmailInput {
  toEmail: string;
  organizationName: string;
  roleLabel: string;
  inviterName: string;
  inviteUrl: string;
}

export async function sendTeamInviteEmail(
  input: SendInviteEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const env = getServerEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return {
      sent: false,
      reason: "SMTP credentials are not configured; share the invite link manually.",
    };
  }

  const port = Number(env.SMTP_PORT || "587");
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  const from = env.EMAIL_FROM || `SmartCRM <${env.SMTP_USER}>`;

  try {
    await transporter.sendMail({
      from,
      to: input.toEmail,
      subject: `You are invited to join ${input.organizationName} on SmartCRM`,
      text: [
        `Hi,`,
        ``,
        `${input.inviterName} has invited you to join ${input.organizationName} as ${input.roleLabel} on SmartCRM by Tagveda.`,
        ``,
        `Accept your invitation here:`,
        input.inviteUrl,
        ``,
        `This invitation expires in 7 days.`,
      ].join("\n"),
      html: `
        <div style="font-family: Inter, Segoe UI, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #F8FAFC; color: #0F172A;">
          <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px;">
            <div style="display:inline-block; background:#EEF2FF; color:#4F46E5; font-size:12px; font-weight:700; padding:4px 10px; border-radius:999px; margin-bottom:12px;">SmartCRM by Tagveda</div>
            <h2 style="margin:0 0 8px 0; font-size:20px;">Join ${escapeHtml(input.organizationName)}</h2>
            <p style="margin:0 0 16px 0; color:#475569; font-size:14px; line-height:1.5;">
              <strong>${escapeHtml(input.inviterName)}</strong> invited you to collaborate in <strong>${escapeHtml(input.organizationName)}</strong> as <strong>${escapeHtml(input.roleLabel)}</strong>.
            </p>
            <a href="${encodeURI(input.inviteUrl)}" style="display:inline-block; background:#4F46E5; color:#FFFFFF; text-decoration:none; font-weight:600; font-size:14px; padding:10px 18px; border-radius:8px;">Accept Invitation</a>
            <p style="margin:18px 0 0 0; color:#64748B; font-size:12px;">
              Or copy this link: ${escapeHtml(input.inviteUrl)}<br/>
              This invitation expires in 7 days.
            </p>
          </div>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown SMTP error";
    return { sent: false, reason: message };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
