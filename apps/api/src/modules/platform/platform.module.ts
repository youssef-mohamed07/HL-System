import { Module } from '@nestjs/common';
import { PlatformController } from './presentation/platform.controller';
import { PlatformService } from './application/platform.service';
import { PlatformRepository } from './infrastructure/platform.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [PlatformController],
  providers: [PlatformService, PlatformRepository],
  exports: [PlatformService],
})
export class PlatformModule {}
