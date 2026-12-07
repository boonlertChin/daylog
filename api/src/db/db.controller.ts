import { Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { SignedInGuard } from '../auth/guards';
import { DbService } from './db.service';

@Controller('api/db')
@UseGuards(SignedInGuard)
export class DbController {
  constructor(private readonly db: DbService) {}

  @Get(':col') list(@Param('col') col: string) {
    return this.db.list(col);
  }
  @Post(':col') add(@Param('col') col: string, @Body() body: unknown) {
    return this.db.add(col, body);
  }
  @Put(':col/:id') set(@Param('col') col: string, @Param('id') id: string, @Body() body: unknown) {
    return this.db.set(col, id, body);
  }
  @Patch(':col/:id') update(@Param('col') col: string, @Param('id') id: string, @Body() body: unknown) {
    return this.db.update(col, id, body);
  }
  @Delete(':col/:id') remove(@Param('col') col: string, @Param('id') id: string) {
    return this.db.delete(col, id);
  }
}
