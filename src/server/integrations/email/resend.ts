import "server-only";
import { Resend } from "resend";
import type { EmailMessage, EmailProvider } from "./types";

export class ResendEmailProvider implements EmailProvider {
  private readonly client: Resend;
  private readonly from: string;

  constructor(apiKey: string, from: string) {
    this.client = new Resend(apiKey);
    this.from = from;
  }

  async send(message: EmailMessage): Promise<void> {
    const { error } = await this.client.emails.send({
      from: this.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: message.replyTo,
    });

    if (error) {
      console.error("[email:resend] Email delivery failed:", {
        name: error.name,
        statusCode: error.statusCode,
        message: error.message,
        from: this.from,
      });
      throw new Error(`Email delivery failed (${error.name}): ${error.message}`);
    }
  }
}
