import { env } from "cloudflare:workers";

/** Fail closed before creating accounts when the sender is not configured. */
export function emailSenderConfig(): { apiKey: string; from: string } {
  const bindings = env as unknown as Record<string, unknown>;
  const apiKey = bindings.RESEND_API_KEY;
  const from = bindings.AUTH_EMAIL_FROM;
  if (typeof apiKey !== "string" || !apiKey.trim() || typeof from !== "string" || !from.trim()) {
    throw new Error("EMAIL_PROVIDER_NOT_CONFIGURED");
  }
  return { apiKey, from };
}

/** Send only from an already-verified sending domain. Never log tokens or keys. */
async function sendMail(email: string, subject: string, text: string): Promise<void> {
  const { apiKey, from } = emailSenderConfig();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject,
      text,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("EMAIL_PROVIDER_FAILED");
}

/** Sends an opaque one-time verification URL. */
export async function sendVerificationEmail(email: string, url: string): Promise<void> {
  await sendMail(email, "تأكيد البريد الإلكتروني — NAGA HOUSE",
    `لتأكيد بريدك الإلكتروني في NAGA HOUSE، افتح الرابط التالي خلال 30 دقيقة:\n${url}\n\nإذا لم تطلب إنشاء الحساب، تجاهل هذه الرسالة.`);
}

/** The reset link is also valid for reclaiming a pending, unverified email identity. */
export async function sendPasswordResetEmail(email: string, url: string): Promise<void> {
  await sendMail(email, "استعادة حساب NAGA HOUSE",
    `لاستعادة الوصول إلى حساب NAGA HOUSE، افتح الرابط التالي خلال 30 دقيقة:\n${url}\n\nإذا لم تطلب الاستعادة، تجاهل هذه الرسالة.`);
}
