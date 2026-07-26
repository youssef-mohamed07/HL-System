import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WebsitesService } from './application/websites.service';
import { WebsitesController } from './presentation/websites.controller';

@Module({
  imports: [AuthModule],
  controllers: [WebsitesController],
  providers: [WebsitesService],
  exports: [WebsitesService],
})
export class WebsitesModule {}
