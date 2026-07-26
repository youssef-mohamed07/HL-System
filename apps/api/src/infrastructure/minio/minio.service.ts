import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as Minio from 'minio';
import { loadApiEnv } from '@hl/config';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly client: Minio.Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor() {
    const env = loadApiEnv();
    this.bucket = env.MINIO_BUCKET;
    this.publicBaseUrl =
      env.MINIO_PUBLIC_URL ??
      `${env.MINIO_USE_SSL ? 'https' : 'http'}://${env.MINIO_ENDPOINT}:${env.MINIO_PORT}`;
    this.client = new Minio.Client({
      endPoint: env.MINIO_ENDPOINT,
      port: env.MINIO_PORT,
      useSSL: env.MINIO_USE_SSL,
      accessKey: env.MINIO_ACCESS_KEY,
      secretKey: env.MINIO_SECRET_KEY,
    });
  }

  async onModuleInit() {
    try {
      const exists = await this.client.bucketExists(this.bucket);
      if (!exists) {
        await this.client.makeBucket(this.bucket, 'us-east-1');
        this.logger.log(`Created MinIO bucket: ${this.bucket}`);
      }
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucket}/*`],
          },
        ],
      };
      await this.client.setBucketPolicy(this.bucket, JSON.stringify(policy));
    } catch (error) {
      this.logger.warn(
        `MinIO unavailable at boot (will retry on use): ${(error as Error).message}`,
      );
    }
  }

  getBucket(): string {
    return this.bucket;
  }

  publicObjectUrl(objectKey: string): string {
    return `${this.publicBaseUrl.replace(/\/$/, '')}/${this.bucket}/${objectKey
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`;
  }

  async putObject(objectKey: string, data: Buffer, mimeType: string) {
    await this.client.putObject(this.bucket, objectKey, data, data.length, {
      'Content-Type': mimeType,
    });
  }

  async presignedPutUrl(objectKey: string, expirySeconds = 900): Promise<string> {
    return this.client.presignedPutObject(this.bucket, objectKey, expirySeconds);
  }

  async presignedGetUrl(objectKey: string, expirySeconds = 900): Promise<string> {
    return this.client.presignedGetObject(this.bucket, objectKey, expirySeconds);
  }
}
