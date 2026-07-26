import { Module } from '@nestjs/common';
import { StorageController } from './presentation/storage.controller';
import { StorageService } from './application/storage.service';
import { StorageRepository } from './infrastructure/storage.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [StorageController],
  providers: [StorageService, StorageRepository],
  exports: [StorageService],
})
export class StorageModule {}
