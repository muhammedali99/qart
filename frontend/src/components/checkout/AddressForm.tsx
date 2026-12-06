import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input, Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { ArrowRightIcon } from '@/components/ui/icons';
import { useShippingMethods } from '@/hooks/queries';
import { checkoutDraft } from '@/lib/storage';
import { checkoutSchema, type CheckoutForm } from './schema';
import { ShippingMethodPicker } from './ShippingMethodPicker';

interface Props {
  defaultValues: CheckoutForm;
  governorates: string[];
  subtotal: number;
  submitting: boolean;
  onSubmit: (values: CheckoutForm) => void;
  onShippingChange?: (code: string, price: number | null) => void;
}

/** Contact + delivery address + shipping method (step "Livraison"). */
export function AddressForm({ defaultValues, governorates, subtotal, submitting, onSubmit, onShippingChange }: Props) {
  const {
    register,
    handleSubmit,
    control,
    subscribe,
    setValue,
    formState: { errors },
  } = useForm<CheckoutForm>({ resolver: zodResolver(checkoutSchema), defaultValues, mode: 'onTouched' });

  const governorate = useWatch({ control, name: 'governorate' });
  const shippingMethod = useWatch({ control, name: 'shippingMethod' });
  const { data: methods } = useShippingMethods(governorate || undefined, subtotal);

  // If the chosen method isn't available for the new governorate, fall back to standard.
  useEffect(() => {
    const current = methods?.find((m) => m.code === shippingMethod);
    if (methods && current && !current.available) setValue('shippingMethod', 'standard', { shouldValidate: true });
  }, [methods, shippingMethod, setValue]);

  useEffect(() => {
    const m = methods?.find((x) => x.code === shippingMethod);
    onShippingChange?.(shippingMethod, m?.available ? m.price : null);
  }, [methods, shippingMethod, onShippingChange]);

  // Keep a draft so a refresh doesn't lose the form (session only).
  useEffect(() => subscribe({ formState: { values: true }, callback: ({ values }) => checkoutDraft.set(values) }), [subscribe]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      <section className="card p-5 sm:p-7" aria-labelledby="contact-title">
        <h2 id="contact-title" className="text-[20px] font-extrabold">
          Contact
        </h2>
        <p className="mt-1 text-[14px] text-muted">Utilisée pour votre reçu de paiement et le suivi de la commande.</p>
        <div className="mt-5">
          <Input label="Adresse e-mail" type="email" autoComplete="email" placeholder="nom@exemple.tn" error={errors.email?.message} {...register('email')} />
        </div>
      </section>

      <section className="card p-5 sm:p-7" aria-labelledby="address-title">
        <h2 id="address-title" className="text-[20px] font-extrabold">
          Adresse de livraison
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Input label="Prénom" autoComplete="given-name" error={errors.firstName?.message} {...register('firstName')} />
          <Input label="Nom" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
          <Input
            label="Adresse"
            autoComplete="address-line1"
            placeholder="N°, rue, immeuble, étage…"
            containerClassName="sm:col-span-2"
            error={errors.line1?.message}
            {...register('line1')}
          />
          <Input label="Ville" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
          <Select label="Gouvernorat" autoComplete="address-level1" error={errors.governorate?.message} {...register('governorate')}>
            <option value="">Choisir…</option>
            {governorates.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
          <Input
            label="Code postal"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={4}
            placeholder="2070"
            error={errors.postalCode?.message}
            {...register('postalCode')}
          />
          <Input
            label="Téléphone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="22 123 456"
            hint="8 chiffres, avec ou sans +216. Le livreur vous appellera."
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>
      </section>

      <section className="card p-5 sm:p-7" aria-labelledby="shipping-title">
        <h2 id="shipping-title" className="text-[20px] font-extrabold">
          Mode de livraison
        </h2>
        <div className="mt-5">
          <ShippingMethodPicker
            methods={methods}
            value={shippingMethod}
            governorate={governorate}
            onChange={(code) => setValue('shippingMethod', code, { shouldValidate: true })}
            error={errors.shippingMethod?.message}
          />
        </div>
      </section>

      <Button type="submit" size="lg" block loading={submitting}>
        Continuer vers le paiement <ArrowRightIcon className="size-5" />
      </Button>
    </form>
  );
}
