import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { VocabItem } from '../vocab/types';
import { ensureWord, wordItem } from '../vocab/word-store';

/** A user's own saved words. The words themselves are shared, so a saved list always shows their latest (possibly edited) version. */
@Injectable()
export class MeService {
  constructor(private prisma: PrismaService) {}

  async words(userId: number): Promise<VocabItem[]> {
    const rows = await this.prisma.userSavedWord.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, include: { word: true } });
    return rows.map((r) => wordItem(r.word));
  }

  async saveWord(userId: number, w: VocabItem) {
    const { id: wordId } = await ensureWord(this.prisma, w);
    await this.prisma.userSavedWord.upsert({ where: { userId_wordId: { userId, wordId } }, create: { userId, wordId }, update: {} });
  }

  async removeWord(userId: number, surface: string, dictionaryForm: string) {
    await this.prisma.userSavedWord.deleteMany({ where: { userId, word: { surface, dictionaryForm } } });
  }
}
