// File: src/app/actions/account-actions.ts
'use server';

import { cookies } from 'next/headers';
import {
  maskCustomerEmail,
  NUSA_SESSION_COOKIE,
  requireAuthenticatedSession,
} from '../../server/session-dal';

export async function getMaskedAccountSummaryAction() {
  const cookieStore = await cookies();
  const token = cookieStore.get(NUSA_SESSION_COOKIE)?.value;
  const session = await requireAuthenticatedSession(token);
  return {
    userId: session.userId,
    role: session.role,
    emailMasked: maskCustomerEmail(session.email),
  };
}
