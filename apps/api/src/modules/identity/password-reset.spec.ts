process.env.JWT_SECRET ??= 'test-secret';

import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

// require después de fijar JWT_SECRET (config/env lo lee al importarse).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { IdentityService } = require('./identity.service');

describe('Recuperar contraseña', () => {
  const user = {
    id: 'u1',
    email: 'ana@example.com',
    username: 'ana',
    password: '',
    suspended: false,
    isSystemAccount: false,
  };
  const prisma = {
    user: {
      findUnique: jest.fn(async () => ({ ...user })),
      findFirst: jest.fn(async () => null),
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (where.password !== user.password) return { count: 0 };
        user.password = data.password;
        return { count: 1 };
      }),
    },
  };
  const emailService = { sendPasswordResetEmail: jest.fn(async () => true) };
  const jwt = new JwtService({ secret: process.env.JWT_SECRET });
  const service = new IdentityService(prisma, jwt, {}, emailService, {}, {});

  const lastToken = () => {
    const url: string = emailService.sendPasswordResetEmail.mock.calls.at(-1)![1];
    return decodeURIComponent(new URL(url).searchParams.get('token')!);
  };

  beforeEach(async () => {
    user.password = await bcrypt.hash('Vieja#2026', 4);
    user.suspended = false;
    jest.clearAllMocks();
  });

  it('manda el enlace y la contraseña nueva funciona', async () => {
    await expect(service.requestPasswordReset(user.email)).resolves.toEqual({ ok: true });
    await new Promise((r) => setImmediate(r));
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

    await service.resetPassword(lastToken(), 'Nueva#Clave77');
    expect(await bcrypt.compare('Nueva#Clave77', user.password)).toBe(true);
  });

  it('el enlace sirve una sola vez', async () => {
    await service.requestPasswordReset(user.email);
    const token = lastToken();
    await service.resetPassword(token, 'Nueva#Clave77');
    await expect(service.resetPassword(token, 'Otra#Clave88')).rejects.toThrow(BadRequestException);
  });

  it('rechaza un token de sesión normal o inventado', async () => {
    const sessionToken = jwt.sign({ sub: user.id });
    await expect(service.resetPassword(sessionToken, 'Nueva#Clave77')).rejects.toThrow(BadRequestException);
    await expect(service.resetPassword('basura', 'Nueva#Clave77')).rejects.toThrow(BadRequestException);
  });

  it('responde igual si el correo no existe y no manda nada', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null as any);
    await expect(service.requestPasswordReset('nadie@example.com')).resolves.toEqual({ ok: true });
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('no deja poner una contraseña obvia', async () => {
    await service.requestPasswordReset(user.email);
    await expect(service.resetPassword(lastToken(), 'Password1!')).rejects.toThrow(BadRequestException);
  });
});
