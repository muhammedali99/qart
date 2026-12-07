import { useRouteError } from 'react-router';
import { useTitle } from '@/components/layout/Layout';
import { Button, ButtonLink } from '@/components/ui/Button';

/** Shown instead of a route that crashed while rendering; the header and footer stay usable. */
export default function RouteErrorPage() {
  useTitle('Erreur');
  const error = useRouteError();
  const message = error instanceof Error ? error.message : '';
  // Typical signature of a page modified behind React's back (automatic translation, extensions).
  const domTampered = /insertBefore|removeChild|not a child of this node/i.test(message);

  return (
    <div className="container-qart flex flex-col items-center py-20 text-center" role="alert">
      <img src="/brand/qart-symbole-couleur.svg" alt="" aria-hidden="true" className="size-28" />
      <p className="label-mono mt-8 text-muted">Erreur inattendue</p>
      <h1 className="mt-2 text-[34px] font-extrabold sm:text-[44px]">Une erreur est survenue.</h1>
      <p className="mt-3 max-w-md text-[16px] text-muted">
        {domTampered
          ? 'La page a été modifiée par la traduction automatique du navigateur ou une extension. Désactivez la traduction pour ce site, puis rechargez la page.'
          : 'Rechargez la page pour reprendre. Votre panier est conservé.'}
      </p>
      <div className="mt-8 flex gap-3">
        <ButtonLink to="/" variant="outline">
          Accueil
        </ButtonLink>
        <Button variant="gold" onClick={() => window.location.reload()}>
          Recharger la page
        </Button>
      </div>
    </div>
  );
}
