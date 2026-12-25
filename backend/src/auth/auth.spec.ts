import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from './auth.module';
import { AuthService } from './auth.service';

const googleUser = { sub: 'g-1', email: 'a@x.com', email_verified: true, name: 'An', picture: 'p.png' };
const row = { id: 7, googleId: 'g-1', email: 'a@x.com', name: 'An', picture: 'p.png', role: 'user' };

describe('auth', () => {
  let app: any;
  let payload: any;
  const upsert = jest.fn(async (_args: any) => row);
  beforeAll(async () => {
    process.env.GOOGLE_CLIENT_ID = 'client';
    process.env.JWT_SECRET = 'test-secret';
    process.env.DATABASE_URL = 'x'; // never connects: PrismaService is faked below
    const prisma = { user: { upsert, findUnique: async ({ where }: any) => (where.id === 7 ? row : null) } };
    const mod = await Test.createTestingModule({ imports: [AuthModule] })
      .useMocker((t) => (t === PrismaService ? prisma : undefined))
      .compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    await app.init();
    (app.get(AuthService) as any).google = {
      verifyIdToken: async () => {
        if (!payload) throw new Error('bad token');
        return { getPayload: () => payload };
      },
    };
  });
  afterAll(() => app.close());

  const login = () => request(app.getHttpServer()).post('/auth/google').send({ credential: 'tok' });

  it('logs in, sets an httpOnly session cookie, and /auth/me accepts it', async () => {
    payload = googleUser;
    const res = await login().expect(200);
    expect(res.body).toEqual({ id: 7, email: 'a@x.com', name: 'An', picture: 'p.png', role: 'user' });
    const set = res.headers['set-cookie'][0];
    expect(set).toMatch(/^session=.+HttpOnly/i);
    expect(set).toMatch(/SameSite=Lax/i);
    const me = await request(app.getHttpServer()).get('/auth/me').set('Cookie', set.split(';')[0]).expect(200);
    expect(me.body.email).toBe('a@x.com');
  });

  it('promotes emails listed in ADMIN_EMAILS to admin, and nobody else', async () => {
    payload = googleUser;
    await login().expect(200);
    expect(upsert.mock.calls.at(-1)![0].create.role).toBe('user');
    process.env.ADMIN_EMAILS = 'boss@x.com, A@X.com';
    await login().expect(200);
    expect(upsert.mock.calls.at(-1)![0].create.role).toBe('admin');
    expect(upsert.mock.calls.at(-1)![0].update.role).toBe('admin');
    delete process.env.ADMIN_EMAILS;
  });

  it('rejects a bad Google token and an unverified email', async () => {
    payload = null;
    await login().expect(401);
    payload = { ...googleUser, email_verified: false };
    await login().expect(401);
  });

  it('rejects /auth/me with no cookie or a forged one', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer()).get('/auth/me').set('Cookie', 'session=forged').expect(401);
  });

  it('logout clears the cookie', async () => {
    const res = await request(app.getHttpServer()).post('/auth/logout').expect(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^session=;/);
  });
});
