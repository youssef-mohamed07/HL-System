import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TagsController } from './presentation/tags.controller';
import { TagsService } from './application/tags.service';
import { TagsRepository } from './infrastructure/tags.repository';

@Module({
  imports: [AuthModule],
  controllers: [TagsController],
  providers: [TagsService, TagsRepository],
  exports: [TagsService],
})
export class TagsModule {}
