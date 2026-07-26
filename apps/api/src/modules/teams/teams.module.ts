import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TeamsController } from './presentation/teams.controller';
import { TeamsService } from './application/teams.service';
import { TeamsRepository } from './infrastructure/teams.repository';
import { TeamMembersController } from './presentation/team-members.controller';
import { TeamMembersService } from './application/team-members.service';
import { TeamMembersRepository } from './infrastructure/team-members.repository';

@Module({
  imports: [AuthModule],
  controllers: [TeamsController, TeamMembersController],
  providers: [TeamsService, TeamsRepository, TeamMembersService, TeamMembersRepository],
  exports: [TeamsService, TeamMembersService],
})
export class TeamsModule {}
