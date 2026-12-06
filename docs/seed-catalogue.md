# Données de démonstration du catalogue

La commande Django `seed_catalogue` ajoute un catalogue cohérent de
démonstration :

- 4 vendeurs fictifs avec des profils validés et des numéros réservés à la
  démonstration (`237000000001` à `237000000004`);
- 4 catégories;
- 12 produits avec descriptions, prix en FCFA, stocks et photos Unsplash
  sélectionnées pour leur produit.

Les comptes vendeurs utilisent des adresses réservées au domaine `.test`. Pour
se connecter à l'un de ces comptes :

- E-mail : `atelier.mboa@example.test` (ou l'un des autres comptes listés dans
  `VENDORS` dans la commande);
- Mot de passe initial : `CamShopDemo2026!`;
- Rôle : vendeur validé.

Le seed donne ce mot de passe uniquement aux comptes de démonstration qui n'en
ont pas encore d'utilisable; il ne réinitialise pas le mot de passe si celui-ci
a déjà été changé. Il synchronise aussi les numéros de téléphone/WhatsApp
fictifs sur les profils de démonstration déjà créés. Ne réutilise pas ce mot de
passe partagé sur un compte réel.

## Exécuter la commande

Depuis `backend`, sur l'environnement Python du projet :

```powershell
python manage.py seed_catalogue
```

La commande télécharge les photos depuis Unsplash, puis les enregistre via le
stockage média Django. Elle requiert donc une connexion Internet vers
`images.unsplash.com`. En local, les images vont dans
`backend/media/produits/`. Pour les envoyer dans Cloudflare R2, configure
`MEDIA_STORAGE=r2` et les variables R2 dans l'environnement d'exécution avant
de lancer la commande.

Chaque photo est retentée jusqu'à trois fois. Une photo de remplacement est
configurée pour le panier tressé si sa source principale reste inaccessible.
Le seed conserve ses progrès : si une photo échoue, les produits déjà traités
restent enregistrés et les produits incomplets restent inactifs. Après
correction de la connexion ou des permissions R2, relance simplement la même
commande; elle reprend aux photos manquantes.

Les photos sont utilisables gratuitement, y compris à des fins commerciales,
selon la [licence Unsplash](https://unsplash.com/license). Les noms de fichiers
source sont ceux des produits (par exemple `seed-sac-cabas-en-toile.jpg`).

Avant une exécution visant Neon, vérifie explicitement la base et sa chaîne de
connexion. La commande n'est pas lancée automatiquement au déploiement.

La commande est réexécutable : elle ne duplique pas les catégories, vendeurs ou
produits de démonstration. Elle remplace les anciennes images générées par le
seed par les photos Unsplash, mais conserve les photos personnalisées des
produits. Elle ne supprime aucune donnée existante. Si l'une des adresses de
démonstration appartient déjà à un compte qui n'est pas un vendeur, la commande
s'arrête sans le modifier.

Avec R2, les images de seed utilisent des noms déterministes et le mode
d'écrasement est activé uniquement pour cette commande. Cela évite la requête
`HeadObject` de vérification d'existence. Le jeton R2 doit néanmoins disposer
de la permission d'écriture (`PutObject`) sur le bucket. Le stockage normal des
images du catalogue conserve sa configuration habituelle.
