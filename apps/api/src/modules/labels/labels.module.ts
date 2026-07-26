import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LabelsController } from './presentation/labels.controller';
import { LabelsService } from './application/labels.service';
import { LabelsRepository } from './infrastructure/labels.repository';

@Module({
  imports: [AuthModule],
  controllers: [LabelsController],
  providers: [LabelsService, LabelsRepository],
  exports: [LabelsService],
})
export class LabelsModule {}
