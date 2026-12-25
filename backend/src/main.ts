import 'reflect-metadata';
import './env'; // must stay first: loads ../.env.production before anything reads process.env
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // FRONTEND_ORIGIN may list several origins separated by commas; trailing slashes are ignored.
  const origins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000').split(',').map((o) => o.trim().replace(/\/+$/, ''));
  app.enableCors({ origin: origins });
  app.useGlobalPipes(new ValidationPipe());
  await app.listen(process.env.PORT || 3001);
}
bootstrap();
