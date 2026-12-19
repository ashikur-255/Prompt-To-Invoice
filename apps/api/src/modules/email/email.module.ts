import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface SendEmailInput {
  organizationId: string;
  invoiceId?: string;
  to: string;
  subject: string;
  html: string;
  templateName: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly prisma: PrismaService) {}

  async send(input: SendEmailInput) {
    const resendKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || 'PromptToInvoice <noreply@prompttoinvoice.local>';

    let provider = 'DEV_MOCK_LOGGER';
    let providerMessageId: string | null = null;
    let status = 'SENT';
    let errorMessage: string | null = null;

    if (resendKey) {
      provider = 'RESEND';
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from,
            to: [input.to],
            subject: input.subject,
            html: input.html,
          }),
        });
        if (!res.ok) {
          throw new Error(await res.text());
        }
        const data = (await res.json()) as { id?: string };
        providerMessageId = data.id ?? null;
      } catch (err) {
        status = 'FAILED';
        errorMessage = (err as Error).message;
        this.logger.error(`Resend email failed: ${errorMessage}`);
      }
    } else {
      providerMessageId = `dev-${Date.now()}`;
      this.logger.log(`[DEV EMAIL] To: ${input.to} | Subject: ${input.subject}`);
    }

    const log = await this.prisma.emailLog.create({
      data: {
        organizationId: input.organizationId,
        invoiceId: input.invoiceId ?? null,
        recipientEmail: input.to,
        subject: input.subject,
        templateName: input.templateName,
        provider,
        providerMessageId,
        status,
        errorMessage,
      },
    });

    return log;
  }
}

@Global()
@Module({
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
