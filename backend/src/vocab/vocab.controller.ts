import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { VocabService } from './vocab.service';

class SentenceDto {
  @IsString()
  @MaxLength(300)
  sentence: string;

  @IsString()
  @MaxLength(500)
  translation: string;
}

class ParseDto {
  @IsString()
  @MaxLength(300)
  text: string;
}

@Controller('vocab')
export class VocabController {
  constructor(private vocab: VocabService) {}

  @Get('sentences')
  sentences() {
    return this.vocab.sentences();
  }

  /** Lets the web push sentences it only has locally (looked up before the table existed, or served from its cache). */
  @Post('sentences')
  @HttpCode(200)
  saveSentence(@Body() dto: SentenceDto) {
    return this.vocab.saveSentence(dto.sentence, dto.translation);
  }

  @Post('parse')
  @HttpCode(200)
  parse(@Body() dto: ParseDto) {
    return this.vocab.parse(dto.text);
  }
}
