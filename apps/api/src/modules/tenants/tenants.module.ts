import { Module } from '@nestjs/common';
import { TenantsController } from './presentation/tenants.controller';
import { TenantsService } from './application/tenants.service';
import { TenantsRepository } from './infrastructure/tenants.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [TenantsController],
  providers: [TenantsService, TenantsRepository],
  exports: [TenantsService, TenantsRepository],
})
export class TenantsModule {}
