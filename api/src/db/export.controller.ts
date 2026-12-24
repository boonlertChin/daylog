import { Controller, Get, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { SignedInGuard } from '../auth/guards';
import { COLLECTIONS, DbService } from './db.service';

/** Backup download, in the format `npm run import` reads. Tokens (kv) and sessions are never included. */
@Controller('api/export')
@UseGuards(SignedInGuard)
export class ExportController {
  constructor(private readonly db: DbService) {}

  @Get()
  download(@Res() res: Response) {
    const data = Object.fromEntries(COLLECTIONS.map((c) => [c, this.db.list(c)]));
    const day = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); // +07:00
    res.attachment(`daylog-export-${day}.json`).send(JSON.stringify(data, null, 2));
  }
}
