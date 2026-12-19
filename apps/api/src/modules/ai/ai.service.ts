import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { calculateInvoice } from '@prompttoinvoice/invoice-engine';
import { aiExtractedInvoiceSchema, aiGenerateInvoiceSchema } from '@prompttoinvoice/validation';
import { PrismaService } from '../../database/prisma.service';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { AuditService } from '../audit/audit.module';
import { extractInvoiceWithDevFallback } from './ai-fallback.util';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly audit: AuditService,
  ) {}

  async generateInvoiceDraft(
    organizationId: string,
    userId: string,
    input: z.infer<typeof aiGenerateInvoiceSchema>,
  ) {
    await this.entitlements.assertMonthlyAiLimit(organizationId);

    const promptVersion = process.env.AI_PROMPT_VERSION || 'v1.0.0';
    const openAiKey = process.env.OPENAI_API_KEY;
    const model = openAiKey ? process.env.OPENAI_MODEL || 'gpt-4o-mini' : 'dev-fallback-extractor';

    let rawJson: unknown = null;
    let promptTokens = 0;
    let completionTokens = 0;
    let totalTokens = 0;
    let estimatedCostUsd = 0;

    if (openAiKey) {
      const openAiResult = await this.callOpenAi(openAiKey, model, input);
      rawJson = openAiResult.parsed;
      promptTokens = openAiResult.promptTokens;
      completionTokens = openAiResult.completionTokens;
      totalTokens = openAiResult.totalTokens;
      estimatedCostUsd = (promptTokens * 0.00015 + completionTokens * 0.0006) / 1000;
    } else {
      this.logger.warn('OPENAI_API_KEY not configured; using development fallback extractor.');
      rawJson = extractInvoiceWithDevFallback(input.prompt);
    }

    const validated = aiExtractedInvoiceSchema.safeParse(rawJson);

    const generation = await this.prisma.aIGeneration.create({
      data: {
        organizationId,
        userId,
        prompt: input.prompt,
        promptVersion,
        model,
        rawResponseJson: rawJson as Prisma.InputJsonValue,
        extractedJson: validated.success ? (validated.data as Prisma.InputJsonValue) : Prisma.JsonNull,
        validationPassed: validated.success,
        errorMessage: validated.success ? null : validated.error.message,
      },
    });

    await this.prisma.aIUsageRecord.create({
      data: {
        organizationId,
        aiGenerationId: generation.id,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd: new Prisma.Decimal(estimatedCostUsd.toFixed(6)),
      },
    });

    if (!validated.success) {
      throw new Error(`AI output failed schema validation: ${validated.error.message}`);
    }

    const extracted = validated.data;

    // Match client in organization by name/company if present
    let matchedClient = null;
    if (extracted.clientName) {
      matchedClient = await this.prisma.client.findFirst({
        where: {
          organizationId,
          archivedAt: null,
          OR: [
            { name: { contains: extracted.clientName, mode: 'insensitive' } },
            { companyName: { contains: extracted.clientName, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, companyName: true, email: true, currency: true },
      });
    }

    // Authoritative deterministic calculation (NEVER computed by AI)
    const today = new Date();
    const issueDate = extracted.issueDate || today.toISOString().slice(0, 10);
    const termsDays = extracted.paymentTermsDays ?? 15;
    const dueDate =
      extracted.dueDate ||
      new Date(new Date(issueDate).getTime() + termsDays * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

    const calculation =
      extracted.items.length > 0
        ? calculateInvoice({
            currency: extracted.currency,
            items: extracted.items,
            discountType: extracted.discountType,
            discountValue: extracted.discountValue,
            taxMode: extracted.taxMode ?? 'EXCLUSIVE',
            invoiceTaxes:
              extracted.taxRate && Number(extracted.taxRate) > 0
                ? [{ label: extracted.taxLabel || 'Tax', rate: extracted.taxRate }]
                : [],
          })
        : null;

    await this.audit.log({
      organizationId,
      userId,
      action: 'AI_INVOICE_GENERATED',
      resourceType: 'AIGeneration',
      resourceId: generation.id,
      metadata: { model, promptVersion, totalTokens },
    });

    return {
      aiGenerationId: generation.id,
      model,
      promptVersion,
      extracted,
      matchedClient,
      issueDate,
      dueDate,
      calculation,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd,
      },
    };
  }

  private async callOpenAi(
    apiKey: string,
    model: string,
    input: z.infer<typeof aiGenerateInvoiceSchema>,
  ) {
    const systemPrompt = [
      'You are an invoice data extraction assistant for PromptToInvoice.',
      'Extract structured invoice fields from the user prompt.',
      'NEVER calculate totals, subtotals, or tax amounts — only extract quantities, unit prices, discount rates, and tax rates.',
      'Return valid JSON matching the requested schema.',
    ].join(' ');

    const messages = [
      { role: 'system', content: systemPrompt },
      ...(input.conversationHistory ?? []),
      {
        role: 'user',
        content: input.currentDraft
          ? `Current draft JSON: ${JSON.stringify(input.currentDraft)}\n\nUser update: ${input.prompt}`
          : input.prompt,
      },
    ];

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
      usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    };

    const content = data.choices?.[0]?.message?.content || '{}';
    return {
      parsed: JSON.parse(content),
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      totalTokens: data.usage?.total_tokens ?? 0,
    };
  }
}
