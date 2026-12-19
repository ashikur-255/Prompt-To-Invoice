import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });
dotenv.config();
import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';

const QUEUE_NAMES = [
  'pdf-generation',
  'email-delivery',
  'payment-reconciliation',
  'invoice-reminders',
  'recurring-invoices',
  'subscription-sync',
] as const;

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: 100,
  removeOnFail: false, // Retain failed jobs in failed set for dead-letter inspection
};

async function startWorker() {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const connection = new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });

  connection.on('error', (err) => {
    console.warn('[Worker] Redis connection error:', err.message);
  });

  const workers: Worker[] = [];

  for (const queueName of QUEUE_NAMES) {
    const worker = new Worker(
      queueName,
      async (job: Job) => {
        console.log(`[Worker:${queueName}] Processing job ${job.id} (${job.name})`);
        return { processed: true, queue: queueName, jobId: job.id };
      },
      {
        connection,
        concurrency: 5,
      },
    );

    worker.on('failed', (job, err) => {
      const isDeadLetter = job && job.attemptsMade >= (job.opts.attempts ?? 3);
      console.error(
        `[Worker:${queueName}] ${isDeadLetter ? 'DEAD-LETTER' : 'Retryable'} failure on job ${job?.id}:`,
        err.message,
      );
    });

    workers.push(worker);
  }

  console.log(`[Worker] Initialized ${workers.length} BullMQ queues: ${QUEUE_NAMES.join(', ')}`);

  const shutdown = async () => {
    console.log('[Worker] Shutting down gracefully...');
    await Promise.all(workers.map((w) => w.close()));
    await connection.quit();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker().catch((err) => {
  console.error('[Worker] Fatal startup error:', err);
  process.exit(1);
});
