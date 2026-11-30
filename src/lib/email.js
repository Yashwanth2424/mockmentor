import { Resend } from "resend";
import { env } from "@/lib/env";

const resend = new Resend(env.RESEND_API_KEY);

const FROM_ADDRESS = "MockMentor <onboarding@resend.dev>";

export async function sendEmail({ to, subject, html }) {
  if (!to || !subject || !html) {
    throw new Error("Missing required email fields: to, subject, html");
  }

  // Resend returns API errors instead of throwing them, so we throw them ourselves.
  const { data, error } = await resend.emails.send({
    from: FROM_ADDRESS,
    to,
    subject,
    html,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data;
}
