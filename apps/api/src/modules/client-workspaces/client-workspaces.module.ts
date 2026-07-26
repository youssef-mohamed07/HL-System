import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClientWorkspacesController } from './presentation/client-workspaces.controller';
import { ClientWorkspacesService } from './application/client-workspaces.service';
import { ClientWorkspacesRepository } from './infrastructure/client-workspaces.repository';

@Module({
  imports: [AuthModule],
  controllers: [ClientWorkspacesController],
  providers: [ClientWorkspacesService, ClientWorkspacesRepository],
  exports: [ClientWorkspacesService],
})
export class ClientWorkspacesModule {}
