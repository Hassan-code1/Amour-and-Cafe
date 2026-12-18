import type { AdminUserDto, StaffProfileDto } from '@cafe/shared';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: {
      user: AdminUserDto;
      sessionId: string;
    };
    staffAuth?: {
      profile: StaffProfileDto;
    };
  }
}
