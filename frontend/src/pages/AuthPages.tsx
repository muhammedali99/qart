import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { toApiError } from '@/api/client';
import { useTitle } from '@/components/layout/Layout';
import { Input } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/misc';
import { env } from '@/lib/env';

/** Only allow internal redirects (prevents open redirects via ?redirect=). */
function safeRedirect(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/compte';
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="container-qart py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[28px] border border-line bg-surface lg:grid-cols-2">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-surface lg:flex">
          <img src="/brand/qart-logo-h-inverse.svg" alt="QART" className="h-8 w-auto self-start" />
          <div className="relative z-10">
            <p className="label-mono text-gold">Le port de la tech</p>
            <p className="mt-3 text-[30px] leading-[1.1] font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
              Vos commandes, votre panier, partout.
            </p>
            <p className="mt-4 text-[15px] text-surface/75">Retrouvez votre panier sur tous vos appareils et suivez vos livraisons.</p>
          </div>
          <img src="/brand/qart-symbole-inverse.svg" alt="" aria-hidden="true" className="absolute -right-20 -bottom-24 w-80 opacity-15" />
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="text-[30px] font-extrabold">{title}</h1>
          <p className="mt-2 text-[15px] text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Adresse e-mail requise.').email('Adresse e-mail invalide.'),
  password: z.string().min(1, 'Mot de passe requis.'),
});

export function LoginPage() {
  useTitle('Connexion');
  const { login, user } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const redirect = safeRedirect(params.get('redirect'));
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={redirect} replace />;

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      const u = await login(email, password);
      toast.success(`Bonjour ${u.firstName} !`, 'Vous êtes connecté.');
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(toApiError(err).message);
    }
  });

  return (
    <AuthShell title="Connexion" subtitle="Accédez à votre compte QART.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Mot de passe" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" size="lg" block loading={isSubmitting}>
          Se connecter
        </Button>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted">
        Pas encore de compte ?{' '}
        <Link to={`/inscription?redirect=${encodeURIComponent(redirect)}`} className="font-semibold text-brand hover:underline">
          Créer un compte
        </Link>
      </p>
      {env.isDev && (
        <p className="mt-6 rounded-xl bg-sand px-4 py-3 font-mono text-[12px] text-muted">
          Démo : yasmine@qart.test / Client#2026 · admin@qart.test / Admin#2026
        </p>
      )}
    </AuthShell>
  );
}

const registerSchema = z.object({
  firstName: z.string().trim().min(2, 'Prénom trop court.'),
  lastName: z.string().trim().min(2, 'Nom trop court.'),
  email: z.string().trim().min(1, 'Adresse e-mail requise.').email('Adresse e-mail invalide.'),
  password: z
    .string()
    .min(8, 'Au moins 8 caractères.')
    .regex(/[A-Za-z]/, 'Au moins une lettre.')
    .regex(/\d/, 'Au moins un chiffre.'),
});

export function RegisterPage() {
  useTitle('Créer un compte');
  const { register: signUp, user } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const redirect = safeRedirect(params.get('redirect'));
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema), mode: 'onTouched' });

  if (user) return <Navigate to={redirect} replace />;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const u = await signUp(values);
      toast.success(`Bienvenue ${u.firstName} !`, 'Votre compte est créé.');
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(toApiError(err).message);
    }
  });

  return (
    <AuthShell title="Créer un compte" subtitle="Quelques secondes suffisent.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Prénom" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <Input label="Nom" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <Input label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" block loading={isSubmitting}>
          Créer mon compte
        </Button>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted">
        Déjà inscrit ?{' '}
        <Link to={`/connexion?redirect=${encodeURIComponent(redirect)}`} className="font-semibold text-brand hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
}
