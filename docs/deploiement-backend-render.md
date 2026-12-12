# Déployer le backend CamShop sur Render

Le fichier [`../render.yaml`](../render.yaml) décrit le service Django et le
Cron de traitement des paiements. Render déploie automatiquement les deux
services depuis la branche connectée. Le frontend reste hébergé séparément.

## 1. Préparer Neon

1. Dans Neon, sélectionne le projet, la branche de production, la base et le
   rôle destinés à CamShop.
2. Copie la chaîne de connexion **pooled** depuis **Connect**. Elle utilise un
   hôte contenant `-pooler` et convient au service web qui ouvre des connexions
   courtes.
3. Garde la chaîne **directe** séparément pour les opérations de migration.
   Neon recommande une connexion directe pour les migrations et une connexion
   pooled pour le trafic web.
4. Ne partage aucune des chaînes et ne les ajoute pas au dépôt Git.

## 2. Créer les services Render avec le Blueprint

1. Ouvre le tableau de bord Render et choisis **New → Blueprint**.
2. Connecte le dépôt GitHub CamShop et sélectionne sa branche de déploiement.
3. Render détecte `render.yaml` à la racine du dépôt. Vérifie que le Blueprint
   crée `camshop-api` et `camshop-expiration-paiements` dans la région de
   Francfort.
4. Lors de l'application du Blueprint, renseigne les valeurs demandées pour
   `DATABASE_URL`, `CORS_ALLOWED_ORIGINS` et les identifiants/domaines R2.
   Utilise la connexion Neon pooled pour `DATABASE_URL`.
5. Choisis l'offre Render adaptée à ton trafic et confirme la création.

Le Blueprint fixe Python 3.13 dans `.python-version`. Le build installe
les dépendances et collecte les fichiers statiques. Il ne lance pas de
migration. Gunicorn sert l'application WSGI Django et WhiteNoise sert les
fichiers statiques.

## 3. Configurer les variables

Le Blueprint génère `SECRET_KEY`, désactive le mode debug et active le stockage
R2. Les autres paramètres sont saisis dans Render :

| Variable | Valeur |
| --- | --- |
| `DATABASE_URL` | URL Neon pooled (`-pooler`, SSL requis) |
| `CORS_ALLOWED_ORIGINS` | Origine HTTPS exacte du frontend, sans chemin ni slash final |
| `R2_ACCOUNT_ID` | Identifiant du compte Cloudflare R2 |
| `R2_ACCESS_KEY` | Access Key du jeton R2 restreint au bucket |
| `R2_SECRET_KEY` | Secret associé au jeton R2 |
| `R2_BUCKET` | Nom du bucket d'images |
| `R2_PRIVATE_BUCKET` | Nom du bucket privé réservé aux pièces d'identité; aucun domaine public |
| `R2_REGION` | `auto` |
| `R2_PUBLIC_BASE_URL` | Origine HTTPS du domaine public R2, sans chemin ni slash final |
| `DELAI_CONFIRMATION_MINUTES` | Facultatif; `10080` par défaut |

Les paramètres R2 doivent correspondre à un bucket dont le domaine public est
déjà activé. Voir la procédure R2 dans la [documentation Cloudflare](https://developers.cloudflare.com/r2/buckets/public-buckets/).
Le jeton R2 doit pouvoir lire et écrire dans les deux buckets. Le bucket
`R2_PRIVATE_BUCKET` ne doit jamais être rendu public. Le backend n'expose pas
les secrets R2 au frontend.

Le domaine Render est ajouté automatiquement à `ALLOWED_HOSTS` depuis
`RENDER_EXTERNAL_HOSTNAME`. Si un domaine API personnalisé est ajouté, ajoute
son nom d'hôte à la variable Render `ALLOWED_HOSTS`, séparé par une virgule.
Ajoute aussi l'origine du frontend à `CORS_ALLOWED_ORIGINS`.

## 4. Préparer le schéma Neon

Les migrations Django existantes doivent être appliquées **une seule fois** sur
la base Neon de production. Elles ne sont volontairement pas incluses dans le
build ni dans la commande de démarrage Render.

Avant de migrer une base Neon existante, vérifie son contenu et l'état des
migrations; obtiens l'accord des responsables autorisés. Pour une base neuve
ou approuvée :

1. Dans les variables du service Web Render, remplace temporairement
   `DATABASE_URL` pooled par la chaîne Neon **directe**.
2. Ouvre le Shell du service `camshop-api` et exécute :

   ```bash
   python manage.py migrate
   ```

3. Rétablis immédiatement la chaîne Neon pooled dans `DATABASE_URL`. Le Cron
   reprend automatiquement la valeur du service Web grâce aux références du
   Blueprint.
4. Vérifie que les tables sont disponibles puis, si nécessaire, crée le compte
   administrateur depuis le Shell :

   ```bash
   python manage.py createsuperuser
   ```

Ne lance pas `makemigrations` pour préparer le déploiement et n'utilise pas
`--fake` sans avoir comparé les tables avec les migrations.

## 5. Tâche des paiements échus

Le service Cron `camshop-expiration-paiements` lance
`python manage.py expirer_paiements` toutes les 15 minutes en UTC. Il partage
les variables Neon et R2 du service Web et appelle directement le service
métier; aucun secret Cron HTTP supplémentaire n'est requis. Consulte son
historique d'exécutions et ses journaux dans Render.

## 6. Connecter le frontend et vérifier

1. Dans le projet frontend, définis `VITE_API_URL` sur l'origine HTTPS du
   service `camshop-api`, sans chemin `/api` et sans slash final.
2. Confirme que cette origine frontend figure dans
   `CORS_ALLOWED_ORIGINS`, puis redéploie le frontend.
3. Vérifie `GET https://<service>.onrender.com/api/categories/`.
4. Teste l'inscription/la connexion, le catalogue, l'envoi d'une photo produit
   et son URL publique R2.
5. Vérifie l'historique du Cron et que les statuts des paiements échus sont
   traités.

Pour surveiller le service depuis un outil externe, configure une requête
`GET https://<service>.onrender.com/api/health/`. Cette route renvoie
`{"status":"ok"}` sans interroger la base de données. Un appel périodique
depuis cron-job.org peut réduire les périodes d'inactivité, mais ne garantit
pas une disponibilité permanente et ne remplace pas les limites du plan Render.

Après la première configuration, les mises à jour de la branche choisie
redéploient automatiquement les services Render. Le contrat API est décrit
dans [`api.md`](api.md).
