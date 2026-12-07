import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { Button } from '@/components/ui/Button';
import RouteErrorPage from './RouteErrorPage';

function Boom({ message }: { message: string }): never {
  throw new Error(message);
}

function renderCrash(message: string) {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const router = createMemoryRouter([{ path: '/', element: <Boom message={message} />, errorElement: <RouteErrorPage /> }]);
  return render(<RouterProvider router={router} />);
}

afterEach(() => jest.restoreAllMocks());

describe('RouteErrorPage', () => {
  it('replaces a crashed page with a French message and a reload action', () => {
    renderCrash('boom');
    expect(screen.getByRole('heading', { name: 'Une erreur est survenue.' })).toBeInTheDocument();
    expect(screen.getByText(/Votre panier est conservé/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeInTheDocument();
  });

  it('points to automatic translation when the DOM was modified behind React', () => {
    renderCrash("Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.");
    expect(screen.getByText(/traduction automatique du navigateur/)).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('survives the browser translating its label before the spinner appears', async () => {
    function Submit() {
      const [loading, setLoading] = useState(false);
      return (
        <Button loading={loading} onClick={() => setLoading(true)}>
          Continuer vers le paiement
        </Button>
      );
    }
    render(<Submit />);
    const button = screen.getByRole('button', { name: 'Continuer vers le paiement' });

    // What Google Translate does: every text node is replaced by <font><font>…</font></font>.
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    for (const t of texts) {
      const font = document.createElement('font');
      font.textContent = t.nodeValue;
      t.replaceWith(font);
    }

    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveTextContent('Traitement en cours');
  });
});
