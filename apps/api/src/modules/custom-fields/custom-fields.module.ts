import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CustomFieldsController } from './presentation/custom-fields.controller';
import { CustomFieldsService } from './application/custom-fields.service';
import { CustomFieldsRepository } from './infrastructure/custom-fields.repository';

@Module({
  imports: [AuthModule],
  controllers: [CustomFieldsController],
  providers: [CustomFieldsService, CustomFieldsRepository],
  exports: [CustomFieldsService],
})
export class CustomFieldsModule {}
