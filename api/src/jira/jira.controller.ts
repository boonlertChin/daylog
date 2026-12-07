import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { SignedInGuard } from '../auth/guards';
import { JiraService, WorklogInput } from './jira.service';

@Controller('api/jira')
@UseGuards(SignedInGuard)
export class JiraController {
  constructor(private readonly jira: JiraService) {}

  @Post('search')
  search(@Body() b: { jql: string; fields?: string[]; maxResults?: number }) {
    return this.jira.search(b.jql, b.fields, b.maxResults);
  }

  @Get('myself')
  myself() {
    return this.jira.myself();
  }

  @Get('issue/:key/worklog')
  worklogs(@Param('key') key: string, @Query('startedAfter') a?: string, @Query('startedBefore') b?: string) {
    return this.jira.worklogs(key, a, b);
  }

  @Post('issue/:key/worklog')
  add(@Param('key') key: string, @Body() body: WorklogInput) {
    return this.jira.saveWorklog(key, body);
  }

  @Put('issue/:key/worklog/:id')
  edit(@Param('key') key: string, @Param('id') id: string, @Body() body: WorklogInput) {
    return this.jira.saveWorklog(key, body, id);
  }
}
