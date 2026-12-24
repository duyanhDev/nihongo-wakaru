import { Module } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { JapaneseTokenizerService } from './vocab/japanese-tokenizer.service';
import { LlmService } from './vocab/llm.service';
import { VocabController } from './vocab/vocab.controller';
import { VocabService } from './vocab/vocab.service';

@Module({
  controllers: [VocabController],
  providers: [PrismaService, JapaneseTokenizerService, LlmService, VocabService],
})
export class AppModule {}
