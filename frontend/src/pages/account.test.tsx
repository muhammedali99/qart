import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { authApi, cartApi, catalogApi, orderApi } from '@/api';
import { renderApp } from '@/test/render';
import { emptyCart, storeConfig } from '@/test/fixtures';
import AccountPage from './AccountPage';
import AdminOrdersPage from './AdminOrdersPage';
import type { Order, User } from '@/types';

jest.mock('@/api', () => ({
  cartApi: { get: jest.fn(), add: jest.fn(), update: jest.fn(), remove: jest.fn(), clear: jest.fn() },
  authApi: { me: jest.fn(), login: jest.fn(), register: jest.fn(), updateMe: jest.fn() },
  catalogApi: { config: jest.fn() },
  checkoutApi: {},
  orderApi: { mine: jest.fn(), adminList: jest.fn(), adminStats: jest.fn(), adminUpdateStatus: jest.fn() },
}));

const auth = jest.mocked(authApi);
const orders = jest.mocked(orderApi);

const yasmine: User = {
  id: 'u1',
  firstName: 'Yasmine',
  lastName: 'Ben Salah',
  email: 'yasmine@qart.test',
  role: 'customer',
  address: { line1: '12 rue de Carthage', city: 'La Marsa', governorate: 'Tunis', postalCode: '2070', phone: '+216 22123456' },
};
const admin: User = { id: 'a1', firstName: 'Admin', lastName: 'QART', email: 'admin@qart.test', role: 'admin', address: null };

const order = (over: Partial<Order> = {}): Order => ({
  id: 'o1',
  number: 'QRT-20261126-ABC123',
  email: 'yasmine@qart.test',
  status: 'paid',
  statusLabel: 'Payée',
  items: [
    { productId: 'p', variantSku: 'S1', name: 'Hub USB-C Dougga 7-en-1', variantLabel: 'Standard', unitPrice: 99000, quantity: 1, lineTotal: 99000 },
    { productId: 'p2', variantSku: 'S2', name: 'Souris sans fil Dougga M3', variantLabel: 'Sable', unitPrice: 89000, quantity: 2, lineTotal: 178000 },
  ],
  shippingAddress: { firstName: 'Yasmine', lastName: 'Ben Salah', line1: '12 rue de Carthage', city: 'La Marsa', governorate: 'Tunis', postalCode: '2070', phone: '+216 22123456' },
  shippingMethod: { code: 'standard', label: 'Livraison standard (2 à 4 jours ouvrés)', price: 8000 },
  subtotal: 277000,
  shippingTotal: 8000,
  total: 285000,
  vatIncluded: 45504,
  currency: 'TND',
  createdAt: '2026-11-26T10:00:00.000Z',
  updatedAt: '2026-11-26T10:00:00.000Z',
  ...over,
});

function loginAs(user: User) {
  window.localStorage.setItem('qart.token', 'jwt');
  auth.me.mockResolvedValue({ user });
}

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  jest.mocked(cartApi).get.mockResolvedValue(emptyCart);
  jest.mocked(catalogApi).config.mockResolvedValue(storeConfig);
});

describe('AccountPage (client)', () => {
  test('shows the order history with stats and the formatted default address', async () => {
    loginAs(yasmine);
    orders.mine.mockResolvedValue([order(), order({ id: 'o2', number: 'QRT-20261020-DEF456', status: 'delivered', statusLabel: 'Livrée', total: 2988000 })]);
    renderApp(<AccountPage />);

    expect(await screen.findByRole('heading', { name: 'Bonjour Yasmine' })).toBeInTheDocument();
    expect(await screen.findAllByText(/Hub USB-C Dougga 7-en-1/)).toHaveLength(2);
    expect(screen.getAllByText(/\+ 1 autre article/)).toHaveLength(2);
    expect(screen.getByText(/3.273,000.DT/)).toBeInTheDocument(); // total spent
    expect(screen.getByText('+216 22 123 456')).toBeInTheDocument();
    expect(screen.queryByText(/Back-office/)).not.toBeInTheDocument();
  });

  test('edits the default address with French validation and saves the whole profile', async () => {
    loginAs(yasmine);
    orders.mine.mockResolvedValue([]);
    auth.updateMe.mockImplementation(async (body) => ({ user: { ...yasmine, ...body, address: body.address ?? null } }));
    renderApp(<AccountPage />);

    await userEvent.click(await screen.findByRole('button', { name: "Modifier l'adresse" }));
    const postal = screen.getByLabelText('Code postal');
    await userEvent.clear(postal);
    await userEvent.type(postal, '20');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Le code postal doit contenir 4 chiffres.')).toBeInTheDocument();
    expect(auth.updateMe).not.toHaveBeenCalled();

    await userEvent.clear(postal);
    await userEvent.type(postal, '2078');
    await userEvent.clear(screen.getByLabelText('Ville'));
    await userEvent.type(screen.getByLabelText('Ville'), 'Sidi Bou Saïd');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(auth.updateMe).toHaveBeenCalledWith({
        firstName: 'Yasmine',
        lastName: 'Ben Salah',
        address: { line1: '12 rue de Carthage', city: 'Sidi Bou Saïd', governorate: 'Tunis', postalCode: '2078', phone: '+21622123456' },
      })
    );
    expect(await screen.findByText('Adresse enregistrée')).toBeInTheDocument();
    expect(screen.getByText(/2078 Sidi Bou Saïd, Tunis/)).toBeInTheDocument();
  });

  test('a customer opening the back-office is sent back to the account', async () => {
    loginAs(yasmine);
    renderApp(<AdminOrdersPage />, { route: '/admin', path: '/admin' });
    expect(await screen.findByText('autre page')).toBeInTheDocument();
    expect(orders.adminList).not.toHaveBeenCalled();
  });
});

describe('AdminOrdersPage', () => {
  beforeEach(() => {
    loginAs(admin);
    orders.adminStats.mockResolvedValue({ counts: { paid: 1, shipped: 1, delivered: 2 }, revenue: 1200000, paidCount: 4, averageBasket: 300000 });
    orders.adminList.mockImplementation(async (_status, q) =>
      q ? [order({ id: 'o9', number: 'QRT-20261127-INES01', email: 'ines@example.tn' })] : [order(), order({ id: 'o2', number: 'QRT-20261123-SHIP01', status: 'shipped', statusLabel: 'Expédiée' })]
    );
  });

  test('shows KPIs and status counts', async () => {
    renderApp(<AdminOrdersPage />);
    expect(await screen.findByText(/1.200,000.DT/)).toBeInTheDocument();
    expect(screen.getByText(/300,000.DT/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Toutes 4/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Livrées 2/ })).toBeInTheDocument();
  });

  test('search is sent to the API and the result replaces the list', async () => {
    renderApp(<AdminOrdersPage />);
    await screen.findAllByText('QRT-20261123-SHIP01');
    await userEvent.type(screen.getByLabelText('Rechercher une commande'), 'ines');
    expect((await screen.findAllByText('QRT-20261127-INES01')).length).toBeGreaterThan(0);
    expect(orders.adminList).toHaveBeenLastCalledWith(undefined, 'ines');
    expect(screen.queryByText('QRT-20261123-SHIP01')).not.toBeInTheDocument();
  });

  test('marking an order as shipped calls the API and confirms', async () => {
    orders.adminUpdateStatus.mockResolvedValue(order({ status: 'shipped', statusLabel: 'Expédiée' }));
    renderApp(<AdminOrdersPage />);
    const [button] = await screen.findAllByRole('button', { name: 'Marquer expédiée : QRT-20261126-ABC123' });
    await userEvent.click(button);
    expect(orders.adminUpdateStatus).toHaveBeenCalledWith('o1', 'shipped');
    const toast = await screen.findByRole('status');
    expect(within(toast).getByText(/Statut : expédiée/)).toBeInTheDocument();
  });
});
