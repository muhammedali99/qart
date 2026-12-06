import { useTitle } from '@/components/layout/Layout';
import { ButtonLink } from '@/components/ui/Button';

export default function NotFoundPage() {
  useTitle('Page introuvable');
  return (
    <div className="container-qart flex flex-col items-center py-20 text-center">
      <img src="/brand/qart-symbole-couleur.svg" alt="" aria-hidden="true" className="size-28" />
      <p className="label-mono mt-8 text-muted">Erreur 404</p>
      <h1 className="mt-2 text-[34px] font-extrabold sm:text-[44px]">Ce quai n'existe pas.</h1>
      <p className="mt-3 max-w-md text-[16px] text-muted">La page demandée a peut-être été déplacée. Reprenez la navigation depuis l'accueil ou le catalogue.</p>
      <div className="mt-8 flex gap-3">
        <ButtonLink to="/" variant="outline">
          Accueil
        </ButtonLink>
        <ButtonLink to="/catalogue" variant="gold">
          Voir le catalogue
        </ButtonLink>
      </div>
    </div>
  );
}
