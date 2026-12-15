// File: src/domain/checkin-fsm.ts
export type CheckinFsmState =
  | { status: 'idle' }
  | {
      status: 'confirming';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | {
      status: 'submitting';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | {
      status: 'confirmed';
      bookingCode: string;
      dpRupiah: number;
      receiptId: string;
    }
  | {
      status: 'conflict';
      bookingCode: string;
      dpRupiah: number;
      detail: string;
      alternativeSlots: readonly string[];
    }
  | {
      status: 'failed';
      bookingCode: string;
      dpRupiah: number;
      errorMessage: string;
    };

export type CheckinFsmEvent =
  | {
      type: 'OPEN_CONFIRM';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | { type: 'SUBMIT' }
  | { type: 'SUBMIT_SUCCESS'; receiptId: string }
  | {
      type: 'SUBMIT_CONFLICT';
      detail: string;
      alternativeSlots: readonly string[];
    }
  | { type: 'SUBMIT_FAIL'; errorMessage: string }
  | { type: 'RETRY_CONFIRM'; idempotencyKey: string }
  | { type: 'RESET' };

export const INITIAL_CHECKIN_STATE: CheckinFsmState = { status: 'idle' };

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function checkinFsmReducer(
  state: CheckinFsmState,
  event: CheckinFsmEvent,
): CheckinFsmState {
  if (event.type === 'RESET') {
    return INITIAL_CHECKIN_STATE;
  }

  switch (state.status) {
    case 'idle': {
      if (event.type === 'OPEN_CONFIRM') {
        return {
          status: 'confirming',
          bookingCode: event.bookingCode,
          dpRupiah: event.dpRupiah,
          idempotencyKey: event.idempotencyKey,
        };
      }
      return state;
    }

    case 'confirming': {
      if (event.type === 'SUBMIT') {
        return {
          status: 'submitting',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          idempotencyKey: state.idempotencyKey,
        };
      }
      return state;
    }

    case 'submitting': {
      if (event.type === 'SUBMIT_SUCCESS') {
        return {
          status: 'confirmed',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          receiptId: event.receiptId,
        };
      }
      if (event.type === 'SUBMIT_CONFLICT') {
        return {
          status: 'conflict',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          detail: event.detail,
          alternativeSlots: event.alternativeSlots,
        };
      }
      if (event.type === 'SUBMIT_FAIL') {
        return {
          status: 'failed',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          errorMessage: event.errorMessage,
        };
      }
      // Double-submit atau event ilegal saat submitting diabaikan deterministik.
      return state;
    }

    case 'conflict':
    case 'failed': {
      if (event.type === 'RETRY_CONFIRM') {
        return {
          status: 'confirming',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          idempotencyKey: event.idempotencyKey,
        };
      }
      return state;
    }

    case 'confirmed': {
      return state;
    }
  }
}
