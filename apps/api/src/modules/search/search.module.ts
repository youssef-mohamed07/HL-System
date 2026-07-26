import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SearchService } from './application/search.service';
import { SearchController } from './presentation/search.controller';

@Module({
  imports: [AuthModule],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
