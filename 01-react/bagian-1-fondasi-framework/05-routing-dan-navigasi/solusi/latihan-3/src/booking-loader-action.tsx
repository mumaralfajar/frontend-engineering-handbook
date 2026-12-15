// File: src/booking-loader-action.tsx
import {
  Form,
  useLoaderData,
  type ActionFunctionArgs,
  type RouteObject,
} from 'react-router';

interface QueueState {
  readonly bookingId: string;
  readonly status: 'waiting' | 'checked-in';
}

export function createQueueRoutes(): RouteObject[] {
  let currentStatus: QueueState['status'] = 'waiting';

  function QueueCard() {
    const data = useLoaderData<QueueState>();
    return (
      <div>
        <p data-testid="queue-status">Status: {data.status}</p>
        {data.status === 'waiting' ? (
          <Form method="post">
            <input type="hidden" name="intent" value="check-in" />
            <button type="submit">Tandai Hadir</button>
          </Form>
        ) : null}
      </div>
    );
  }

  return [
    {
      path: '/queue',
      HydrateFallback: () => <p>Memuat...</p>,
      loader: (): QueueState => ({ bookingId: 'BK-901', status: currentStatus }),
      action: async ({ request }: ActionFunctionArgs) => {
        const fd = await request.formData();
        if (fd.get('intent') === 'check-in') {
          currentStatus = 'checked-in';
        }
        return { ok: true };
      },
      element: <QueueCard />,
    },
  ];
}
