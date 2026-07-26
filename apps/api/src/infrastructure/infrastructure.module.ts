import { Global, Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { QueueModule } from './queue/queue.module';
import { MinioModule } from './minio/minio.module';

@Global()
@Module({
  imports: [PrismaModule, RedisModule, QueueModule, MinioModule],
  exports: [PrismaModule, RedisModule, QueueModule, MinioModule],
})
export class InfrastructureModule {}
