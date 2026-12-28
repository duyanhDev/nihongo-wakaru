import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthGuard } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { cleanCast } from './cast';
import { LlmService } from './llm.service';
import { TopicDto } from './vocab.dto';

const MAX_TOPICS = 50;
const MAX_CAST_LINES = 60; // a dialogue longer than this is not one

/** A user's own topics. userId always comes from the session, so nobody can touch another user's topics. */
@Controller('vocab/topics')
@UseGuards(AuthGuard)
export class TopicsController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private llm: LlmService,
  ) {}

  /** Topics with their sentence counts, plus how many sentences have no topic. */
  @Get()
  async list(@Req() req: any) {
    const [rows, unassigned] = await Promise.all([
      this.prisma.topic.findMany({
        where: { userId: req.userId },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, dialogueCast: true, _count: { select: { sentences: true } } },
      }),
      this.prisma.sentence.count({ where: { userId: req.userId, topicId: null } }),
    ]);
    return { topics: rows.map((t) => ({ id: t.id, name: t.name, count: t._count.sentences, cast: t.dialogueCast })), unassigned };
  }

  @Post()
  @HttpCode(200)
  async create(@Req() req: any, @Body() dto: TopicDto) {
    const name = this.clean(dto.name);
    if ((await this.prisma.topic.count({ where: { userId: req.userId } })) >= MAX_TOPICS)
      throw new BadRequestException(`Tối đa ${MAX_TOPICS} chủ đề.`);
    const last = await this.prisma.topic.aggregate({ where: { userId: req.userId }, _max: { position: true } });
    try {
      const t = await this.prisma.topic.create({ data: { userId: req.userId, name, position: (last._max.position ?? 0) + 1 }, select: { id: true, name: true } });
      this.audit.log(req, 'topic_add', { target: name });
      return { ...t, count: 0 };
    } catch (e: any) {
      throw this.duplicate(e);
    }
  }

  @Patch(':id')
  async rename(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: TopicDto) {
    const name = this.clean(dto.name);
    try {
      const { count } = await this.prisma.topic.updateMany({ where: { id, userId: req.userId }, data: { name } });
      if (!count) throw new NotFoundException('Không tìm thấy chủ đề.');
    } catch (e: any) {
      throw this.duplicate(e);
    }
    this.audit.log(req, 'topic_edit', { target: `topic:${id}`, detail: { name } });
    return { id, name };
  }

  /** Asks the LLM who speaks each line of this topic (its sentences in the user's order) and saves the answer. `?reorder=1` also puts the lines in the right order. */
  @Post(':id/cast')
  @HttpCode(200)
  async castWithAi(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Query('reorder') reorder?: string) {
    const own = await this.prisma.topic.findFirst({ where: { id, userId: req.userId }, select: { id: true } });
    if (!own) throw new NotFoundException('Không tìm thấy chủ đề.');
    const lines = await this.prisma.sentence.findMany({
      where: { userId: req.userId, topicId: id },
      orderBy: [{ position: 'asc' }, { id: 'desc' }],
      take: MAX_CAST_LINES,
      select: { id: true, sentence: true, translation: true, position: true },
    });
    if (lines.length < 2) throw new BadRequestException('Chủ đề cần ít nhất 2 câu để phân vai.');
    const { cast, order } = await this.llm.cast(lines, reorder === '1');
    await this.prisma.topic.updateMany({ where: { id, userId: req.userId }, data: { dialogueCast: cast as any } });
    if (order) {
      // The lines keep the positions they already occupy; only which line sits where changes, so other topics' places are untouched.
      const at = new Map(lines.map((l) => [l.id, l.position]));
      const moves = order.map((sid, i) => ({ sid, position: lines[i].position })).filter((m) => at.get(m.sid) !== m.position);
      await this.prisma.$transaction(moves.map((m) => this.prisma.sentence.update({ where: { id: m.sid }, data: { position: m.position } })));
    }
    this.audit.log(req, 'topic_cast', { target: `topic:${id}`, detail: { reorder: reorder === '1', reordered: !!order } });
    return { ...cast, reordered: !!order };
  }

  /** The user edits the speakers' names or emoji by hand. */
  @Put(':id/cast')
  async saveCast(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    const cast = cleanCast(body);
    const { count } = await this.prisma.topic.updateMany({ where: { id, userId: req.userId }, data: { dialogueCast: cast as any } });
    if (!count) throw new NotFoundException('Không tìm thấy chủ đề.');
    return cast;
  }

  /** The sentences stay (as Chưa phân loại) unless `withSentences=1`. */
  @Delete(':id')
  async remove(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Query('withSentences') withSentences?: string) {
    const own = await this.prisma.topic.findFirst({ where: { id, userId: req.userId }, select: { id: true } });
    if (!own) throw new NotFoundException('Không tìm thấy chủ đề.');
    if (withSentences === '1') await this.prisma.sentence.deleteMany({ where: { userId: req.userId, topicId: id } });
    await this.prisma.topic.delete({ where: { id } });
    this.audit.log(req, 'topic_remove', { target: `topic:${id}`, detail: { withSentences: withSentences === '1' } });
  }

  private clean(name: string) {
    const n = name.trim().replace(/\s+/g, ' ');
    if (!n) throw new BadRequestException('Tên chủ đề không được để trống.');
    return n;
  }

  private duplicate(e: any) {
    return e?.code === 'P2002' ? new ConflictException('Đã có chủ đề tên này.') : e;
  }
}
