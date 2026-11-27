import { UserStatus } from '@prisma/client';

declare global {
  namespace Express {
    interface UserPayload {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      code: string;
      role: string;
      roleName: string;
      permissions: string[];
    }
    interface Request {
      user?: UserPayload;
      rawBody?: Buffer;
    }
  }
}

export {};
