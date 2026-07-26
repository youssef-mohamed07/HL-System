import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CalendarService } from './application/calendar.service';
import { CalendarController } from './presentation/calendar.controller';

@Module({
  imports: [AuthModule],
  controllers: [CalendarController],
  providers: [CalendarService],
  exports: [CalendarService],
})
export class CalendarModule {}
