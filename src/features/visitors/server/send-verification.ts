import { env } from "cloudflare:workers";

/** Send only from an already-verified sending domain. Never log tokens or keys. */
export async function sendVerificationEmail(email: string, url: string): Promise<void> {
  const bindings = env as unknown as Record<string, unknown>;
  const apiKey = bindings.RESEND_API_KEY;
  const from = bindings.AUTH_EMAIL_FROM;
  if (typeof apiKey !== "string" || !apiKey || typeof from !== "string" || !from) {
    throw new Error("EMAIL_PROVIDER_NOT_CONFIGURED");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "تأكيد البريد الإلكتروني — NAGA HOUSE",
      text: `لتأكيد بريدك الإلكتروني في NAGA HOUSE، افتح الرابط التالي خلال 30 دقيقة:\n${url}\n\nإذا لم تطلب إنشاء الحساب، تجاهل هذه الرسالة.`,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("EMAIL_PROVIDER_FAILED");
}
