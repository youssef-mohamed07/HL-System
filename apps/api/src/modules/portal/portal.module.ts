import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PortalService } from './application/portal.service';
import { PortalController } from './presentation/portal.controller';

@Module({
  imports: [AuthModule],
  controllers: [PortalController],
  providers: [PortalService],
  exports: [PortalService],
})
export class PortalModule {}
