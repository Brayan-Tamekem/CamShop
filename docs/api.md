# Contrat d'API CamShop

Toutes les adresses sont relatives à l'origine du backend et commencent par
`/api/`. Les champs et statuts métier suivent
[`conception/schema-base.dbml`](conception/schema-base.dbml) et
[`CONTEXTE_IA.md`](CONTEXTE_IA.md).

## État du contrat

- **Implémenté** : les routes des sections 1 à 7.
- Les noms de champs et formats ci-dessous sont le contrat des services
  frontend. Les paiements mobiles sont simulés; aucune transaction opérateur
  n'est déclenchée.
- Les noms de champs des relations utilisent les identifiants du schéma
  (`vendeur_id`, `categorie_id`, etc.). Le champ image du produit est `photo`;
  la date de commande est `date_creation`.

### Erreurs communes

Les réponses d'erreur sont en français. Format attendu pour une erreur générale :

```json
{"detail": "Vous n'êtes pas autorisé à effectuer cette action."}
```

Les erreurs de validation peuvent être associées au champ concerné :

```json
{"nom_boutique": ["Ce champ est obligatoire."]}
```

Codes prévus : `400` données invalides ou transition interdite, `401` session
absente ou expirée, `403` rôle non autorisé, `404` ressource absente ou
inaccessible, `409` conflit avec une ressource existante. Les routes publiques
de compte ne requièrent pas de session.

## 1. Comptes — routes implémentées

### `POST /api/auth/inscription/`

- **Rôle** : public.
- **Données** :

```json
{
  "nom": "Amina",
  "email": "amina@example.com",
  "telephone": "237600000000",
  "password": "motdepasse"
}
```

- **Réponse `201`** :

```json
{"nom": "Amina", "email": "amina@example.com", "telephone": "237600000000"}
```

- **Erreurs** : `400` champs invalides, email déjà utilisé ou mot de passe de
  moins de 8 caractères. Le téléphone est obligatoire au format
  `237XXXXXXXXX` (12 chiffres). L'adresse e-mail est enregistrée en minuscules;
  une adresse déjà utilisée est détectée sans tenir compte de la casse.

### `POST /api/auth/connexion/`

- **Rôle** : public.
- **Données** :

```json
{"email": "amina@example.com", "password": "motdepasse"}
```

- La connexion ne tient pas compte de la casse de l'adresse e-mail. Si les
  identifiants sont incorrects ou le compte inexistant/inactif, l'API renvoie
  `401` avec le message générique `Adresse e-mail ou mot de passe incorrect.`

- **Réponse `200`** :

```json
{
  "refresh": "<jeton>",
  "access": "<jeton>",
  "role": "CLIENT",
  "nom": "Amina"
}
```

- **Erreurs** : `400` champs manquants ou mal formés, `401` identifiants
  incorrects ou compte inactif.

### `POST /api/auth/refresh/`

- **Rôle** : public, avec un jeton de rafraîchissement valide.
- **Données** :

```json
{"refresh": "<jeton>"}
```

- **Réponse `200`** :

```json
{"access": "<nouveau-jeton>"}
```

- **Erreurs** : `400` jeton mal formé, `401` jeton invalide ou expiré.

### `GET /api/auth/moi/`

- **Rôle** : tout utilisateur connecté (`CLIENT`, `VENDEUR`, `MODERATEUR`,
  `ADMIN`).
- **Données** : aucune.
- **Réponse `200`** :

```json
{
  "id": 12,
  "nom": "Amina",
  "email": "amina@example.com",
  "telephone": "237600000000",
  "adresse": "Douala",
  "role": "CLIENT"
}
```

- **Erreurs** : `401` session absente ou expirée.

### `PATCH /api/auth/moi/`

- **Rôle** : tout utilisateur connecté; seuls `nom`, `telephone` et `adresse`
  sont modifiables.
- **Données** :

```json
{"nom": "Amina N.", "telephone": "237600000001", "adresse": "Yaoundé"}
```

- **Réponse `200`** : même forme que `GET /api/auth/moi/`, avec les valeurs
  mises à jour.
- **Erreurs** : `400` données invalides, `401` session absente ou expirée.

## 2. Vendeurs et modération

### `POST /api/vendeurs/demande/`

- **Rôle** : `CLIENT`.
- **Données** : formulaire `multipart/form-data` :

```json
{
  "nom_boutique": "Chez Amina",
  "numero_whatsapp": "237600000000",
  "description": "Accessoires faits main",
  "numero_cni": "123456789",
  "cni_image": "<fichier image recto CNI>",
  "selfie_image": "<fichier image selfie>"
}
```

- **Réponse `201`** :

```json
{
  "id": 4,
  "utilisateur_id": 12,
  "nom_boutique": "Chez Amina",
  "numero_whatsapp": "237600000000",
  "numero_cni": "123456789",
  "cni_url": "/api/moderation/demandes-vendeurs/4/documents/cni/",
  "selfie_url": "/api/moderation/demandes-vendeurs/4/documents/selfie/",
  "description": "Accessoires faits main",
  "statut": "EN_ATTENTE",
  "motif_refus": ""
}
```

- **Erreurs** : `400` numéro WhatsApp invalide ou demande déjà existante,
  `401` session absente, `403` rôle non autorisé.
- Les deux images sont obligatoires (JPEG, PNG ou WebP, 5 Mo maximum chacune).
  Les URL des pièces renvoient les fichiers uniquement aux modérateurs connectés.

### `GET /api/vendeurs/demande/`

- **Rôle** : `CLIENT` ou `VENDEUR`; retourne uniquement la demande de l'utilisateur.
- **Données** : aucune.
- **Réponse `200`** : objet ProfilVendeur de la réponse précédente.
- **Erreurs** : `401` session absente, `403` rôle non autorisé, `404` aucune
  demande trouvée.

### `GET /api/moderation/demandes-vendeurs/`

- **Rôle** : `MODERATEUR`.
- **Données** : aucune.
- **Réponse `200`** :

```json
[
  {
    "id": 4,
    "utilisateur_id": 12,
    "nom_boutique": "Chez Amina",
    "numero_whatsapp": "237600000000",
    "description": "Accessoires faits main",
    "statut": "EN_ATTENTE",
    "motif_refus": ""
  }
]
```

- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `GET /api/moderation/demandes-vendeurs/{id}/`

- **Rôle** : `MODERATEUR`.
- **Données** : aucune.
- **Réponse `200`** : un objet ProfilVendeur comme dans la liste.
- **Erreurs** : `401` session absente, `403` rôle non autorisé, `404` demande
  absente.

### `POST /api/moderation/demandes-vendeurs/{id}/valider/`

- **Rôle** : `MODERATEUR`.
- **Données** : aucune.
- **Réponse `200`** :

```json
{"id": 4, "statut": "VALIDE", "motif_refus": ""}
```

- **Erreurs** : `400` demande déjà traitée, `401` session absente, `403` rôle
  non autorisé, `404` demande absente.

### `POST /api/moderation/demandes-vendeurs/{id}/refuser/`

- **Rôle** : `MODERATEUR`.
- **Données** :

```json
{"motif_refus": "Les informations de la boutique sont incomplètes."}
```

- **Réponse `200`** :

```json
{
  "id": 4,
  "statut": "REFUSE",
  "motif_refus": "Les informations de la boutique sont incomplètes."
}
```

- **Erreurs** : `400` motif vide ou demande déjà traitée, `401` session absente,
  `403` rôle non autorisé, `404` demande absente.

## 3. Catégories

### `GET /api/categories/`

- **Rôle** : public.
- **Données** : aucune.
- **Réponse `200`** :

```json
[{"id": 2, "nom": "Accessoires"}]
```

- **Erreurs** : aucune erreur métier prévue.

### `GET /api/categories/{id}/`

- **Rôle** : public.
- **Données** : aucune.
- **Réponse `200`** :

```json
{"id": 2, "nom": "Accessoires"}
```

- **Erreurs** : `404` catégorie absente.

### `POST /api/categories/`

- **Rôle** : `ADMIN`.
- **Données** : `{"nom": "Accessoires"}`.
- **Réponse `201`** : `{"id": 2, "nom": "Accessoires"}`.
- **Erreurs** : `400` nom invalide ou déjà utilisé, `401` session absente,
  `403` rôle non autorisé.

### `PATCH /api/categories/{id}/`

- **Rôle** : `ADMIN`.
- **Données** : `{"nom": "Accessoires de mode"}`.
- **Réponse `200`** : catégorie mise à jour.
- **Erreurs** : `400` nom invalide ou déjà utilisé, `401` session absente,
  `403` rôle non autorisé, `404` catégorie absente.

### `DELETE /api/categories/{id}/`

- **Rôle** : `ADMIN`.
- **Données** : aucune.
- **Réponse `204`** : aucun corps.
- **Erreurs** : `401` session absente, `403` rôle non autorisé, `404` catégorie
  absente, `409` catégorie encore utilisée par un produit.

## 4. Produits

### `GET /api/produits/`

- **Rôle** : public; `ADMIN` peut également consulter la liste complète.
- **Données** : aucune.
- **Réponse `200`** :

```json
[
  {
    "id": 31,
    "vendeur_id": 12,
    "categorie_id": 2,
    "nom": "Sac tissé",
    "description": "Sac artisanal",
    "prix": 12000,
    "stock": 3,
    "photo": "/media/produits/sac.jpg",
    "actif": true
  }
]
```

- **Erreurs** : aucune erreur métier prévue.

### `GET /api/produits/{id}/`

- **Rôle** : public; un produit inactif n'est visible que par son vendeur ou
  `ADMIN`.
- **Données** : aucune.
- **Réponse `200`** : un objet Produit comme dans la liste.
- **Erreurs** : `404` produit absent ou non visible.

### `GET /api/vendeurs/produits/`

- **Rôle** : `VENDEUR`; retourne uniquement ses produits.
- **Données** : aucune.
- **Réponse `200`** : liste d'objets Produit.
- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `POST /api/vendeurs/produits/`

- **Rôle** : `VENDEUR` dont le ProfilVendeur est `VALIDE`.
- **Données** : `categorie_id`, `nom`, `description`, `prix`, `stock`, `photo`
  (fichier facultatif) et `actif` (facultatif).
- **Réponse `201`** : un objet Produit, avec `vendeur_id` issu de la session.
- **Erreurs** : `400` données invalides ou catégorie absente, `401` session
  absente, `403` rôle non autorisé ou profil non validé.

### `PATCH /api/vendeurs/produits/{id}/`

- **Rôle** : `VENDEUR` propriétaire du produit et dont le ProfilVendeur est
  `VALIDE`.
- **Données** : un ou plusieurs champs parmi `categorie_id`, `nom`,
  `description`, `prix`, `stock`, `photo`, `actif`.
- **Réponse `200`** : objet Produit mis à jour.
- **Erreurs** : `400` données invalides, `401` session absente, `403` rôle non
  autorisé ou profil non validé, `404` produit absent ou appartenant à un autre
  vendeur.

### `DELETE /api/vendeurs/produits/{id}/`

- **Rôle** : `VENDEUR` propriétaire du produit et dont le ProfilVendeur est
  `VALIDE`.
- **Données** : aucune.
- **Réponse `204`** : aucun corps.
- **Erreurs** : `401` session absente, `403` rôle non autorisé ou profil non
  validé, `404` produit absent ou appartenant à un autre vendeur.
- **Conflit** : `409` si le produit est déjà référencé par une commande et ne
  peut donc pas être supprimé.

### `PATCH /api/admin/produits/{id}/`

- **Rôle** : `ADMIN`.
- **Données** : `{"actif": false}`.
- **Réponse `200`** : objet Produit mis à jour.
- **Erreurs** : `400` données invalides, `401` session absente, `403` rôle non
  autorisé, `404` produit absent.

## 5. Commandes

### `POST /api/commandes/`

- **Rôle** : `CLIENT`.
- **Données** : `mode`, `adresse_livraison`, `lignes`; pour `MOMO` ou `OM`,
  fournir aussi `paiement.operateur` et `paiement.numero`.

```json
{
  "mode": "MOMO",
  "adresse_livraison": "Douala, Bonapriso",
  "lignes": [{"produit_id": 31, "quantite": 2}],
  "paiement": {"operateur": "MTN_MOMO", "numero": "237600000000"}
}
```

- **Réponse `201`** : liste des commandes créées (une par vendeur); les
  `prix_unitaire`, `total`, `statut`, date et échéance sont calculés par le
  serveur.

```json
[
  {
    "id": 81,
    "client_id": 12,
    "vendeur_id": 9,
    "mode": "MOMO",
    "statut": "EN_ATTENTE",
    "total": 24000,
    "adresse_livraison": "Douala, Bonapriso",
    "date_creation": "2026-12-04T10:00:00Z",
    "lignes": [
      {"produit_id": 31, "quantite": 2, "prix_unitaire": 12000}
    ]
  }
]
```

- **Erreurs** : `400` mode ou données invalides, quantité supérieure au stock,
  produit inactif/indisponible, paiement incomplet; `401` session absente,
  `403` rôle non autorisé, `404` produit ou catégorie absente.

Le stock et les prix du panier sont revérifiés côté serveur à la création.
Comme le frontend garde une commande en attente jusqu'à la décision du vendeur,
le stock n'est diminué atomiquement qu'à son acceptation. Si plusieurs demandes
concurrentes dépassent le stock disponible, seule(s) celle(s) que le stock
permet est/sont acceptée(s); les suivantes reçoivent une erreur `400`. Si un
paiement mobile expire après acceptation, le stock est restitué.

### `GET /api/commandes/`

- **Rôle** : `CLIENT`, `VENDEUR` ou `ADMIN`; `CLIENT` voit ses commandes,
  `VENDEUR` celles de sa boutique, `ADMIN` toutes les commandes.
- **Données** : aucune.
- **Réponse `200`** : liste d'objets Commande avec leurs `lignes`.
- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `GET /api/commandes/{id}/`

- **Rôle** : `CLIENT` propriétaire, `VENDEUR` associé ou `ADMIN`.
- **Données** : aucune.
- **Réponse `200`** : un objet Commande avec ses `lignes`; le
  `code_confirmation` de paiement n'est inclus que pour le vendeur associé et
  `ADMIN`.
- **Erreurs** : `401` session absente, `403` rôle non autorisé, `404` commande
  absente ou appartenant à un autre utilisateur.

### `PATCH /api/commandes/{id}/statut/`

- **Rôle** : `VENDEUR` associé à la commande.
- **Données** : `{"statut": "ACCEPTEE"}`, `{"statut": "REFUSEE"}` ou
  `{"statut": "EN_LIVRAISON"}` selon la transition autorisée.
- **Réponse `200`** : objet Commande mis à jour.
- **Erreurs** : `400` transition interdite, `401` session absente, `403` rôle
  non autorisé, `404` commande absente ou appartenant à un autre vendeur.

### `POST /api/commandes/{id}/confirmer-reception/`

- **Rôle** : `CLIENT` propriétaire; commande `WHATSAPP` en statut
  `EN_LIVRAISON`.
- **Données** : aucune.
- **Réponse `200`** : commande avec `statut: "LIVREE"`.
- **Erreurs** : `400` mode ou statut incompatible, `401` session absente,
  `403` rôle non autorisé, `404` commande absente ou appartenant à un autre
  client.

### `POST /api/commandes/{id}/confirmer-code/`

- **Rôle** : `CLIENT` propriétaire; commande `MOMO` ou `OM` en statut
  `EN_LIVRAISON`.
- **Données** : `{"code_confirmation": "123456"}`.
- **Réponse `200`** : commande `LIVREE` et paiement `LIBERE`.
- **Erreurs** : `400` code invalide (message « Code incorrect »; aucun état ne
  change), code mal formé, échéance dépassée ou statut incompatible; `401`
  session absente, `403` rôle non autorisé, `404` commande absente ou
  appartenant à un autre client.

## 6. Paiements et lien WhatsApp

### `GET /api/paiements/`

- **Rôle** : `VENDEUR` (paiements de ses commandes) ou `ADMIN` (tous).
- **Données** : aucune.
- **Réponse `200`** :

```json
[
  {
    "id": 15,
    "commande_id": 81,
    "operateur": "MTN_MOMO",
    "numero": "237600000000",
    "montant": 24000,
    "statut": "BLOQUE",
    "code_confirmation": "123456",
    "echeance": "2026-12-04T10:15:00Z"
  }
]
```

- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `GET /api/commandes/{id}/paiement/`

- **Rôle** : `CLIENT` propriétaire, `VENDEUR` associé ou `ADMIN`. Le code est
  retourné uniquement au vendeur de la commande et à `ADMIN`.
- **Données** : aucune.
- **Réponse `200`** : objet Paiement; `code_confirmation` est omis pour le client.
- **Erreurs** : `401` session absente, `403` rôle non autorisé, `404` commande
  ou paiement absent/inaccessible.

### `GET /api/commandes/{id}/lien-whatsapp/`

- **Rôle** : `CLIENT` propriétaire; commande de mode `WHATSAPP`.
- **Données** : aucune.
- **Réponse `200`** :

```json
{"url": "https://wa.me/237600000000?text=<message-encode>"}
```

- **Erreurs** : `400` commande d'un autre mode ou numéro WhatsApp indisponible,
  `401` session absente, `403` rôle non autorisé, `404` commande absente ou
  appartenant à un autre client.

Les paiements `MOMO` et `OM` sont simulés : aucune transaction opérateur n'est
effectuée. À la création, le paiement est `BLOQUE`, le code contient six
chiffres et `echeance` correspond à l'heure courante plus
`DELAI_CONFIRMATION_MINUTES`. Un refus vendeur ou une échéance dépassée donne
lieu à `REMBOURSE` et, pour l'échéance, à la commande `REMBOURSEE`.

## 7. Administration

### `GET /api/admin/utilisateurs/`

- **Rôle** : `ADMIN`.
- **Données** : aucune.
- **Réponse `200`** :

```json
[
  {
    "id": 12,
    "nom": "Amina",
    "email": "amina@example.com",
    "telephone": "237600000000",
    "adresse": "Douala",
    "role": "CLIENT",
    "actif": true
  }
]
```

- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `PATCH /api/admin/utilisateurs/{id}/`

- **Rôle** : `ADMIN`.
- **Données** : `{"actif": false}` pour suspendre ou `{"actif": true}` pour
  réactiver le compte.
- **Réponse `200`** : objet Utilisateur mis à jour.
- **Erreurs** : `400` données invalides, `401` session absente, `403` rôle non
  autorisé, `404` utilisateur absent.

### `GET /api/admin/moderateurs/`

- **Rôle** : `ADMIN`.
- **Données** : aucune.
- **Réponse `200`** : liste d'objets Utilisateur dont `role` vaut `MODERATEUR`.
- **Erreurs** : `401` session absente, `403` rôle non autorisé.

### `POST /api/admin/moderateurs/`

- **Rôle** : `ADMIN`.
- **Données** : `nom`, `email`, `telephone`, `password`.
- **Réponse `201`** : objet Utilisateur créé avec `role: "MODERATEUR"` et sans
  champ `password`.
- **Erreurs** : `400` données invalides ou email déjà utilisé, `401` session
  absente, `403` rôle non autorisé.

### `PATCH /api/admin/moderateurs/{id}/`

- **Rôle** : `ADMIN`.
- **Données** : `{"actif": false}` ou `{"actif": true}`.
- **Réponse `200`** : objet Utilisateur modérateur mis à jour.
- **Erreurs** : `400` données invalides, `401` session absente, `403` rôle non
  autorisé, `404` modérateur absent.

### `GET /api/admin/statistiques/`

- **Rôle** : `ADMIN`.
- **Données** : aucune.
- **Réponse `200` proposée** :

```json
{"utilisateurs": 0, "produits": 0, "commandes": 0}
```

- **Erreurs** : `401` session absente, `403` rôle non autorisé.
- **À valider** : le schéma ne définit ni indicateurs ni période statistique;
  cet exemple ne propose que des décomptes de tables.

## 8. Règles d'implémentation et limites

Les tris et filtres de présentation des listes (catalogue, commandes et vues
d'administration) sont calculés dans le frontend à partir des réponses actuelles.
Ils n'ajoutent ni paramètre de requête ni nouvelle route à ce contrat.

1. L'API accepte et renvoie les opérateurs `MTN_MOMO` et `ORANGE_MONEY` attendus
   par le frontend et le DBML. Le backend les convertit aux valeurs historiques
   `MOMO` et `OM` du modèle Django; aucun changement de modèle ni migration n'est
   requis.
2. Le schéma ne précise pas les métriques/périodes de l'écran statistiques;
   l'API ne fournit que des décomptes de tables.
3. Le rôle devient `VENDEUR` à la validation par un modérateur; les fonctions
   vendeur exigent un profil `VALIDE`.
4. Les photos sont stockées dans Cloudflare R2 en production. Il faut
   configurer les variables R2 et le domaine public documentés dans le guide de
   déploiement de la plateforme choisie.
5. Aucune migration n'est créée ou exécutée par le déploiement. La base Neon
   doit déjà avoir le schéma correspondant aux migrations versionnées; toute
   opération sur la base partagée nécessite l'accord des responsables.

## 9. Écarts observés dans les maquettes

Ces éléments doivent être confirmés avec Rayan avant d'étendre le contrat ou les
modèles. Ils ne sont pas ajoutés aux requêtes de cette première version.

1. L'écran de connexion indique « Adresse e-mail ou Téléphone », tandis que
   `/api/auth/connexion/` attend `email`. Cette version frontend conserve
   l'e-mail seul, conformément au contrat.
2. L'inscription client affiche un OTP/SMS et l'acceptation des conditions; le
   contrat ne définit ni validation de téléphone/OTP, ni champs d'acceptation.
3. Le formulaire vendeur de la maquette complète ajoute nom du responsable,
   identité légale et acceptation des conditions. Le contrat ProfilVendeur ne
   définit que `nom_boutique`, `numero_whatsapp`, `description`, `statut` et
   `motif_refus`; les champs supplémentaires ne sont pas envoyés.
4. Le profil et la livraison affichent ville, quartier/zone, repères locaux et
   préférences de notification WhatsApp. Le schéma ne fournit qu'un champ
   `Utilisateur.adresse` et `telephone`.
5. Les maquettes de catégories affichent slug, description, commission et
   nombre de produits; `Categorie` ne contient que `nom` (le nombre pourrait
   être calculé, mais sa présentation n'est pas définie par l'API).
6. La liste de modération affiche responsable et date de demande; la table
   ProfilVendeur ne contient ni nom du responsable distinct ni date de dépôt.
7. Les statistiques graphiques et indicateurs de qualité, les filtres détaillés
   et les exports CSV affichés dans plusieurs espaces ne sont pas décrits par
   les routes proposées. Les indicateurs et formats restent à décider.
8. Les écrans présentent parfois un numéro de commande ou une référence produit
   formatés; le schéma fournit des identifiants entiers `id`, sans règle de
   formatage métier.
9. L'écran de commande décrit des prompts USSD et un débit instantané; les
   paiements MoMo/OM doivent rester simulés, sans transaction ni appel aux
   opérateurs. Le texte de la maquette doit être adapté à cette règle.
