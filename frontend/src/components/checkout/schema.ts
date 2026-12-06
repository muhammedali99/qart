import { z } from 'zod';

/** Mirrors the API validation (store.json patterns) so errors show before the request. */
export const PHONE_RE = /^(\+216)?\s?[2-9]\d{7}$/;
export const POSTAL_RE = /^\d{4}$/;

export const normalizePhone = (s: string) => s.replace(/[\s.-]/g, '');

export const checkoutSchema = z.object({
  email: z.string().trim().min(1, 'Adresse e-mail requise.').email('Adresse e-mail invalide.'),
  firstName: z.string().trim().min(1, 'Prénom requis.').min(2, 'Prénom trop court.').max(60),
  lastName: z.string().trim().min(1, 'Nom requis.').min(2, 'Nom trop court.').max(60),
  line1: z.string().trim().min(1, 'Adresse requise.').min(5, 'Adresse trop courte.').max(160),
  city: z.string().trim().min(2, 'Ville requise.').max(80),
  governorate: z.string().min(1, 'Choisissez un gouvernorat.'),
  postalCode: z.string().trim().min(1, 'Code postal requis.').regex(POSTAL_RE, 'Le code postal doit contenir 4 chiffres.'),
  phone: z
    .string()
    .trim()
    .min(1, 'Numéro de téléphone requis.')
    .refine((v) => PHONE_RE.test(normalizePhone(v)), 'Numéro de téléphone tunisien invalide (8 chiffres).'),
  shippingMethod: z.string().min(1, 'Choisissez un mode de livraison.'),
});

export type CheckoutForm = z.infer<typeof checkoutSchema>;

export const emptyCheckoutForm: CheckoutForm = {
  email: '',
  firstName: '',
  lastName: '',
  line1: '',
  city: '',
  governorate: '',
  postalCode: '',
  phone: '',
  shippingMethod: 'standard',
};
