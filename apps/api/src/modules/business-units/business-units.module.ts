import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BusinessUnitsController } from './presentation/business-units.controller';
import { BusinessUnitsService } from './application/business-units.service';
import { BusinessUnitsRepository } from './infrastructure/business-units.repository';

@Module({
  imports: [AuthModule],
  controllers: [BusinessUnitsController],
  providers: [BusinessUnitsService, BusinessUnitsRepository],
  exports: [BusinessUnitsService],
})
export class BusinessUnitsModule {}
