import { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PaymentStep } from './PaymentStep';
import type { PaymentIntentResult } from '@/types';

const confirmPayment = jest.fn();

jest.mock('@stripe/stripe-js', () => ({ loadStripe: jest.fn(() => Promise.resolve({})) }));
jest.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: ({ onReady }: { onReady: () => void }) => {
    useEffect(() => onReady(), [onReady]);
    return <div>Champs carte</div>;
  },
  useStripe: () => ({ confirmPayment }),
  useElements: () => ({}),
}));

const intent: PaymentIntentResult = {
  clientSecret: 'pi_1_secret_2',
  orderId: 'o1',
  orderNumber: 'QRT-20261207-ABC123',
  accessToken: 'tok',
  subtotal: 89000,
  shippingTotal: 8000,
  total: 97000,
  vatIncluded: 15487,
  charge: { amount: 2813, currency: 'eur' },
};
const billing = { email: 'yasmine@qart.test', name: 'Yasmine Ben Salah' };

function renderStep() {
  return render(
    <MemoryRouter initialEntries={['/paiement']}>
      <Routes>
        <Route path="/paiement" element={<PaymentStep intent={intent} billing={billing} />} />
        <Route path="/commande/:id" element={<div>page confirmation</div>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => confirmPayment.mockReset());

describe('PaymentStep', () => {
  it('passes the e-mail the Payment Element does not collect, then opens the confirmation', async () => {
    confirmPayment.mockResolvedValue({ paymentIntent: { status: 'succeeded' } });
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: /Payer/ }));

    expect(confirmPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        confirmParams: expect.objectContaining({
          payment_method_data: { billing_details: { email: 'yasmine@qart.test', name: 'Yasmine Ben Salah' } },
        }),
        redirect: 'if_required',
      })
    );
    expect(await screen.findByText('page confirmation')).toBeInTheDocument();
  });

  it('shows the card error returned by Stripe', async () => {
    confirmPayment.mockResolvedValue({ error: { type: 'card_error', message: 'Votre carte a été refusée.' } });
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: /Payer/ }));
    expect(await screen.findByText('Votre carte a été refusée.')).toBeInTheDocument();
  });

  it('never leaves the button spinning when Stripe.js throws', async () => {
    confirmPayment.mockRejectedValue(new Error('IntegrationError'));
    renderStep();
    const button = await screen.findByRole('button', { name: /Payer/ });
    await userEvent.click(button);
    expect(await screen.findByText(/n’a pas pu aboutir/)).toBeInTheDocument();
    await waitFor(() => expect(button).toBeEnabled());
  });
});
