import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ServicesController } from './presentation/services.controller';
import { ServicesService } from './application/services.service';
import { ServicesRepository } from './infrastructure/services.repository';

@Module({
  imports: [AuthModule],
  controllers: [ServicesController],
  providers: [ServicesService, ServicesRepository],
  exports: [ServicesService],
})
export class ServicesModule {}
