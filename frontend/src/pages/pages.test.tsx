import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cartApi, catalogApi, checkoutApi, orderApi } from '@/api';
import { renderApp } from '@/test/render';
import { cartWith, emptyCart, line, storeConfig } from '@/test/fixtures';
import CartPage from './CartPage';
import CheckoutPage from './CheckoutPage';
import OrderPage from './OrderPage';
import type { Order } from '@/types';

jest.mock('@/api', () => ({
  cartApi: { get: jest.fn(), add: jest.fn(), update: jest.fn(), remove: jest.fn(), clear: jest.fn() },
  authApi: { me: jest.fn(), login: jest.fn(), register: jest.fn() },
  catalogApi: { config: jest.fn(), featured: jest.fn() },
  checkoutApi: { shippingMethods: jest.fn(), createPaymentIntent: jest.fn() },
  orderApi: { get: jest.fn() },
}));

// Stripe.js is never loaded in tests.
jest.mock('@/components/checkout/PaymentStep', () => ({
  PaymentStep: ({ intent }: { intent: { orderNumber: string } }) => <div>Formulaire Stripe {intent.orderNumber}</div>,
}));

const cart = jest.mocked(cartApi);
const catalog = jest.mocked(catalogApi);
const checkout = jest.mocked(checkoutApi);
const orders = jest.mocked(orderApi);

beforeEach(() => {
  jest.clearAllMocks();
  catalog.config.mockResolvedValue(storeConfig);
  catalog.featured.mockResolvedValue([]);
  checkout.shippingMethods.mockImplementation(async (gov?: string) => [
    { code: 'standard', label: 'Livraison standard (2 à 4 jours ouvrés)', basePrice: 8000, price: 8000, freeFrom: 500000, available: true, governorates: 'all' },
    { code: 'express', label: 'Express Grand Tunis (24 h)', basePrice: 15000, price: 15000, freeFrom: null, available: gov === 'Tunis', governorates: ['Tunis', 'Ariana', 'Ben Arous', 'La Manouba'] },
    { code: 'pickup', label: 'Retrait en boutique', basePrice: 0, price: 0, freeFrom: null, available: true, governorates: 'all' },
  ]);
});

describe('CartPage', () => {
  test('empty cart shows a call to action', async () => {
    cart.get.mockResolvedValue(emptyCart);
    renderApp(<CartPage />);
    expect(await screen.findByText('Votre panier est vide')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le catalogue' })).toHaveAttribute('href', '/catalogue');
  });

  test('shows lines, totals and the VAT line', async () => {
    cart.get.mockResolvedValue(cartWith([line()]));
    renderApp(<CartPage />);
    expect(await screen.findByRole('link', { name: 'Souris sans fil Dougga M3' })).toBeInTheDocument();
    expect(screen.getByText('Sous-total')).toBeInTheDocument();
    expect(screen.getByText('dont TVA (19 %)')).toBeInTheDocument();
    // 178 000 + 8 000 shipping = 186 000
    expect(screen.getByText(/186,000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Passer au paiement/ })).toHaveAttribute('href', '/paiement');
  });

  test('blocks checkout while a line has a stock problem', async () => {
    cart.get.mockResolvedValue(cartWith([line({ issue: 'out_of_stock', stock: 0 })]));
    renderApp(<CartPage />);
    expect(await screen.findByText(/Rupture de stock : retirez cet article/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Passer au paiement/ })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('CheckoutPage', () => {
  beforeEach(() => cart.get.mockResolvedValue(cartWith([line()])));

  test('validates the address with French messages before calling the API', async () => {
    renderApp(<CheckoutPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Continuer vers le paiement/ }));
    expect(await screen.findByText('Adresse e-mail requise.')).toBeInTheDocument();
    expect(screen.getByText('Choisissez un gouvernorat.')).toBeInTheDocument();
    expect(screen.getByText('Prénom requis.')).toBeInTheDocument();
    expect(screen.getByText('Code postal requis.')).toBeInTheDocument();
    expect(checkout.createPaymentIntent).not.toHaveBeenCalled();
  });

  test('rejects an invalid Tunisian phone number', async () => {
    renderApp(<CheckoutPage />);
    const phone = await screen.findByLabelText('Téléphone');
    await userEvent.type(phone, '1234');
    await userEvent.tab();
    expect(await screen.findByText('Numéro de téléphone tunisien invalide (8 chiffres).')).toBeInTheDocument();
  });

  test('express is only selectable in Grand Tunis', async () => {
    renderApp(<CheckoutPage />);
    const express = await screen.findByRole('radio', { name: /Express/ });
    expect(express).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('Gouvernorat'), 'Tunis');
    await waitFor(() => expect(screen.getByRole('radio', { name: /Express/ })).toBeEnabled());
  });

  test('a valid form creates the PaymentIntent and shows the payment step', async () => {
    checkout.createPaymentIntent.mockResolvedValue({
      clientSecret: 'pi_secret',
      orderId: 'o1',
      orderNumber: 'QRT-20261126-ABC123',
      accessToken: 'a'.repeat(48),
      subtotal: 178000,
      shippingTotal: 8000,
      total: 186000,
      vatIncluded: 29697,
      charge: { amount: 186000, currency: 'tnd' },
    });
    renderApp(<CheckoutPage />);
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'yasmine@qart.test');
    await userEvent.type(screen.getByLabelText('Prénom'), 'Yasmine');
    await userEvent.type(screen.getByLabelText('Nom'), 'Ben Salah');
    await userEvent.type(screen.getByLabelText('Adresse'), '12 rue de Carthage');
    await userEvent.type(screen.getByLabelText('Ville'), 'La Marsa');
    await userEvent.selectOptions(screen.getByLabelText('Gouvernorat'), 'Tunis');
    await userEvent.type(screen.getByLabelText('Code postal'), '2070');
    await userEvent.type(screen.getByLabelText('Téléphone'), '+216 22 123 456');
    await userEvent.click(screen.getByRole('button', { name: /Continuer vers le paiement/ }));

    expect(await screen.findByText('Formulaire Stripe QRT-20261126-ABC123')).toBeInTheDocument();
    expect(checkout.createPaymentIntent).toHaveBeenCalledWith({
      email: 'yasmine@qart.test',
      shippingMethod: 'standard',
      shippingAddress: {
        firstName: 'Yasmine',
        lastName: 'Ben Salah',
        line1: '12 rue de Carthage',
        city: 'La Marsa',
        governorate: 'Tunis',
        postalCode: '2070',
        phone: '+21622123456',
      },
    });
  });

  test('a 409 from the API is explained with a link back to the cart', async () => {
    const { ApiError } = jest.requireActual('@/api/client');
    checkout.createPaymentIntent.mockRejectedValue(new ApiError('Stock insuffisant pour Souris sans fil Dougga M3 · Noir', 409));
    window.sessionStorage.setItem(
      'qart.checkout',
      JSON.stringify({ email: 'a@b.tn', firstName: 'Ali', lastName: 'Ben', line1: '1 rue X', city: 'Tunis', governorate: 'Tunis', postalCode: '1000', phone: '22123456', shippingMethod: 'standard' })
    );
    renderApp(<CheckoutPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Continuer vers le paiement/ }));
    expect(await screen.findByText('Stock insuffisant pour Souris sans fil Dougga M3 · Noir')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ajuster le panier' })).toHaveAttribute('href', '/panier');
  });
});

describe('OrderPage (confirmation)', () => {
  const order = (status: Order['status']): Order => ({
    id: 'o1',
    number: 'QRT-20261126-ABC123',
    email: 'yasmine@qart.test',
    status,
    statusLabel: status === 'paid' ? 'Payée' : 'En attente de paiement',
    items: [{ productId: 'p', variantSku: 'S', name: 'Souris sans fil Dougga M3', variantLabel: 'Noir', unitPrice: 89000, quantity: 2, lineTotal: 178000 }],
    shippingAddress: { firstName: 'Yasmine', lastName: 'Ben Salah', line1: '12 rue de Carthage', city: 'La Marsa', governorate: 'Tunis', postalCode: '2070', phone: '+216 22123456' },
    shippingMethod: { code: 'standard', label: 'Livraison standard', price: 8000 },
    subtotal: 178000,
    shippingTotal: 8000,
    total: 186000,
    vatIncluded: 29697,
    currency: 'TND',
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
  });

  test('waits for the webhook, then confirms the payment and refreshes the cart', async () => {
    cart.get.mockResolvedValue(emptyCart);
    orders.get.mockResolvedValueOnce(order('pending')).mockResolvedValue(order('paid'));
    renderApp(<OrderPage />, { route: '/commande/o1?token=tok&payment_intent=pi_1', path: '/commande/:id' });

    expect(await screen.findByText('Confirmation du paiement…')).toBeInTheDocument();
    expect(await screen.findByText('Paiement confirmé. Merci !', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(orders.get).toHaveBeenCalledWith('o1', 'tok');
    expect(screen.getByText('Souris sans fil Dougga M3')).toBeInTheDocument();
    await waitFor(() => expect(cart.get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('unknown or foreign order → not found', async () => {
    cart.get.mockResolvedValue(emptyCart);
    const { ApiError } = jest.requireActual('@/api/client');
    orders.get.mockRejectedValue(new ApiError('Commande introuvable.', 404));
    renderApp(<OrderPage />, { route: '/commande/zzz', path: '/commande/:id' });
    expect(await screen.findByText('Commande introuvable')).toBeInTheDocument();
  });
});
