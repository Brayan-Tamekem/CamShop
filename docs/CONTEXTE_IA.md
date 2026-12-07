# CONTEXTE_IA — Règles du projet pour les assistants IA

> À lire **avant toute modification**. Ce fichier résume ce qui est déjà décidé dans le cahier des charges et le cahier de conception.
> Si une demande contredit ce fichier, **ne pas l'appliquer : poser la question**.
> Copies du même contenu : `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`.

---

## 1. Le projet en bref

Plateforme web de commerce électronique **multi-vendeurs** (projet universitaire, prototype, 8 jours de développement).

| Rôle | Ce qu'il fait |
|---|---|
| CLIENT | Consulte le catalogue, gère son panier, commande, suit et confirme ses commandes |
| VENDEUR | Gère ses produits et ses commandes. N'a accès à son espace **qu'une fois validé** par un modérateur |
| MODERATEUR | Valide ou refuse les demandes d'inscription des vendeurs (motif obligatoire en cas de refus). Ne gère **ni** produits **ni** commandes |
| ADMIN | Supervise tout : utilisateurs, modérateurs, catégories, produits, commandes, statistiques |

Deux modes de commande :
- **WhatsApp (réel)** : la plateforme ouvre un lien `https://wa.me/237XXXXXXXXX?text=<message encodé>`.
- **MTN MoMo / Orange Money (SIMULÉS)** : **aucune** vraie transaction, **aucun** appel à un opérateur.

Interface entièrement **en français**. Montants en **FCFA** (nombres entiers).

---

## 2. Technologies — imposées, ne pas en ajouter

| Partie | Outils autorisés |
|---|---|
| Backend | Python, Django, Django REST Framework, djangorestframework-simplejwt, django-cors-headers, psycopg, dj-database-url, Pillow |
| Base de données | PostgreSQL hébergé sur **Neon** (branche `dev` pour développer, branche `main` pour la version en ligne) |
| Frontend | React (Vite), React Router, Axios, **CSS simple** (pas de Tailwind, Bootstrap, MUI, etc.) |

**Aucune nouvelle bibliothèque** sans l'accord du responsable de pôle (backend : Herman, frontend : Elena).

---

## 3. Organisation du dépôt

```
plateforme-ecommerce/
├── backend/            projet Django
│   ├── comptes/        utilisateurs, connexion, rôles, demandes vendeurs, modération, administration
│   ├── catalogue/      catégories, produits, recherche et filtres
│   ├── commandes/      commandes, lignes de commande, statuts, lien WhatsApp
│   └── paiements/      paiements simulés, code de confirmation, échéances (services.py)
├── frontend/
│   └── src/
│       ├── pages/      une page par écran
│       ├── components/ composants communs (à réutiliser en priorité)
│       ├── services/   appels à l'API (Axios)
│       └── context/    connexion (AuthContext), panier
└── docs/
    ├── api.md          CONTRAT D'API — référence obligatoire
    ├── conception/     schéma de la base, décisions
    ├── tests/          scénarios et comptes de test
    ├── maquettes/      exports Figma
    └── captures/
```

---

## 4. Données — noms à respecter exactement

| Table | Champs principaux |
|---|---|
| Utilisateur | nom, email, telephone, mot de passe, adresse, role, actif |
| ProfilVendeur | utilisateur, nom_boutique, numero_whatsapp, description, statut, motif_refus |
| Categorie | nom |
| Produit | vendeur, categorie, nom, description, prix, stock, image, actif |
| Commande | client, vendeur, mode, statut, total, adresse_livraison, date |
| LigneCommande | commande, produit, quantite, prix_unitaire |
| Paiement | commande, operateur, numero, montant, statut, code_confirmation, echeance |

Le schéma exact et à jour est dans `docs/conception/`. **En cas de différence, c'est ce schéma qui fait foi.**

### Valeurs fixes

- `Utilisateur.role` : `CLIENT`, `VENDEUR`, `MODERATEUR`, `ADMIN`
- `ProfilVendeur.statut` : `EN_ATTENTE`, `VALIDE`, `REFUSE`
- `Commande.mode` : `WHATSAPP`, `MOMO`, `OM`
- `Commande.statut` : `EN_ATTENTE`, `ACCEPTEE`, `REFUSEE`, `EN_LIVRAISON`, `LIVREE`, `REMBOURSEE`
- `Paiement.statut` : `BLOQUE`, `LIBERE`, `REMBOURSE`

---

## 5. Règles de gestion à ne jamais contourner

1. Un panier contenant les produits de plusieurs vendeurs crée **une commande par vendeur**.
2. La quantité commandée ne peut **pas dépasser le stock**. Le stock est déduit à la commande et **rétabli** en cas de refus ou de remboursement. Un produit dont le stock est à 0 est « indisponible ».
3. Passages de statut autorisés **uniquement** :
   `EN_ATTENTE → ACCEPTEE` ou `REFUSEE`, puis `ACCEPTEE → EN_LIVRAISON`, puis `EN_LIVRAISON → LIVREE` (confirmation du client), ou `REMBOURSEE` (délai dépassé).
4. Commande MoMo/OM : à la création, le paiement passe à `BLOQUE` avec un **code unique à 6 chiffres** et une **échéance** = maintenant + `DELAI_CONFIRMATION_MINUTES`.
5. Le code est visible par le **vendeur**, qui le communique au client. Bon code saisi par le client : commande `LIVREE` et paiement `LIBERE`. Mauvais code : message « Code incorrect », **rien ne change**.
6. Refus du vendeur sur une commande payée : paiement `REMBOURSE` tout de suite.
7. Échéance passée sans confirmation : paiement `REMBOURSE` et commande `REMBOURSEE`. C'est le rôle de `verifier_echeances()` dans `paiements/services.py`.
8. Commande WhatsApp : pas de code ; le client confirme avec le bouton « J'ai reçu ma commande ».
9. Un vendeur ne voit et ne modifie **que ses propres** produits et commandes.
10. Un compte suspendu (`actif = False`) ne peut plus se connecter.

---

## 6. Règles backend

- **L'API suit `docs/api.md` à la lettre** : adresses, méthodes, champs, codes d'erreur. Si une route manque ou semble fausse : **s'arrêter et demander**. Ne rien inventer.
- Toutes les routes commencent par `/api/`.
- Chaque route vérifie le rôle : réponse `401` si l'utilisateur n'est pas connecté, `403` si son rôle n'est pas autorisé.
- Messages d'erreur renvoyés **en français**, compréhensibles par un utilisateur.
- La logique métier (paiement, code, échéance) va dans `services.py`, pas dans les vues.
- Réglages lus depuis `.env` : `DATABASE_URL`, `SECRET_KEY`, `DELAI_CONFIRMATION_MINUTES`, adresse du frontend pour CORS.
- 🚫 **Ne jamais modifier `models.py` ni créer ou lancer de migrations** (`makemigrations`, `migrate`). La base Neon est partagée : c'est réservé à Herman et Dumes.
- 🚫 Ne pas modifier la commande `charger_demo` sans prévenir Manuella.

---

## 7. Règles frontend

- Appeler l'API **uniquement** par `src/services/`, avec l'adresse lue dans `VITE_API_URL`.
- **Réutiliser les composants communs** (Bouton, Champ, CarteProduit, Tableau, BadgeStatut, Message, Chargement, en-tête, pied de page) avant d'en créer un nouveau.
- Respecter les maquettes Figma et la charte : couleurs, police, boutons.
- Toute page doit fonctionner sur **ordinateur et sur téléphone** (largeur 375 px, sans défilement horizontal).
- Le panier est stocké dans le navigateur (`localStorage`) via le contexte panier.
- Toujours afficher un indicateur de chargement, un message de confirmation après chaque action importante, et un message d'erreur clair en cas d'échec.
- Session expirée (`401`) : retour à la page de connexion.

---

Les tris et filtres du catalogue, des commandes et des listes d'administration
sont appliqués côté frontend aux données déjà chargées ; ils ne changent pas
le contrat d'API.

## 8. Méthode de travail avec l'IA

1. **Une tâche du planning à la fois**, recopiée mot pour mot avec son critère « Terminé quand ».
2. **Proposer un plan d'abord** (fichiers créés ou modifiés). N'écrire du code qu'**après accord**.
3. Modifier **uniquement** les fichiers nécessaires à la tâche. Pas de « nettoyage » ni de réécriture de code qui fonctionne.
4. Ne pas renommer de route, de champ, de statut ni de fichier existant.
5. En cas de doute ou d'incohérence avec ce fichier ou `docs/api.md` : **poser la question**.
6. À la fin, résumer ce qui a été fait et **comment vérifier le critère « Terminé quand »**.

---

## 9. Interdits absolus

- 🚫 Lire, afficher ou recopier le fichier `.env`, l'adresse de connexion Neon, des mots de passe ou des jetons.
- 🚫 Lancer `makemigrations` ou `migrate`, ou modifier les modèles.
- 🚫 Ajouter une bibliothèque (`pip install`, `npm install <paquet>`).
- 🚫 Lancer `git push`, `git reset --hard`, ou supprimer des fichiers sans accord explicite.
- 🚫 Effectuer un vrai paiement ou appeler une API d'opérateur (MTN, Orange).
- 🚫 Ajouter une fonctionnalité qui n'est pas dans le planning.

---

## 10. Git

- Branche par tâche : `feature/<module>-<prénom>` (ex. `feature/panier-mohamadou`).
- Pull request vers `develop`, relue par un autre membre. Seul Brayan fusionne `develop` dans `main`.
- Messages de commit courts, en français, au présent : « Ajoute la page panier », « Corrige le filtre par prix ».
