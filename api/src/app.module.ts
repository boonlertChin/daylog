import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth/auth.controller';
import { GithubStrategy } from './auth/github.strategy';
import { SessionSerializer } from './auth/session.serializer';
import { DbController } from './db/db.controller';
import { DbService } from './db/db.service';
import { JiraOAuthController } from './jira/jira-oauth.controller';
import { JiraOAuthService } from './jira/jira-oauth.service';
import { JiraController } from './jira/jira.controller';
import { JiraService } from './jira/jira.service';

@Module({
  imports: [PassportModule.register({ session: true })],
  controllers: [AuthController, DbController, JiraController, JiraOAuthController],
  providers: [GithubStrategy, SessionSerializer, DbService, JiraService, JiraOAuthService],
})
export class AppModule {}
