import { Module } from '@nestjs/common';
import { RbacController } from './presentation/rbac.controller';
import { RbacService } from './application/rbac.service';
import { RbacRepository } from './infrastructure/rbac.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [RbacController],
  providers: [RbacService, RbacRepository],
  exports: [RbacService],
})
export class RbacModule {}
