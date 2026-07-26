import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BriefsService } from './application/briefs.service';
import { BriefsController } from './presentation/briefs.controller';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [BriefsController],
  providers: [BriefsService],
  exports: [BriefsService],
})
export class BriefsModule {}
