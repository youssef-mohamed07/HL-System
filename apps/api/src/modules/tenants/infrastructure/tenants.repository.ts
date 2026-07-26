import { Injectable } from '@nestjs/common';
import { Prisma } from '@hl/database';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';

@Injectable()
export class TenantsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.db.tenant.findUnique({
      where: { id },
      include: { plan: true },
    });
  }

  findBySlug(slug: string) {
    return this.prisma.db.tenant.findUnique({ where: { slug } });
  }

  updateBranding(id: string, branding: Prisma.InputJsonValue) {
    return this.prisma.db.tenant.update({
      where: { id },
      data: { branding },
    });
  }

  updateSettings(id: string, data: { name?: string }) {
    return this.prisma.db.tenant.update({
      where: { id },
      data,
    });
  }
}
