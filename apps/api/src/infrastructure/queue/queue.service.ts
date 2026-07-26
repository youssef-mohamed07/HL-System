import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { loadApiEnv } from '@hl/config';
import { RedisService } from '../redis/redis.service';

export const EMAIL_QUEUE = 'email';

export interface EmailJobPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly emailQueue: Queue<EmailJobPayload>;

  constructor(private readonly redis: RedisService) {
    const env = loadApiEnv();
    this.emailQueue = new Queue<EmailJobPayload>(EMAIL_QUEUE, {
      connection: this.redis.raw.duplicate(),
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 200,
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      },
    });
    this.logger.log(`BullMQ queues initialized (mail=${env.MAIL_ENABLED})`);
  }

  async enqueueEmail(payload: EmailJobPayload): Promise<void> {
    await this.emailQueue.add('send', payload);
  }

  getEmailQueue(): Queue<EmailJobPayload> {
    return this.emailQueue;
  }

  async onModuleDestroy() {
    await this.emailQueue.close();
  }
}
