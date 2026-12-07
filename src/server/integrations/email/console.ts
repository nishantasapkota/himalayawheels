import "server-only";
import type { EmailMessage, EmailProvider } from "./types";

/**
 * Development/test email adapter. Logs the recipient, subject and plain text
 * body to stdout so verification/reset links can be clicked locally without
 * an external mail service. Never permitted in production (enforced by env.ts).
 */
export class ConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<void> {
    const recipients = Array.isArray(message.to) ? message.to.join(", ") : message.to;
    console.info(
      [
        "--- [EMAIL:console] ---",
        `To: ${recipients}`,
        `Subject: ${message.subject}`,
        message.text,
        "-----------------------",
      ].join("\n"),
    );
  }
}
