import 'reflect-metadata';
import './env'; // must stay first: loads ../.env.production before anything reads process.env
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
<<<<<<< HEAD
  // FRONTEND_ORIGIN may list several origins separated by commas; trailing slashes are ignored.
  const origins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000').split(',').map((o) => o.trim().replace(/\/+$/, ''));
  app.enableCors({ origin: origins });
=======
  // Browsers send Origin without a trailing slash; a pasted URL like "https://x.app/" would never match.
  const origin = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000').trim().replace(/\/+$/, '');
  app.enableCors({ origin });
>>>>>>> 81857600320a880eecc26d02760efd2995a6d9e0
  app.useGlobalPipes(new ValidationPipe());
  await app.listen(process.env.PORT || 3001);
}
bootstrap();
