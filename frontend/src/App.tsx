import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/context/ToastContext';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import { Layout } from '@/components/layout/Layout';
import { PageLoader } from '@/components/ui/Spinner';
import { ApiError } from '@/api/client';
import HomePage from '@/pages/HomePage';
import CataloguePage from '@/pages/CataloguePage';
import ProductPage from '@/pages/ProductPage';
import CartPage from '@/pages/CartPage';
import NotFoundPage from '@/pages/NotFoundPage';
import RouteErrorPage from '@/pages/RouteErrorPage';

// Heavier / less visited routes are code-split (Stripe.js is only loaded on the payment page).
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrderPage = lazy(() => import('@/pages/OrderPage'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const AccountPage = lazy(() => import('@/pages/AccountPage'));
const AdminOrdersPage = lazy(() => import('@/pages/AdminOrdersPage'));
const LoginPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.RegisterPage })));

const page = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;

export const routes = [
  {
    element: <Layout />,
    errorElement: <RouteErrorPage />, // last resort if the layout itself fails
    children: [
      {
        // Pathless route: a crash in any page renders RouteErrorPage inside the layout.
        errorElement: <RouteErrorPage />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/catalogue', element: <CataloguePage /> },
          { path: '/categorie/:slug', element: <CataloguePage /> },
          { path: '/produit/:slug', element: <ProductPage /> },
          { path: '/panier', element: <CartPage /> },
          { path: '/paiement', element: page(<CheckoutPage />) },
          { path: '/commande/:id', element: page(<OrderPage />) },
          { path: '/commandes', element: page(<OrdersPage />) },
          { path: '/compte', element: page(<AccountPage />) },
          { path: '/connexion', element: page(<LoginPage />) },
          { path: '/inscription', element: page(<RegisterPage />) },
          { path: '/admin', element: page(<AdminOrdersPage />) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
      },
    },
  });
}

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

export function Providers({ children, client = queryClient }: { children: ReactNode; client?: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <CartProvider>
          <AuthProvider>{children}</AuthProvider>
        </CartProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
}
