import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthGuard } from '../auth/auth.guard';
import { AddSentenceDto, EditItemDto, EditTranslationDto, MoveDto, RemoveItemDto, SentenceTopicDto, TranslationDto } from './vocab.dto';
import { llmModels } from './llm.service';
import { VocabService } from './vocab.service';

class ParseDto {
  @IsString()
  @MaxLength(300)
  text: string;

  @IsOptional()
  @IsInt()
  topicId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  model?: string;
}

@Controller('vocab')
export class VocabController {
  constructor(
    private vocab: VocabService,
    private audit: AuditService,
  ) {}

  /** The signed-in user's own catalog, one page at a time (`page` starts at 1). Guests get 401. */
  @Get('sentences')
  @UseGuards(AuthGuard)
  sentences(@Req() req: any, @Query('page', new ParseIntPipe({ optional: true })) page?: number, @Query('topicId') topicId?: string, @Query('q') q?: string) {
    if (topicId !== undefined && topicId !== 'none' && !/^\d+$/.test(topicId)) throw new BadRequestException('topicId không hợp lệ.');
    return this.vocab.sentences(req.userId, Math.max(1, page ?? 1), topicId === undefined || topicId === 'none' ? topicId : Number(topicId), q?.trim().slice(0, 50) || undefined);
  }

  @Post('sentences')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async add(@Req() req: any, @Body() dto: AddSentenceDto) {
    const row = await this.vocab.add(req.userId, dto.text, dto.topicId);
    this.audit.log(req, 'sentence_add', { target: dto.text });
    return row;
  }

  // The two item routes come before `sentences/:id`, or "item" would be read as an id.
  @Post('sentences/item')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async addItem(@Req() req: any, @Body() dto: EditItemDto) {
    await this.vocab.addItem(req.userId, dto.sentence, dto.index, dto.item);
    this.audit.log(req, 'item_add', { target: dto.sentence, detail: { word: dto.item.surface } });
  }

  @Patch('sentences/item')
  @UseGuards(AuthGuard)
  async editItem(@Req() req: any, @Body() dto: EditItemDto) {
    const saved = await this.vocab.editItem(req.userId, dto.sentence, dto.index, dto.item, dto.from);
    this.audit.log(req, 'item_edit', { target: dto.sentence, detail: { word: dto.item.surface, ...(dto.from && dto.from !== dto.item.surface && { from: dto.from }) } });
    return saved;
  }

  @Delete('sentences/item')
  @UseGuards(AuthGuard)
  async removeItem(@Req() req: any, @Query() q: RemoveItemDto) {
    await this.vocab.removeItem(req.userId, q.sentence, Number(q.index), q.surface);
    this.audit.log(req, 'item_remove', { target: q.sentence, detail: { word: q.surface } });
  }

  @Patch('sentences/:id')
  @UseGuards(AuthGuard)
  async editTranslationById(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: EditTranslationDto) {
    await this.vocab.editTranslationById(req.userId, id, dto.translation);
    this.audit.log(req, 'translation_edit', { target: `sentence:${id}` });
  }

  @Patch('sentences/:id/topic')
  @UseGuards(AuthGuard)
  async setTopic(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: SentenceTopicDto) {
    await this.vocab.setTopic(req.userId, id, dto.topicId);
    this.audit.log(req, 'sentence_topic', { target: `sentence:${id}`, detail: { topicId: dto.topicId } });
  }

  @Patch('sentences/:id/move')
  @UseGuards(AuthGuard)
  async move(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: MoveDto) {
    if (dto.beforeId !== undefined) await this.vocab.moveBefore(req.userId, id, dto.beforeId);
    else if (dto.afterId !== undefined) await this.vocab.move(req.userId, id, dto.afterId);
    else throw new BadRequestException('Thiếu vị trí mới.');
    this.audit.log(req, 'sentence_move', { target: `sentence:${id}`, detail: { afterId: dto.afterId, beforeId: dto.beforeId } });
  }

  @Delete('sentences/:id')
  @UseGuards(AuthGuard)
  async remove(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    await this.vocab.remove(req.userId, id);
    this.audit.log(req, 'sentence_remove', { target: `sentence:${id}` });
  }

  @Patch('sentences')
  @UseGuards(AuthGuard)
  async editTranslation(@Req() req: any, @Body() dto: TranslationDto) {
    await this.vocab.editTranslation(req.userId, dto.sentence, dto.translation);
    this.audit.log(req, 'translation_edit', { target: dto.sentence });
  }

  @Post('parse')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  parse(@Req() req: any, @Body() dto: ParseDto) {
    return this.vocab.parse(dto.text, req.userId, dto.topicId, dto.model);
  }

  /** Models the analysis screen offers; the first is the default. */
  @Get('models')
  @UseGuards(AuthGuard)
  models() {
    return { models: llmModels() };
  }
}
