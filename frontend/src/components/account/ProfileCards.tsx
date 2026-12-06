import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { toApiError } from '@/api/client';
import { checkoutSchema, normalizePhone } from '@/components/checkout/schema';
import { Input, Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { MapPinIcon, UserIcon } from '@/components/ui/icons';
import { formatPhone } from '@/lib/format';
import type { ProfileAddress, User } from '@/types';

const identitySchema = checkoutSchema.pick({ firstName: true, lastName: true });
const addressSchema = checkoutSchema.pick({ line1: true, city: true, governorate: true, postalCode: true, phone: true });
type Identity = { firstName: string; lastName: string };

function CardHeader({ id, icon, title, action }: { id: string; icon: ReactNode; title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2.5 text-[18px] font-extrabold">
        <span className="grid size-9 place-items-center rounded-full bg-sand text-brand">{icon}</span>
        {title}
      </h2>
      {action}
    </div>
  );
}

const linkButton = 'min-h-11 rounded-lg px-2 text-[14px] font-semibold text-brand hover:underline';

/** Shared save logic: always sends the full profile so each card only edits its own part. */
function useSaveProfile() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  return async (patch: Partial<{ firstName: string; lastName: string; address: ProfileAddress | null }>, message: string) => {
    if (!user) return false;
    try {
      const current = user.address?.line1 ? (user.address as ProfileAddress) : null;
      await updateProfile({ firstName: user.firstName, lastName: user.lastName, address: current, ...patch });
      toast.success(message);
      return true;
    } catch (err) {
      toast.error('Enregistrement impossible', toApiError(err).message);
      return false;
    }
  };
}

export function IdentityCard({ user }: { user: User }) {
  const [editing, setEditing] = useState(false);
  const save = useSaveProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Identity>({ resolver: zodResolver(identitySchema), values: { firstName: user.firstName, lastName: user.lastName } });

  const cancel = () => {
    reset();
    setEditing(false);
  };

  return (
    <section className="card p-6" aria-labelledby="identity-title">
      <CardHeader
        id="identity-title"
        icon={<UserIcon className="size-[18px]" />}
        title="Profil"
        action={
          !editing && (
            <button type="button" className={linkButton} onClick={() => setEditing(true)} aria-label="Modifier le profil">
              Modifier
            </button>
          )
        }
      />
      {editing ? (
        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={handleSubmit(async (v) => {
            if (await save(v, 'Profil mis à jour')) setEditing(false);
          })}
        >
          <Input label="Prénom" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <Input label="Nom" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
          <p className="text-[13px] text-muted">L'adresse e-mail ({user.email}) sert d'identifiant et ne peut pas être modifiée.</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={isSubmitting}>
              Enregistrer
            </Button>
            <Button size="sm" variant="ghost" onClick={cancel}>
              Annuler
            </Button>
          </div>
        </form>
      ) : (
        <dl className="mt-5 space-y-3 text-[15px]">
          <div>
            <dt className="label-mono text-[11px] text-muted">Nom</dt>
            <dd className="mt-0.5 font-semibold">
              {user.firstName} {user.lastName}
            </dd>
          </div>
          <div>
            <dt className="label-mono text-[11px] text-muted">E-mail</dt>
            <dd className="mt-0.5 break-all">{user.email}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}

const EMPTY_ADDRESS: ProfileAddress = { line1: '', city: '', governorate: '', postalCode: '', phone: '' };

export function AddressCard({ user, governorates }: { user: User; governorates: string[] }) {
  const address = user.address?.line1 ? (user.address as ProfileAddress) : null;
  const [editing, setEditing] = useState(false);
  const save = useSaveProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileAddress>({ resolver: zodResolver(addressSchema), values: address ?? EMPTY_ADDRESS, mode: 'onTouched' });

  const cancel = () => {
    reset();
    setEditing(false);
  };

  return (
    <section className="card p-6" aria-labelledby="address-title">
      <CardHeader
        id="address-title"
        icon={<MapPinIcon className="size-[18px]" />}
        title="Adresse"
        action={
          !editing &&
          address && (
            <button type="button" className={linkButton} onClick={() => setEditing(true)} aria-label="Modifier l'adresse">
              Modifier
            </button>
          )
        }
      />

      {editing ? (
        <form
          noValidate
          className="mt-5 space-y-4"
          onSubmit={handleSubmit(async (v) => {
            if (await save({ address: { ...v, phone: normalizePhone(v.phone) } }, 'Adresse enregistrée')) setEditing(false);
          })}
        >
          <Input label="Adresse" autoComplete="street-address" placeholder="N°, rue, immeuble…" error={errors.line1?.message} {...register('line1')} />
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <Input label="Ville" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
            <Input label="Code postal" inputMode="numeric" autoComplete="postal-code" maxLength={4} error={errors.postalCode?.message} {...register('postalCode')} />
          </div>
          <Select label="Gouvernorat" error={errors.governorate?.message} {...register('governorate')}>
            <option value="">Choisir…</option>
            {governorates.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
          <Input label="Téléphone" type="tel" autoComplete="tel" placeholder="+216 22 123 456" error={errors.phone?.message} {...register('phone')} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" loading={isSubmitting}>
              Enregistrer
            </Button>
            <Button size="sm" variant="ghost" onClick={cancel}>
              Annuler
            </Button>
            {address && (
              <button
                type="button"
                className="ml-auto min-h-11 px-2 text-[14px] font-medium text-error hover:underline"
                onClick={async () => {
                  if (await save({ address: null }, 'Adresse supprimée')) setEditing(false);
                }}
              >
                Supprimer
              </button>
            )}
          </div>
        </form>
      ) : address ? (
        <address className="mt-5 text-[15px] not-italic leading-relaxed">
          <p className="font-semibold">
            {user.firstName} {user.lastName}
          </p>
          <p className="text-muted">{address.line1}</p>
          <p className="text-muted">
            {address.postalCode} {address.city}, {address.governorate}
          </p>
          <p className="text-muted">{formatPhone(address.phone)}</p>
          <p className="mt-3 text-[13px] text-muted">Utilisée pour pré-remplir le paiement.</p>
        </address>
      ) : (
        <div className="mt-5">
          <p className="text-[15px] text-muted">Enregistrez une adresse pour pré-remplir vos prochaines commandes.</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => setEditing(true)}>
            Ajouter une adresse
          </Button>
        </div>
      )}
    </section>
  );
}
