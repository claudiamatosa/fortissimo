import { RouterProvider } from 'react-router';
import type { createRouter } from '@/app/routing/router';

export function App({ router }: { router: ReturnType<typeof createRouter> }) {
  return <RouterProvider router={router} />;
}
