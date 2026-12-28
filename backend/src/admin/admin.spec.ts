import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { AdminModule } from './admin.module';

const roles: Record<number, string> = { 1: 'user', 2: 'editor', 3: 'admin' };

describe('/admin', () => {
  let app: any;
  let cookie: (id: number) => string;
  const prisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => ({ role: roles[where.id] })),
      findMany: jest.fn(async () => [{ id: 1, email: 'a@x.com', name: null, picture: null, role: 'user' }]),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    auditLog: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    const mod = await Test.createTestingModule({ imports: [AuthModule, AdminModule] })
      .useMocker((t) => (t === PrismaService ? prisma : undefined))
      .compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    const jwt = app.get(JwtService, { strict: false });
    const tokens: Record<number, string> = {};
    for (const id of [1, 2, 3]) tokens[id] = await jwt.signAsync({ sub: id }, { secret: 'test-secret' });
    cookie = (id) => `session=${tokens[id]}`;
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const api = () => request(app.getHttpServer());

  it('is closed to everyone but admins', async () => {
    await api().get('/admin/users').expect(401);
    await api().get('/admin/users').set('Cookie', cookie(1)).expect(403);
    await api().get('/admin/users').set('Cookie', cookie(2)).expect(403); // editors edit words, they do not grant roles
    await api().patch('/admin/users/1/role').set('Cookie', cookie(2)).send({ role: 'admin' }).expect(403);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('lists users and changes a role', async () => {
    const list = await api().get('/admin/users').set('Cookie', cookie(3)).expect(200);
    expect(list.body[0].email).toBe('a@x.com');
    await api().patch('/admin/users/1/role').set('Cookie', cookie(3)).send({ role: 'editor' }).expect(200);
    expect(prisma.user.updateMany).toHaveBeenCalledWith({ where: { id: 1 }, data: { role: 'editor' } });
  });

  it('rejects an unknown role, an unknown user, and an admin changing their own role', async () => {
    await api().patch('/admin/users/1/role').set('Cookie', cookie(3)).send({ role: 'root' }).expect(400);
    await api().patch('/admin/users/3/role').set('Cookie', cookie(3)).send({ role: 'user' }).expect(400);
    prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    await api().patch('/admin/users/42/role').set('Cookie', cookie(3)).send({ role: 'user' }).expect(404);
  });

  it('audit log is admin-only, newest first, in numbered pages', async () => {
    await api().get('/admin/audit').set('Cookie', cookie(2)).expect(403);
    prisma.auditLog.findMany.mockResolvedValueOnce(Array.from({ length: 50 }, (_, i) => ({ id: 100 - i })));
    prisma.auditLog.count.mockResolvedValueOnce(120);
    const res = await api().get('/admin/audit?action=login&page=2').set('Cookie', cookie(3)).expect(200);
    expect(res.body).toMatchObject({ total: 120, page: 2, pageSize: 50 });
    expect(res.body.items).toHaveLength(50);
    expect(prisma.auditLog.findMany.mock.calls[0][0]).toMatchObject({ where: { action: 'login' }, orderBy: { id: 'desc' }, skip: 50, take: 50 });
    expect(prisma.auditLog.count).toHaveBeenCalledWith({ where: { action: 'login' } });
    await api().get('/admin/audit?page=x').set('Cookie', cookie(3)).expect(400);
  });
});
