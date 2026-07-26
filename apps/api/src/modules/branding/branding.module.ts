import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BrandingService } from './application/branding.service';
import { BrandingController } from './presentation/branding.controller';

@Module({
  imports: [AuthModule],
  controllers: [BrandingController],
  providers: [BrandingService],
  exports: [BrandingService],
})
export class BrandingModule {}
