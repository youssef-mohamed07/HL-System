import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RealtimeModule } from '../../infrastructure/realtime/realtime.module';
import { ProjectsService } from './application/projects.service';
import { ProjectsRepository } from './infrastructure/projects.repository';
import { DeliverablesController } from './presentation/deliverables.controller';
import { ProjectsController } from './presentation/projects.controller';
import { TasksController } from './presentation/tasks.controller';
import { ProjectWorkspaceController } from './presentation/workspace.controller';

@Module({
  imports: [AuthModule, RealtimeModule, NotificationsModule, forwardRef(() => ApprovalsModule)],
  controllers: [
    ProjectsController,
    TasksController,
    DeliverablesController,
    ProjectWorkspaceController,
  ],
  providers: [ProjectsService, ProjectsRepository],
  exports: [ProjectsService],
})
export class ProjectsModule {}
