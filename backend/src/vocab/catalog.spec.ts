import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from './llm.service';

const sentence = 'ゆっくりはなしてください'; // what "Yukkuri hanashite kudasai" is stored as
const stored = (meaning: string) => ({
  surface: 'ゆっくり', dictionary_form: 'ゆっくり', kanji: null, kana: 'ゆっくり', romaji: 'yukkuri', surface_romaji: 'yukkuri',
  meaning_vi: meaning, part_of_speech: 'Trạng từ', part_of_speech_color: 'teal', grammar_note: '', example: '', example_vi: '',
});
const llmReply = {
  translation: 'Xin nói chậm thôi ạ!',
  words: [
    { surface: 'ゆっくり', reading: 'ゆっくり', dictionary_form: 'ゆっくり', kanji: null, kana: 'ゆっくり', meaning_vi: 'Chậm rãi', part_of_speech: 'Trạng từ', part_of_speech_color: 'teal', grammar_note: 'x' },
    { surface: 'はなして', reading: 'はなして', dictionary_form: 'はなす', kanji: '話す', kana: 'はなす', meaning_vi: 'Nói', part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: 'y' },
    { surface: 'ください', reading: 'ください', dictionary_form: 'くださる', kanji: '下さる', kana: 'くださる', meaning_vi: 'Làm ơn', part_of_speech: 'Cách nói lịch sự', part_of_speech_color: 'purple', grammar_note: 'z' },
  ],
};
const roles: Record<number, string> = { 1: 'user', 2: 'editor', 3: 'admin' };

describe('per-user catalog', () => {
  let app: any;
  let cookie: (id: number) => string;
  const generate = jest.fn(async () => ({ text: JSON.stringify(llmReply) }));
  const prisma: any = {
    sentence: { findUnique: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn(), deleteMany: jest.fn(), aggregate: jest.fn() },
    $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
    word: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
    user: { findUnique: jest.fn(async ({ where }: any) => (roles[where.id] ? { role: roles[where.id] } : null)) },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.GEMINI_API_KEY = 'test';
    process.env.DATABASE_URL = 'x'; // never connects: PrismaService is faked
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(prisma).compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    (app.get(LlmService) as any).client = { models: { generateContent: generate } };
    const jwt = app.get(JwtService, { strict: false });
    const tokens: Record<number, string> = {};
    for (const id of [1, 2, 3, 99]) tokens[id] = await jwt.signAsync({ sub: id }, { secret: 'test-secret' });
    cookie = (id) => `session=${tokens[id]}`;
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.word.findMany.mockResolvedValue([]);
    prisma.word.upsert.mockResolvedValue({ id: 1, data: {} });
    prisma.sentence.aggregate.mockResolvedValue({ _min: { position: -5000 } });
    prisma.sentence.count.mockResolvedValue(0);
  });

  const api = () => request(app.getHttpServer());
  const parse = (id = 1) => api().post('/vocab/parse').set('Cookie', cookie(id)).send({ text: 'Yukkuri hanashite kudasai' }).expect(200);

  it('answers a sentence this user analysed before from their catalog, with the latest edits and no LLM call', async () => {
    prisma.sentence.findUnique.mockResolvedValue({ sentence, translation: 'Bản dịch đã sửa', result: { translation: 'cũ', items: [stored('Chậm rãi')] } });
    prisma.word.findMany.mockResolvedValue([{ surface: 'ゆっくり', dictionaryForm: 'ゆっくり', data: stored('Từ đã sửa') }]);
    const res = await parse();
    expect(res.body.translation).toBe('Bản dịch đã sửa');
    expect(res.body.items[0].meaning_vi).toBe('Từ đã sửa');
    expect(generate).not.toHaveBeenCalled();
    expect(prisma.sentence.findUnique).toHaveBeenCalledWith({ where: { userId_sentence: { userId: 1, sentence } } });
  });

  it('analyses a new sentence once, stores it, and never overwrites shared words', async () => {
    prisma.sentence.findUnique.mockResolvedValue(null);
    const res = await parse();
    expect(res.body.items).toHaveLength(3);
    expect(generate).toHaveBeenCalledTimes(1);
    const created = prisma.sentence.create.mock.calls[0][0].data;
    expect(created).toMatchObject({ userId: 1, sentence, translation: 'Xin nói chậm thôi ạ!', position: -6000 }); // goes first
    expect(created.result.items).toHaveLength(3);
    expect(prisma.word.upsert.mock.calls.every(([a]: any) => Object.keys(a.update).length === 0)).toBe(true);
  });

  it('a guest is analysed every time and nothing is stored', async () => {
    await api().post('/vocab/parse').send({ text: 'Yukkuri hanashite kudasai' }).expect(200);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(prisma.sentence.findUnique).not.toHaveBeenCalled();
    expect(prisma.sentence.create).not.toHaveBeenCalled();
  });

  it('analyses again a sentence stored before `result` existed, and fills it in', async () => {
    prisma.sentence.findUnique.mockResolvedValue({ sentence, translation: 'cũ', result: null });
    await parse();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(prisma.sentence.update.mock.calls[0][0].data.result.items).toHaveLength(3);
  });

  it('lists only the signed-in user\'s catalog, one numbered page at a time', async () => {
    await api().get('/vocab/sentences').expect(401); // guests see no catalog
    const rows = Array.from({ length: 20 }, (_, i) => ({ id: 100 - i, sentence: 's', translation: 't', createdAt: new Date(), position: -i * 1000 }));
    prisma.sentence.findMany.mockResolvedValue(rows);
    prisma.sentence.count.mockResolvedValue(45);
    const res = await api().get('/vocab/sentences?page=3').set('Cookie', cookie(1)).expect(200);
    expect(res.body).toMatchObject({ total: 45, page: 3, pageSize: 20 });
    expect(res.body.items).toHaveLength(20);
    expect(prisma.sentence.findMany.mock.calls[0][0]).toMatchObject({ where: { userId: 1 }, orderBy: [{ position: 'asc' }, { id: 'desc' }], skip: 40, take: 20 });
    expect(prisma.sentence.count).toHaveBeenCalledWith({ where: { userId: 1 } });
    await api().get('/vocab/sentences?page=abc').set('Cookie', cookie(1)).expect(400);
  });

  describe('editing is for editors and admins only', () => {
    const edit = (c?: string) => {
      const r = api().put('/vocab/words').send(stored('Nghĩa mới'));
      return c ? r.set('Cookie', c) : r;
    };
    const translate = (c?: string) => {
      const r = api().patch('/vocab/sentences').send({ sentence, translation: 'Dịch mới' });
      return c ? r.set('Cookie', c) : r;
    };

    it('401 without a session, 403 for a plain user or a deleted account', async () => {
      await edit().expect(401);
      await translate().expect(401);
      await edit(cookie(1)).expect(403);
      await translate(cookie(1)).expect(403);
      await edit(cookie(99)).expect(403);
      expect(prisma.word.upsert).not.toHaveBeenCalled();
      expect(prisma.sentence.update).not.toHaveBeenCalled();
    });

    it('editor and admin change the shared word for everyone', async () => {
      for (const id of [2, 3]) await edit(cookie(id)).expect(200);
      const call = prisma.word.upsert.mock.calls[0][0];
      expect(call.update.data.meaning_vi).toBe('Nghĩa mới');
      expect(call.update.meaningVi).toBe('Nghĩa mới');
    });

    it('editor changes a translation in both the column and the stored result; unknown sentence is 404', async () => {
      prisma.sentence.findFirst.mockResolvedValue({ id: 1, sentence, translation: 'cũ', result: { translation: 'cũ', items: [] } });
      await translate(cookie(2)).expect(200);
      expect(prisma.sentence.findFirst).toHaveBeenCalledWith({ where: { userId: 2, sentence } });
      expect(prisma.sentence.update.mock.calls[0][0].data).toEqual({ translation: 'Dịch mới', result: { translation: 'Dịch mới', items: [] } });
      prisma.sentence.findFirst.mockResolvedValue(null);
      await translate(cookie(2)).expect(404);
    });
  });

  describe('managing the catalog (editors and admins)', () => {
    const as = (id?: number) => (r: any) => (id ? r.set('Cookie', cookie(id)) : r);

    it('every action is closed to anonymous visitors and plain users', async () => {
      const calls = [
        () => api().post('/vocab/sentences').send({ text: 'ゆっくり' }),
        () => api().patch('/vocab/sentences/1').send({ translation: 'x' }),
        () => api().patch('/vocab/sentences/1/move').send({ afterId: null }),
        () => api().delete('/vocab/sentences/1'),
      ];
      for (const call of calls) {
        await call().expect(401);
        await as(1)(call()).expect(403);
      }
      expect(prisma.sentence.update).not.toHaveBeenCalled();
      expect(prisma.sentence.deleteMany).not.toHaveBeenCalled();
    });

    it('adds a sentence by analysing it, and answers with its catalog row', async () => {
      const row = { id: 9, sentence, translation: 'Xin nói chậm thôi ạ!', createdAt: new Date(), position: -6000 };
      prisma.sentence.findUnique.mockResolvedValueOnce(null).mockResolvedValue(row);
      const res = await as(2)(api().post('/vocab/sentences').send({ text: 'Yukkuri hanashite kudasai' })).expect(200);
      expect(generate).toHaveBeenCalledTimes(1);
      expect(res.body).toMatchObject({ id: 9, sentence });
    });

    it('add fails loudly when the sentence could not be stored', async () => {
      prisma.sentence.findUnique.mockResolvedValue(null);
      await as(2)(api().post('/vocab/sentences').send({ text: 'Yukkuri hanashite kudasai' })).expect(503);
    });

    it('edits a translation by id, in the column and the stored result', async () => {
      prisma.sentence.findFirst.mockResolvedValue({ id: 4, sentence, translation: 'cũ', result: { translation: 'cũ', items: [] } });
      await as(2)(api().patch('/vocab/sentences/4').send({ translation: 'Mới' })).expect(200);
      expect(prisma.sentence.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { translation: 'Mới', result: { translation: 'Mới', items: [] } } });
      await as(2)(api().patch('/vocab/sentences/4').send({ translation: '' })).expect(400);
    });

    it('deletes a sentence; unknown id is 404', async () => {
      prisma.sentence.deleteMany.mockResolvedValueOnce({ count: 1 });
      await as(3)(api().delete('/vocab/sentences/4')).expect(200);
      expect(prisma.sentence.deleteMany).toHaveBeenCalledWith({ where: { id: 4, userId: 3 } });
      prisma.sentence.deleteMany.mockResolvedValueOnce({ count: 0 });
      await as(3)(api().delete('/vocab/sentences/5')).expect(404);
    });

    describe('moving', () => {
      const move = (id: number, afterId: number | null) => as(2)(api().patch(`/vocab/sentences/${id}/move`).send({ afterId }));
      // findFirst answers three questions: the moved row, the row it goes after (both by id), and the next row after that (by position).
      const known = new Set([7, 2]);
      let next: number | null = null;
      const pos = (p: number | null) => (next = p);
      beforeEach(() => {
        known.add(7).add(2);
        next = null;
        prisma.sentence.findFirst.mockImplementation(async ({ where }: any) => {
          expect(where.userId).toBe(2);
          if (typeof where.id === 'number') return known.has(where.id) ? { id: where.id, position: where.id * 100 } : null;
          return next === null ? null : { position: next };
        });
      });

      it('goes between its new neighbours: only that row changes', async () => {
        pos(300);
        await move(7, 2).expect(200); // after #2 (position 200), next is 300
        expect(prisma.sentence.update).toHaveBeenCalledTimes(1);
        expect(prisma.sentence.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { position: 250 } });
      });

      it('goes first, or last', async () => {
        pos(-4000);
        await move(7, null).expect(200);
        expect(prisma.sentence.update).toHaveBeenLastCalledWith({ where: { id: 7 }, data: { position: -5000 } });
        pos(null);
        await move(7, 2).expect(200);
        expect(prisma.sentence.update).toHaveBeenLastCalledWith({ where: { id: 7 }, data: { position: 1200 } });
      });

      it('renumbers the list once when two positions are too close to split', async () => {
        pos(200 + 2 ** -45); // the next float after 200: the midpoint rounds onto a neighbour
        prisma.sentence.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);
        await move(7, 2).expect(200);
        const writes = prisma.sentence.update.mock.calls.map(([a]: any) => [a.where.id, a.data.position]);
        expect(writes).toEqual([[1, 0], [2, 1000], [7, 2000], [3, 3000]]);
      });

      it('rejects moving after itself and unknown ids', async () => {
        await move(7, 7).expect(400);
        await move(99, null).expect(404);
        await move(7, 98).expect(404);
        await as(2)(api().patch('/vocab/sentences/7/move').send({ afterId: 'x' })).expect(400);
        expect(prisma.sentence.update).not.toHaveBeenCalled();
      });
    });
  });
  describe('editing and removing one card of a sentence', () => {
    const word = (surface: string) => ({ ...stored('x'), surface, dictionary_form: surface });
    const row = { id: 5, sentence: 'ああいい', translation: 't', result: { translation: 't', items: [word('ああ'), word('いい')] } };
    const edit = (item: any, index = 1) => api().patch('/vocab/sentences/item').set('Cookie', cookie(2)).send({ sentence: 'ああいい', index, item });
    const remove = (index: number, surface: string, id = 2) =>
      api().delete('/vocab/sentences/item').query({ sentence: 'ああいい', index, surface }).set('Cookie', cookie(id));

    it('edit saves the word for everyone and keeps it at that place in the sentence', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      await edit({ ...word('いい'), meaning_vi: 'Tốt', kana: 'いい' }).expect(200);
      expect(prisma.word.upsert).toHaveBeenCalled();
      const { result } = prisma.sentence.update.mock.calls[0][0].data;
      expect(result.items.map((w: any) => w.meaning_vi)).toEqual(['x', 'Tốt']);
    });

    it('retyping a word in the sentence renames the card and the stored sentence text follows', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      prisma.word.findUnique.mockResolvedValue(null);
      const res = await api().patch('/vocab/sentences/item').set('Cookie', cookie(2)).send({ sentence: 'ああいい', index: 1, item: word('いいね'), from: 'いい' }).expect(200);
      expect(res.body.item.surface).toBe('いいね');
      const { data } = prisma.sentence.update.mock.calls[0][0];
      expect(data.sentence).toBe('ああいいね');
      expect(data.result.items.map((w: any) => w.surface)).toEqual(['ああ', 'いいね']);
    });

    it('retyping into a word that already exists adopts it and does not overwrite it', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      prisma.word.findUnique.mockResolvedValue({ surface: 'ううう', dictionaryForm: 'ううう', data: { ...word('ううう'), meaning_vi: 'Có sẵn' } });
      const res = await api().patch('/vocab/sentences/item').set('Cookie', cookie(2)).send({ sentence: 'ああいい', index: 1, item: { ...word('ううう'), meaning_vi: 'Mới' }, from: 'いい' }).expect(200);
      expect(res.body.item.meaning_vi).toBe('Có sẵn');
      expect(prisma.word.upsert).not.toHaveBeenCalled();
    });

    it('rename that would equal another sentence is 409', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      prisma.word.findUnique.mockResolvedValue(null);
      prisma.sentence.update.mockRejectedValueOnce(Object.assign(new Error(), { code: 'P2002' }));
      await api().patch('/vocab/sentences/item').set('Cookie', cookie(2)).send({ sentence: 'ああいい', index: 1, item: word('ええ'), from: 'いい' }).expect(409);
    });

    it('edit refuses when the card at that place is a different word', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      await edit(word('いい'), 0).expect(409);
    });

    it('remove drops the card and the stored sentence text follows', async () => {
      prisma.sentence.findUnique.mockResolvedValue(row);
      await remove(0, 'ああ').expect(200);
      const { data } = prisma.sentence.update.mock.calls[0][0];
      expect(data.sentence).toBe('いい');
      expect(data.result.items).toHaveLength(1);
    });

    it('remove: last card is refused, stale card is 409, same text elsewhere is 409, plain user is 403', async () => {
      prisma.sentence.findUnique.mockResolvedValue({ ...row, result: { translation: 't', items: [word('ああ')] } });
      await remove(0, 'ああ').expect(400);
      prisma.sentence.findUnique.mockResolvedValue(row);
      await remove(0, 'いい').expect(409);
      prisma.sentence.update.mockRejectedValueOnce(Object.assign(new Error(), { code: 'P2002' }));
      await remove(0, 'ああ').expect(409);
      await remove(0, 'ああ', 1).expect(403);
    });
    it('add puts a card back at its place (undo) and the sentence text follows; bad place is 409', async () => {
      prisma.sentence.findUnique.mockResolvedValue({ ...row, sentence: 'いい', result: { translation: 't', items: [word('いい')] } });
      const post = (index: number, item = word('ああ')) => api().post('/vocab/sentences/item').set('Cookie', cookie(2)).send({ sentence: 'いい', index, item });
      await post(0).expect(200);
      const { data } = prisma.sentence.update.mock.calls[0][0];
      expect(data.sentence).toBe('ああいい');
      expect(data.result.items.map((w: any) => w.surface)).toEqual(['ああ', 'いい']);
      expect(prisma.word.upsert).toHaveBeenCalled();
      await post(5).expect(409);
    });
  });
});
