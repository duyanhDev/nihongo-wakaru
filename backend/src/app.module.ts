import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { MeModule } from './me/me.module';
import { PrismaModule } from './prisma/prisma.module';
import { LlmService } from './vocab/llm.service';
import { TopicsController } from './vocab/topics.controller';
import { VocabController } from './vocab/vocab.controller';
import { VocabService } from './vocab/vocab.service';

@Module({
  imports: [PrismaModule, AuditModule, AuthModule, MeModule, AdminModule],
  controllers: [VocabController, TopicsController],
  providers: [LlmService, VocabService],
})
export class AppModule {}
