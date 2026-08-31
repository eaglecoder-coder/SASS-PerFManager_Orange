import { z } from 'zod';

export const regionSchema = z.object({
  code: z.string().min(1, 'Code requis').max(10, '10 caractères max'),
  name: z.string().min(2, 'Nom requis').max(100, '100 caractères max'),
  is_active: z.boolean(),
});

export const partnerSchema = z.object({
  code: z.string().min(1, 'Code requis').max(20, '20 caractères max'),
  name: z.string().min(2, 'Nom requis').max(200, '200 caractères max'),
  legal_name: z.string().max(200).optional().or(z.literal('')),
  region_id: z.string().min(1, 'Région requise'),
  contact_name: z.string().max(200).optional().or(z.literal('')),
  contact_email: z.string().email('Email invalide').optional().or(z.literal('')),
  contact_phone: z.string().max(50).optional().or(z.literal('')),
  contract_start_date: z.string().optional().or(z.literal('')),
  contract_end_date: z.string().optional().or(z.literal('')),
  is_active: z.boolean(),
}).refine(
  (v) => !v.contract_start_date || !v.contract_end_date || v.contract_end_date >= v.contract_start_date,
  { message: 'La date de fin de contrat doit être postérieure au début', path: ['contract_end_date'] },
);

export const outletSchema = z.object({
  code: z.string().min(1, 'Code requis').max(20, '20 caractères max'),
  name: z.string().min(2, 'Nom requis').max(200, '200 caractères max'),
  partner_id: z.string().min(1, 'Partenaire requis'),
  address: z.string().optional().or(z.literal('')),
  is_active: z.boolean(),
});

export const userSchema = z.object({
  email: z.string().email('Email invalide'),
  full_name: z.string().min(2, 'Nom complet requis').max(200),
  role: z.enum(['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN', 'AGENCY_MANAGER']),
  region_id: z.string().optional().or(z.literal('')),
  partner_id: z.string().optional().or(z.literal('')),
  outlet_id: z.string().optional().or(z.literal('')),
  regional_manager_id: z.string().optional().or(z.literal('')),
  password: z.string().min(8, '8 caractères minimum'),
  is_active: z.boolean(),
}).superRefine((v, ctx) => {
  const scope: Record<string, string> = {
    ORANGE_ADMIN: 'Un administrateur ne porte aucun rattachement',
    ORANGE_REGIONAL: 'Sélectionnez la région de rattachement',
    PARTNER_ADMIN: 'Sélectionnez le partenaire de rattachement',
    AGENCY_MANAGER: 'Sélectionnez le point de vente de rattachement',
  };
  if (v.role === 'ORANGE_REGIONAL' && !v.region_id) ctx.addIssue({ code: 'custom', path: ['region_id'], message: scope[v.role] });
  if (v.role === 'PARTNER_ADMIN' && !v.partner_id) ctx.addIssue({ code: 'custom', path: ['partner_id'], message: scope[v.role] });
  if (v.role === 'AGENCY_MANAGER' && !v.outlet_id) ctx.addIssue({ code: 'custom', path: ['outlet_id'], message: scope[v.role] });
  if (v.role === 'ORANGE_ADMIN' && (v.region_id || v.partner_id || v.outlet_id)) {
    ctx.addIssue({ code: 'custom', path: ['role'], message: scope[v.role] });
  }
});

export const indicatorSchema = z.object({
  code: z.string().min(2, 'Code requis').max(50).regex(/^[A-Z0-9_]+$/, 'Majuscules, chiffres et underscore uniquement'),
  name: z.string().min(2, 'Nom requis').max(100),
  category: z.enum(['orange_money', 'connectivite', 'vente', 'digital']),
  unit: z.string().min(1, 'Unité requise').max(20),
  description: z.string().optional().or(z.literal('')),
  display_order: z.coerce.number().int().min(0),
  is_active: z.boolean(),
});

export const objectiveSchema = z.object({
  target_level: z.enum(['outlet', 'partner', 'region']),
  outlet_id: z.string().optional().or(z.literal('')),
  partner_id: z.string().optional().or(z.literal('')),
  region_id: z.string().optional().or(z.literal('')),
  indicator_id: z.string().min(1, 'Indicateur requis'),
  period_type: z.enum(['annual', 'quarterly', 'monthly']),
  period_year: z.coerce.number().int().min(2020).max(2100),
  period_value: z.coerce.number().int().min(1).max(12).optional().or(z.literal('')),
  target_value: z.coerce.number().positive('Valeur strictement positive'),
}).superRefine((v, ctx) => {
  if (v.target_level === 'outlet' && !v.outlet_id) ctx.addIssue({ code: 'custom', path: ['outlet_id'], message: 'Point de vente requis' });
  if (v.target_level === 'partner' && !v.partner_id) ctx.addIssue({ code: 'custom', path: ['partner_id'], message: 'Partenaire requis' });
  if (v.target_level === 'region' && !v.region_id) ctx.addIssue({ code: 'custom', path: ['region_id'], message: 'Région requise' });
  if (v.period_type !== 'annual' && !v.period_value) {
    ctx.addIssue({ code: 'custom', path: ['period_value'], message: v.period_type === 'monthly' ? 'Mois requis' : 'Trimestre requis' });
  }
  if (v.period_type === 'quarterly' && v.period_value && v.period_value > 4) {
    ctx.addIssue({ code: 'custom', path: ['period_value'], message: 'Trimestre entre 1 et 4' });
  }
});

export const commissionScaleSchema = z.object({
  indicator_id: z.string().min(1, 'Indicateur requis'),
  min_threshold: z.coerce.number().min(0, 'Seuil ≥ 0'),
  max_threshold: z.coerce.number().positive().optional().or(z.literal('')),
  commission_rate: z.coerce.number().min(0, 'Taux ≥ 0'),
  is_active: z.boolean(),
}).refine(
  (v) => v.max_threshold === '' || v.max_threshold === undefined || Number(v.max_threshold) > v.min_threshold,
  { message: 'Le seuil haut doit être supérieur au seuil bas', path: ['max_threshold'] },
);

export const actionPlanSchema = z.object({
  outlet_id: z.string().min(1, 'Point de vente requis'),
  title: z.string().min(3, 'Titre requis').max(200),
  problem: z.string().optional().or(z.literal('')),
  objective: z.string().optional().or(z.literal('')),
  action: z.string().optional().or(z.literal('')),
  responsible: z.string().optional().or(z.literal('')),
  start_date: z.string().optional().or(z.literal('')),
  end_date: z.string().optional().or(z.literal('')),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  status: z.enum(['todo', 'in_progress', 'done', 'cancelled']),
  comments: z.string().optional().or(z.literal('')),
}).refine(
  (v) => !v.start_date || !v.end_date || v.end_date >= v.start_date,
  { message: 'Date de fin antérieure au début', path: ['end_date'] },
);

export const performanceValueSchema = z.coerce.number().min(0, 'Valeur ≥ 0').max(1e9, 'Valeur trop élevée');
