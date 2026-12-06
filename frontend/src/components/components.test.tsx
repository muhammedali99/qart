import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { cartApi } from '@/api';
import { renderApp } from '@/test/render';
import { cartWith, emptyCart, keyboard, line, summary } from '@/test/fixtures';
import { ProductCard } from './product/ProductCard';
import { VariantSelector } from './product/VariantSelector';
import { Price } from './ui/Price';
import { StockIndicator } from './ui/Badge';
import { CartDrawer } from './cart/CartDrawer';
import { initialSelection, type Selection } from '@/lib/variants';

jest.mock('@/api', () => ({
  cartApi: { get: jest.fn(), add: jest.fn(), update: jest.fn(), remove: jest.fn(), clear: jest.fn() },
  authApi: { me: jest.fn(), login: jest.fn(), register: jest.fn() },
  catalogApi: {},
  checkoutApi: {},
  orderApi: {},
}));

const mocked = cartApi as jest.Mocked<typeof cartApi>;

beforeEach(() => {
  jest.clearAllMocks();
  mocked.get.mockResolvedValue(emptyCart);
});

describe('Price', () => {
  test('shows the old price struck through when on promotion', () => {
    renderApp(<Price amount={2299000} compareAt={2549000} />);
    expect(screen.getByText(/2.299,000.DT/)).toBeInTheDocument();
    expect(screen.getByText(/2.549,000.DT/)).toHaveClass('line-through');
    expect(screen.getByText('Prix habituel :')).toBeInTheDocument();
  });

  test('"À partir de" when variant prices differ', () => {
    renderApp(<Price amount={2899000} from />);
    expect(screen.getByText('À partir de')).toBeInTheDocument();
  });
});

describe('StockIndicator', () => {
  test.each([
    [0, 'Rupture de stock'],
    [2, 'Plus que 2 en stock'],
    [12, 'En stock'],
  ])('stock %i → %s', (stock, text) => {
    renderApp(<StockIndicator stock={stock} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});

describe('ProductCard', () => {
  test('renders brand, name, price and badges', () => {
    renderApp(<ProductCard product={summary({ badges: ['NOUVEAU'], maxDiscountPercent: 10, compareAtPrice: 110000 })} />);
    expect(screen.getByText('Dougga')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hub USB-C Dougga 7-en-1' })).toHaveAttribute('href', '/produit/dougga-hub-7en1');
    expect(screen.getByText('-10 %')).toBeInTheDocument();
    expect(screen.getByText('Nouveau')).toBeInTheDocument();
  });

  test('single-variant product: "+" adds it to the cart and opens the mini-cart', async () => {
    mocked.add.mockResolvedValue(cartWith([line({ name: 'Hub USB-C Dougga 7-en-1', variantSku: 'QRT-ACC-DOUGGA-HUB-7EN-STD', quantity: 1, lineTotal: 99000 })]));
    renderApp(
      <>
        <ProductCard product={summary()} />
        <CartDrawer />
      </>
    );
    // Two buttons exist (mobile overlay + desktop footer); both do the same thing.
    await userEvent.click(screen.getAllByRole('button', { name: /Ajouter Hub USB-C/ })[0]);
    expect(mocked.add).toHaveBeenCalledWith({ productId: 'p1', variantSku: 'QRT-ACC-DOUGGA-HUB-7EN-STD', quantity: 1 });
    expect(await screen.findByRole('dialog', { name: /Panier/ })).toBeInTheDocument();
    expect(screen.getByText('Ajouté au panier')).toBeInTheDocument();
  });

  test('multi-variant product: the button leads to the product page instead', () => {
    renderApp(<ProductCard product={summary({ variantCount: 3, priceVaries: true })} />);
    expect(screen.getAllByRole('button', { name: /Choisir une version/ }).length).toBeGreaterThan(0);
    expect(screen.getByText('À partir de')).toBeInTheDocument();
  });

  test('out-of-stock product cannot be added', () => {
    renderApp(<ProductCard product={summary({ inStock: false, stock: 0 })} />);
    expect(screen.getByText('Rupture de stock')).toBeInTheDocument();
    screen.getAllByRole('button', { name: /Ajouter/ }).forEach((b) => expect(b).toBeDisabled());
  });

  test('a stock error from the API is shown as a toast', async () => {
    const { ApiError } = jest.requireActual('@/api/client');
    mocked.add.mockRejectedValue(new ApiError('Souris sans fil Dougga M3 · Sable est en rupture de stock.', 409));
    renderApp(<ProductCard product={summary()} />);
    await userEvent.click(screen.getAllByRole('button', { name: /Ajouter/ })[0]);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Stock insuffisant')).toBeInTheDocument();
    expect(within(alert).getByText(/en rupture de stock/)).toBeInTheDocument();
  });
});

describe('VariantSelector', () => {
  function Harness() {
    const [sel, setSel] = useState<Selection>(initialSelection(keyboard));
    return (
      <>
        <VariantSelector product={keyboard} selection={sel} onChange={setSel} />
        <output data-testid="sel">{JSON.stringify(sel)}</output>
      </>
    );
  }

  test('builds one radio group per option with the current choice checked', () => {
    renderApp(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Disposition' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /AZERTY/ })).toHaveAttribute('aria-checked', 'true');
  });

  test('flags out-of-stock values and switches to an existing combination', async () => {
    renderApp(<Harness />);
    expect(screen.getByRole('radio', { name: /Pourpre/ })).toHaveAccessibleName(/rupture de stock/);

    await userEvent.click(screen.getByRole('radio', { name: /Marrons/ }));
    expect(screen.getByRole('radio', { name: /QWERTY/ })).toHaveAccessibleName(/combinaison indisponible/);

    await userEvent.click(screen.getByRole('radio', { name: /QWERTY/ }));
    expect(JSON.parse(screen.getByTestId('sel').textContent!)).toEqual({ Disposition: 'QWERTY (US)', Switches: 'Rouges', Couleur: 'Noir' });
  });
});

describe('Cart drawer + line items', () => {
  async function openDrawerWith(cart = cartWith([line()])) {
    mocked.get.mockResolvedValue(cart);
    const { CartDrawer } = await import('./cart/CartDrawer');
    const { useCart } = await import('@/context/CartContext');
    function Opener() {
      const { openDrawer, status } = useCart();
      return (
        <button type="button" onClick={openDrawer} disabled={status !== 'ready'}>
          ouvrir
        </button>
      );
    }
    renderApp(
      <>
        <Opener />
        <CartDrawer />
      </>
    );
    await waitFor(() => expect(screen.getByText('ouvrir')).toBeEnabled());
    await userEvent.click(screen.getByText('ouvrir'));
    return screen.getByRole('dialog');
  }

  test('changing the quantity calls the API and updates the subtotal', async () => {
    mocked.update.mockResolvedValue(cartWith([line({ quantity: 3, lineTotal: 267000 })]));
    const dialog = await openDrawerWith();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Augmenter la quantité' }));
    expect(mocked.update).toHaveBeenCalledWith('QRT-ACC-DOUGGA-M3-NOIR', 3);
    await waitFor(() => expect(within(dialog).getAllByText(/267,000/).length).toBeGreaterThan(0));
  });

  test('removing a line', async () => {
    mocked.remove.mockResolvedValue(emptyCart);
    const dialog = await openDrawerWith();
    await userEvent.click(within(dialog).getByRole('button', { name: /Retirer Souris/ }));
    expect(mocked.remove).toHaveBeenCalledWith('QRT-ACC-DOUGGA-M3-NOIR');
    expect(await within(dialog).findByText('Votre panier est vide')).toBeInTheDocument();
  });

  test('a refused quantity change is rolled back', async () => {
    const { ApiError } = jest.requireActual('@/api/client');
    mocked.update.mockRejectedValue(new ApiError('Stock insuffisant pour Souris sans fil Dougga M3 · Noir', 409));
    const dialog = await openDrawerWith();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Augmenter la quantité' }));
    await screen.findByText(/Stock insuffisant pour Souris/);
    expect(within(dialog).getByRole('group', { name: /Quantité/ })).toHaveTextContent('2');
  });

  test('shows free-shipping progress and stock issues', async () => {
    const dialog = await openDrawerWith(cartWith([line({ issue: 'insufficient_stock', stock: 1 })]));
    expect(within(dialog).getByText(/pour la livraison standard offerte/)).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Plus que 1 en stock');
  });
});
