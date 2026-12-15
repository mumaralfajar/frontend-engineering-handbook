// File: src/booking-fsm.ts
export type BookingFsmState =
  | { status: 'idle' }
  | { status: 'editing'; customerName: string }
  | { status: 'saving'; customerName: string }
  | { status: 'saved'; bookingCode: string }
  | { status: 'error'; customerName: string; reason: string };

export type BookingFsmEvent =
  | { type: 'START'; customerName: string }
  | { type: 'SAVE' }
  | { type: 'SAVE_OK'; bookingCode: string }
  | { type: 'SAVE_ERR'; reason: string };

export function bookingFsmReducer(
  state: BookingFsmState,
  event: BookingFsmEvent,
): BookingFsmState {
  switch (state.status) {
    case 'idle':
      return event.type === 'START'
        ? { status: 'editing', customerName: event.customerName }
        : state;
    case 'editing':
      return event.type === 'SAVE'
        ? { status: 'saving', customerName: state.customerName }
        : state;
    case 'saving':
      if (event.type === 'SAVE_OK') {
        return { status: 'saved', bookingCode: event.bookingCode };
      }
      if (event.type === 'SAVE_ERR') {
        return { status: 'error', customerName: state.customerName, reason: event.reason };
      }
      return state;
    case 'error':
      return event.type === 'SAVE'
        ? { status: 'saving', customerName: state.customerName }
        : state;
    case 'saved':
      return state;
  }
}
