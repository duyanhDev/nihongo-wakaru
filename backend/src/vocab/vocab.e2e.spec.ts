import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { AuthGuard } from '../auth/auth.guard';
import { LlmService } from './llm.service';

const words = [
  { surface: 'ゆっくり', reading: 'ゆっくり', dictionary_form: 'ゆっくり', kanji: null, kana: 'ゆっくり', meaning_vi: 'Chậm rãi', part_of_speech: 'Trạng từ', part_of_speech_color: 'teal', grammar_note: 'Trạng từ chỉ tốc độ.', example: 'ゆっくり歩く。', example_vi: 'Đi bộ chậm rãi.' },
  { surface: 'はなして', reading: 'はなして', dictionary_form: 'はなす', kanji: '話す', kana: 'はなす', meaning_vi: 'Nói', part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: "Dạng て của 'hanasu'." },
  { surface: 'ください', reading: 'ください', dictionary_form: 'くださる', kanji: '下さる', kana: 'くださる', meaning_vi: 'Làm ơn', part_of_speech: 'Cách nói lịch sự', part_of_speech_color: 'purple', grammar_note: 'Nhờ vả lịch sự.' },
];
const llmReply = { translation: 'Xin nói chậm thôi ạ!', words };

describe('POST /vocab/parse', () => {
  let app: any;
  let llm: LlmService;
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: (ctx: any) => ((ctx.switchToHttp().getRequest().userId = 1), true) }) // sign-in itself is tested in catalog.spec
      .compile();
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
