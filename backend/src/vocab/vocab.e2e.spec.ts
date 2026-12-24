import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { LlmService } from './llm.service';

const words = [
  { kanji: null, kana: 'ゆっくり', meaning_vi: 'Chậm rãi', part_of_speech: 'Trạng từ', part_of_speech_color: 'teal', grammar_note: 'Trạng từ chỉ tốc độ.', example: 'ゆっくり歩く。', example_vi: 'Đi bộ chậm rãi.' },
  { kanji: '話す', kana: 'はなす', meaning_vi: 'Nói', part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: "Dạng て của 'hanasu'." },
  { kanji: '下さる', kana: 'くださる', meaning_vi: 'Làm ơn', part_of_speech: 'Cách nói lịch sự', part_of_speech_color: 'purple', grammar_note: 'Nhờ vả lịch sự.' },
];
const llmReply = { translation: 'Xin nói chậm thôi ạ!', words };

describe('POST /vocab/parse', () => {
  let app: any;
  let llm: LlmService;
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    // After compile on purpose: building PrismaClient re-loads backend/.env into process.env, which would defeat this.
    delete process.env.DATABASE_URL; // skip persistence
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    llm = app.get(LlmService);
  });
  afterAll(() => app.close());

  it('returns structured JSON', async () => {
    process.env.GEMINI_API_KEY = 'test';
    (llm as any).client = { models: { generateContent: async () => ({ text: JSON.stringify(llmReply) }) } };
    const res = await request(app.getHttpServer()).post('/vocab/parse').send({ text: 'Yukkuri hanashite kudasai' }).expect(200);
    console.log(JSON.stringify(res.body, null, 1));
    expect(res.body.translation).toBe('Xin nói chậm thôi ạ!');
    expect(res.body.items).toHaveLength(3);
    expect(res.body.items[0]).toMatchObject({ surface_romaji: 'yukkuri', example: 'ゆっくり歩く。' });
    expect(res.body.items[1]).toMatchObject({ surface: 'はなして', dictionary_form: 'はなす', romaji: 'hanasu', surface_romaji: 'hanashite', part_of_speech_color: 'blue' });
  });

  it('GET /vocab/sentences is empty without a DB', async () => {
    await request(app.getHttpServer()).get('/vocab/sentences').expect(200, []);
  });

  it('POST /vocab/sentences validates and is a no-op without a DB', async () => {
    const post = () => request(app.getHttpServer()).post('/vocab/sentences');
    await post().send({ sentence: 'ゆっくり', translation: 'Chậm' }).expect(200);
    await post().send({ sentence: 'ゆっくり' }).expect(400);
  });

  it('400 on empty / non-Japanese / missing text', async () => {
    const s = () => request(app.getHttpServer()).post('/vocab/parse');
    await s().send({ text: '' }).expect(400);
    await s().send({ text: 'xq zv' }).expect(400);
    await s().send({}).expect(400);
  });

  it('502 when LLM fails', async () => {
    (llm as any).client = { models: { generateContent: async () => { throw new Error('boom'); } } };
    await request(app.getHttpServer()).post('/vocab/parse').send({ text: 'ゆっくり' }).expect(502);
  });
});
