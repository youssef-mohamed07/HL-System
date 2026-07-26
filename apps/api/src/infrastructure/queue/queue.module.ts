import { Global, Module } from '@nestjs/common';
import { QueueService } from './queue.service';
import { EmailProcessor } from '../../workers/email.processor';

@Global()
@Module({
  providers: [QueueService, EmailProcessor],
  exports: [QueueService],
})
export class QueueModule {}
