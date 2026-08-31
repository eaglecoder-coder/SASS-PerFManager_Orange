# PERFManager — Pilotage de la performance réseau · Orange CI

Plateforme SaaS de monitoring de performance pour le réseau de partenaires distributeurs d'Orange Côte d'Ivoire.

## Architecture

```
ORANGE_CI (ORANGE_ADMIN)
  └── Régions (ORANGE_REGIONAL)
        └── Partenaires distributeurs (PARTNER_ADMIN)
              └── Points de vente (AGENCY_MANAGER)
```

**Règle d'isolation critique** : un manager de PdV ne peut *jamais* accéder aux données d'un autre PdV — appliquée en base via RLS PostgreSQL (`supabase/migrations/012_rls_policies.sql`), pas au frontend.

## Base de données (Supabase)

Scripts dans `supabase/migrations/`, à exécuter dans l'ordre :

| Fichier | Contenu |
|---|---|
| `001` → `011` | Création des 11 tables (régions, partenaires, PdV, users, KPI, objectifs, performances, barèmes, plans d'action, audit, notifications) |
| `012_rls_policies.sql` | Politiques RLS complètes par rôle |
| `013_get_user_profile.sql` | Fonction `get_user_profile()` (chaîne PdV → Partenaire → Région → Resp. régional) |
| `014_audit_triggers.sql` | Triggers d'audit INSERT/UPDATE/DELETE + `updated_at` |
| `015_seed_data.sql` | Données de test : 1 région, 2 partenaires, 4 PdV, 4 users, 10 KPI, 30 jours de performances |

### Exécution

```bash
npm install
supabase start                              # instance locale (ou projet Supabase cloud)
for f in supabase/migrations/*.sql; do
  supabase db execute --file "$f"
done
cp .env.example .env                        # VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

### Comptes de démonstration (mot de passe : `Demo1234!`)

| Rôle | Email | Périmètre |
|---|---|---|
| ORANGE_ADMIN | `admin@orange.ci` | National |
| ORANGE_REGIONAL | `regional.abj@orange.ci` | Région Abidjan |
| PARTNER_ADMIN | `admin@agd.ci` | Africa Global Distribution |
| AGENCY_MANAGER | `manager.marcory@agd.ci` | Agence Marcory Zone 4 uniquement |

## Frontend

React 18 + TypeScript strict · Tailwind CSS · Recharts · Zod + React Hook Form · xlsx + papaparse.

```
src/
├── components/ui/       # primitives (boutons, cartes, modales, tables…)
├── components/layout/   # AppShell : Sidebar adaptative, Header (chaîne hiérarchique), ProtectedRoute
├── features/            # auth, dashboard (4 vues), performances, objectives, admin, action-plans, reports, audit
├── hooks/               # useAuth (AuthProvider + profil complet)
├── lib/                 # db (données locales), api (requêtes scopées par rôle), validators (Zod), export, format
├── types/ · constants/
```

> Le build de démonstration embarque une couche de données locale (`src/lib/db.ts`) qui reproduit fidèlement le schéma Supabase **et l'application des politiques RLS** (`src/lib/api.ts`). En production, remplacer les appels de `api.ts` par le client `@supabase/supabase-js` — les signatures sont identiques, la sécurité reste portée par la base.

## Tests manuels

1. **Login par rôle** : se connecter avec chacun des 4 comptes → redirection vers le dashboard du rôle, menus sidebar différents.
2. **Isolation manager** : avec `manager.marcory@agd.ci`, vérifier que l'onglet Performances ne montre que l'Agence Marcory Zone 4 ; toute tentative d'URL/API vers un autre PdV est rejetée (`Accès refusé`).
3. **Anti-doublon** : saisir une performance sur une date déjà couverte → erreur listant les KPI déjà saisis (contrainte `UNIQUE(outlet_id, indicator_id, performance_date)`).
4. **Objectifs** : créer un objectif mensuel PdV en tant qu'admin → visible en lecture seule côté manager ; vérifier écart = réalisé − objectif et taux = réalisé/objectif × 100.
5. **Commissions** : consulter l'estimation sur le dashboard Partenaire → cohérente avec les paliers des barèmes (onglet Admin → Barèmes).
6. **Alertes** : un jour sans saisie génère une notification « Saisie manquante » (cloche du header) ; un PdV sous 70 % de son objectif mensuel est marqué rouge.
7. **Exports** : onglet Rapports → exporter en CSV puis en Excel → fichiers ouverts et colonnes correctes.
8. **Audit** : en tant qu'admin, onglet Journal d'audit → chaque création/modification précédente est tracée (action, table, ancien/nouveau payload).
