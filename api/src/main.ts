import 'dotenv/config';
import 'reflect-metadata';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import express from 'express';
import session from 'express-session';
import passport from 'passport';
import { AppModule } from './app.module';
import { DbService } from './db/db.service';
import { SqliteSessionStore } from './db/session.store';

async function bootstrap() {
  for (const k of ['SESSION_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_ALLOWED_USERS']) {
    if (!process.env[k]) throw new Error(`Missing env ${k} — copy api/.env.example to api/.env`);
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const prod = process.env.NODE_ENV === 'production';
  app.set('trust proxy', 1);
  app.use(
    session({
      store: new SqliteSessionStore(app.get(DbService)),
      secret: process.env.SESSION_SECRET!,
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 30 * 24 * 3600 * 1000 },
    }),
  );
  app.use(passport.initialize());
  app.use(passport.session());

  // Serve the built frontend (web/dist) — only to a signed-in user.
  const dist = join(__dirname, '..', '..', 'web', 'dist');
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/auth')) return next();
    if (!req.isAuthenticated()) return res.redirect('/auth/github');
    next();
  });
  app.use(express.static(dist));

  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  console.log(`daylog api on http://localhost:${port}`);
}
bootstrap();
