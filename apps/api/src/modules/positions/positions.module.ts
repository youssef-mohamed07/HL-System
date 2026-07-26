import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PositionsController } from './presentation/positions.controller';
import { PositionsService } from './application/positions.service';
import { PositionsRepository } from './infrastructure/positions.repository';

@Module({
  imports: [AuthModule],
  controllers: [PositionsController],
  providers: [PositionsService, PositionsRepository],
  exports: [PositionsService],
})
export class PositionsModule {}
