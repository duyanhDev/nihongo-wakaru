import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { MeModule } from './me.module';

const item = {
  surface: 'はなして', dictionary_form: 'はなす', kanji: '話す', kana: 'はなす', romaji: 'hanasu', surface_romaji: 'hanashite',
  meaning_vi: 'Nói', part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: 'Dạng て.', example: '話す。', example_vi: 'Nói.',
};

describe('/me (saved words)', () => {
  let app: any;
  let cookie: string;
  const prisma: any = {
    word: { upsert: jest.fn(async () => ({ id: 3, data: item })), update: jest.fn() },
    sentence: { findMany: jest.fn(async () => []) },
    userSavedWord: { upsert: jest.fn(), findMany: jest.fn(), deleteMany: jest.fn() },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    const mod = await Test.createTestingModule({ imports: [AuthModule, MeModule] })
      .useMocker((t) => (t === PrismaService ? prisma : undefined))
      .compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    cookie = `session=${await app.get(JwtService).signAsync({ sub: 7 }, { secret: 'test-secret' })}`;
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const api = () => request(app.getHttpServer());

  it('rejects every route without a session', async () => {
    await api().get('/me/words').expect(401);
    await api().put('/me/words').send(item).expect(401);
    await api().delete('/me/words?surface=a&dictionary_form=b').expect(401);
  });

  it('saving never overwrites the shared word, and uses the cookie user', async () => {
    await api().put('/me/words').set('Cookie', cookie).send({ ...item, userId: 999 }).expect(200);
    expect(prisma.word.upsert.mock.calls[0][0].update).toEqual({});
    expect(prisma.word.upsert.mock.calls[0][0].create.data).toBeUndefined(); // no user text in the shared row
    expect(prisma.userSavedWord.upsert.mock.calls[0][0].create).toEqual({ userId: 7, wordId: 3, data: item }); // the stray userId in the body is dropped;
  });

  it('rejects a malformed word', async () => {
    await api().put('/me/words').set('Cookie', cookie).send({ ...item, part_of_speech_color: 'pink' }).expect(400);
  });

  it('lists saved words from the shared latest version, scoped to the user', async () => {
    const edited = { ...item, meaning_vi: 'Nói (đã sửa)' };
    const old = { surface: 'は', dictionaryForm: 'は', kanji: null, kana: 'は', romaji: 'ha', meaningVi: 'Trợ từ', partOfSpeech: 'Trợ từ', grammarNote: null, data: null };
    prisma.userSavedWord.findMany.mockResolvedValue([{ word: { data: edited } }, { word: old }]);
    const res = await api().get('/me/words').set('Cookie', cookie).expect(200);
    expect(res.body[0]).toEqual(edited);
    expect(res.body[1]).toMatchObject({ surface: 'は', dictionary_form: 'は', meaning_vi: 'Trợ từ', part_of_speech_color: 'gray', grammar_note: '' }); // row from before `data` existed
    expect(prisma.userSavedWord.findMany.mock.calls[0][0].where).toEqual({ userId: 7 });
  });

  it('shows the own edit of a saved word, not the shared version', async () => {
    prisma.userSavedWord.findMany.mockResolvedValue([{ word: { data: item } }]);
    prisma.sentence.findMany.mockResolvedValueOnce([{ result: { items: [{ ...item, meaning_vi: 'Của tôi' }] } }]);
    const res = await api().get('/me/words').set('Cookie', cookie).expect(200);
    expect(res.body[0].meaning_vi).toBe('Của tôi');
    expect(prisma.sentence.findMany.mock.calls[0][0].where).toEqual({ userId: 7 });
  });

  it('un-saves by surface and dictionary form, only for this user', async () => {
    await api().delete('/me/words?surface=%E3%81%AF&dictionary_form=%E3%81%AF').set('Cookie', cookie).expect(200);
    expect(prisma.userSavedWord.deleteMany).toHaveBeenCalledWith({ where: { userId: 7, word: { surface: 'は', dictionaryForm: 'は' } } });
  });
});
