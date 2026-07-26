import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { loadApiEnv } from '@hl/config';
import { RedisService } from '../infrastructure/redis/redis.service';
import { EMAIL_QUEUE, type EmailJobPayload } from '../infrastructure/queue/queue.service';

/**
 * Foundation email worker — logs payloads locally; swap for SMTP/Nodemailer later.
 */
@Injectable()
export class EmailProcessor implements OnModuleInit {
  private readonly logger = new Logger(EmailProcessor.name);
  private worker?: Worker<EmailJobPayload>;

  constructor(private readonly redis: RedisService) {}

  onModuleInit() {
    const env = loadApiEnv();
    this.worker = new Worker<EmailJobPayload>(
      EMAIL_QUEUE,
      async (job) => {
        if (!env.MAIL_ENABLED) {
          this.logger.debug(`Mail disabled — skipped ${job.data.to}`);
          return;
        }
        // Local foundation: Mailpit-ready stub
        this.logger.log(
          `[email] to=${job.data.to} subject="${job.data.subject}" via ${env.SMTP_HOST}:${env.SMTP_PORT}`,
        );
      },
      { connection: this.redis.raw.duplicate() },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Email job ${job?.id} failed: ${err.message}`);
    });
  }
}
