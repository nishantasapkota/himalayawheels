export type EmailMessage = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}
