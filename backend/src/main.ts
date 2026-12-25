import "reflect-metadata";
import "./env"; // must stay first: loads ../.env.production before anything reads process.env
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Browsers send Origin without a trailing slash; a pasted URL like "https://x.app/" would never match.
  const origin = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
  app.use(cookieParser());
  app.enableCors({ origin });
  app.useGlobalPipes(new ValidationPipe());
  await app.listen(process.env.PORT || 3001);
}
bootstrap();
