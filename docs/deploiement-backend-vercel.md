# Déployer le backend CamShop sur Vercel

Le frontend reste hébergé séparément. Le backend Django est déployé comme
projet Vercel distinct, avec `backend/` comme répertoire racine. Les
redéploiements sont déclenchés automatiquement par les mises à jour de la
branche configurée dans Vercel.

## 1. Créer le projet Vercel

1. Importer le dépôt GitHub CamShop dans Vercel.
2. Dans **Root Directory**, sélectionner `backend`.
3. Laisser Vercel détecter Django à partir de `manage.py` et de
   `config.wsgi.application`; ne pas définir de commande de migration.
   `backend/vercel.json` configure la tâche périodique.
4. Choisir la branche à déployer automatiquement (par exemple `main`).
5. Ajouter les variables ci-dessous dans les environnements Vercel utilisés.

## 2. Variables d'environnement

Ne pas copier de secrets dans Git ou dans ce document. Saisir les valeurs
directement dans les paramètres Vercel.

| Variable | Valeur |
| --- | --- |
| `SECRET_KEY` | Une clé Django aléatoire et privée |
| `DEBUG` | `False` |
| `DATABASE_URL` | URL de connexion Neon avec SSL; utiliser l'URL de pool Neon pour un environnement serverless |
| `ALLOWED_HOSTS` | Hôtes API, séparés par des virgules; Vercel ajoute aussi son `VERCEL_URL` |
| `CORS_ALLOWED_ORIGINS` | Origine HTTPS exacte du frontend, sans chemin |
| `CSRF_TRUSTED_ORIGINS` | Origine HTTPS du domaine admin/API si nécessaire |
| `MEDIA_STORAGE` | `r2` |
| `AWS_ACCESS_KEY_ID` | Identifiant d'accès R2 |
| `AWS_SECRET_ACCESS_KEY` | Secret R2 |
| `AWS_STORAGE_BUCKET_NAME` | Nom du bucket R2 |
| `AWS_S3_ENDPOINT_URL` | `https://<account-id>.r2.cloudflarestorage.com` |
| `AWS_S3_REGION_NAME` | `auto` |
| `R2_PUBLIC_BASE_URL` | Origine HTTPS publique configurée pour le bucket, sans chemin |
| `VERCEL_CRON_SECRET` | Secret aléatoire utilisé pour protéger la tâche périodique |
| `CRON_SECRET` | La même valeur que `VERCEL_CRON_SECRET`, pour l'en-tête Cron Vercel |
| `DELAI_CONFIRMATION_MINUTES` | Facultatif; `10080` par défaut |

Configurer un domaine public Cloudflare pour le bucket R2 avant d'utiliser
`R2_PUBLIC_BASE_URL`. Les images du catalogue sont publiques; ne pas mettre
l'URL de l'API S3 privée dans cette variable. Les téléchargements utilisent un
préfixe `media/`.

## 3. Relier le frontend

Dans les variables d'environnement du projet frontend, définir
`VITE_API_URL` sur l'origine HTTPS du backend, sans chemin `/api` et sans slash
final. Ajouter cette même origine frontend à `CORS_ALLOWED_ORIGINS` côté
backend. Redéployer le frontend après le changement de variable.

## 4. Neon et migrations

Le backend utilise `DATABASE_URL`; aucune URL ou valeur du fichier `.env` ne
doit être copiée ici. Le déploiement ne lance volontairement aucune migration
automatique. La base Neon doit déjà contenir le schéma correspondant aux
migrations versionnées dans le dépôt. Toute migration de la base Neon partagée
doit être approuvée puis exécutée par les responsables autorisés; ne pas lancer
`migrate` depuis une étape de build Vercel.

## 5. Tâche périodique des échéances

Vercel appelle `/api/cron/expire-paiements/` toutes les 15 minutes. Le endpoint
vérifie l'en-tête `Authorization: Bearer ...`, rembourse les paiements mobiles
échus, met à jour les commandes concernées et restitue le stock réservé.
Confirmer que le plan Vercel utilisé autorise cette fréquence de Cron.

## 6. Vérification après déploiement

1. Confirmer que le déploiement Vercel est actif.
2. Appeler `GET /api/categories/`; une réponse JSON valide confirme que la
   fonction répond et que la base est joignable.
3. Vérifier depuis le frontend que la connexion, le catalogue et les photos R2
   fonctionnent avec les domaines de production.
4. Vérifier dans les journaux Vercel que la tâche Cron s'exécute; ne jamais
   afficher ses variables secrètes dans les journaux.

Le contrat des routes et formats utilisés par le frontend est décrit dans
[`api.md`](api.md).
