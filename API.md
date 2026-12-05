Contrat d'API — Plateforme e-commerce multi-vendeurs
Document de référence entre le backend (Django REST) et le frontend (React). Version 1.0 — J1.

Sommaire :

Catalogue
Commandes (création, suivi, code, WhatsApp)
Comptes
Vendeurs
Modération
Paiements du vendeur
Administration
Les adresses sont des propositions validées en réunion de cohérence du J1 (voir docs/conception/decisions.md).

Conventions
Format : JSON, sauf l'envoi de photo (multipart/form-data).
Connexion : en-tête Authorization: Bearer <jeton>.
Prix et totaux : entiers, en FCFA.
Erreurs : 400 données invalides, 401 non connecté ou session expirée, 403 mauvais rôle, 404 introuvable.
Format d'une erreur : { "detail": "message" } ou { "champ": ["message"] } pour une erreur de formulaire.
Espace vendeur : toutes les routes commencent par /api/vendeur/.
Statuts de commande : EN_ATTENTE → ACCEPTEE ou REFUSEE → EN_LIVRAISON → LIVREE, ou REMBOURSEE.
1. Catalogue
1.1 Liste des catégories
Méthode : GET
Adresse : /api/categories/
Rôle autorisé : public
Envoyé : rien
Réponse 200 :
[
  { "id": 1, "nom": "Vêtements" },
  { "id": 2, "nom": "Électronique" }
]
Erreurs : aucune
1.2 Liste des produits (publique)
Méthode : GET
Adresse : /api/produits/
Rôle autorisé : public
Paramètres (tous facultatifs, combinables) :
Paramètre	Rôle
q	mot-clé dans le nom ou la description
categorie	id de la catégorie
prix_min / prix_max	bornes de prix en FCFA
vendeur	id du profil vendeur
page	numéro de page (12 produits par page, défaut 1)
Règle : seuls les produits actif = true de vendeurs VALIDE sont renvoyés.
Réponse 200 :
{
  "count": 34,
  "next": "/api/produits/?page=2",
  "previous": null,
  "results": [
    {
      "id": 3,
      "nom": "Robe wax",
      "prix": 15000,
      "stock": 8,
      "photo": "https://.../media/produits/robe.jpg",
      "categorie": { "id": 1, "nom": "Vêtements" },
      "vendeur": { "id": 2, "nom_boutique": "Chez Awa" }
    }
  ]
}
Erreurs : 400 (prix_min non numérique), 404 (page inexistante)
1.3 Détail d'un produit
Méthode : GET
Adresse : /api/produits/<id>/
Rôle autorisé : public
Réponse 200 : mêmes champs que la liste, plus description.
{
  "id": 3,
  "nom": "Robe wax",
  "description": "Robe en tissu wax, taille M.",
  "prix": 15000,
  "stock": 8,
  "photo": "https://.../media/produits/robe.jpg",
  "categorie": { "id": 1, "nom": "Vêtements" },
  "vendeur": { "id": 2, "nom_boutique": "Chez Awa" }
}
Erreurs : 404 (produit inactif, vendeur non validé ou id inconnu)
1.4 Mes produits (vendeur) — liste
Méthode : GET
Adresse : /api/vendeur/produits/
Rôle autorisé : VENDEUR validé (statut VALIDE)
Réponse 200 : même pagination que 1.2, mais seulement les produits du vendeur connecté, actifs ou non, avec le champ actif en plus.
Erreurs : 401, 403 (client, modérateur, admin ou vendeur non validé)
1.5 Mes produits — ajout
Méthode : POST (multipart/form-data)
Adresse : /api/vendeur/produits/
Rôle autorisé : VENDEUR validé
Envoyé : nom, description, prix, stock, categorie (id), photo (fichier), actif (facultatif, true par défaut)
Réponse 201 : le produit créé (mêmes champs que 1.3, plus actif). Le vendeur est celui du jeton, il n'est jamais envoyé.
Erreurs : 400 (prix ≤ 0, stock < 0, catégorie inconnue, photo absente ou format invalide), 401, 403
1.6 Mes produits — modification
Méthode : PATCH (multipart/form-data si la photo change)
Adresse : /api/vendeur/produits/<id>/
Rôle autorisé : VENDEUR validé, propriétaire du produit
Envoyé : un ou plusieurs champs de 1.5
Réponse 200 : le produit modifié
Erreurs : 400, 401, 403, 404 (produit inconnu ou appartenant à un autre vendeur)
1.7 Mes produits — suppression
Méthode : DELETE
Adresse : /api/vendeur/produits/<id>/
Rôle autorisé : VENDEUR validé, propriétaire du produit
Réponse 204 : vide
Erreurs : 401, 403, 404
À trancher avec Dumes : un produit déjà présent dans une commande ne peut pas être supprimé. Proposition : le passer à actif = false à la place.
2. Commandes
2.1 Création de commande (depuis le panier)
Méthode : POST
Adresse : /api/commandes/
Rôle autorisé : CLIENT
Envoyé :
{
  "lignes": [
    { "produit_id": 3, "quantite": 2 },
    { "produit_id": 8, "quantite": 1 }
  ],
  "mode": "MOMO",
  "adresse_livraison": "Akwa, Douala",
  "numero_paiement": "6XXXXXXXX"
}
mode : WHATSAPP, MOMO ou OM
numero_paiement : obligatoire seulement si MOMO ou OM
Règles : une commande par vendeur ; le stock est vérifié puis déduit ; tout ou rien (si une ligne échoue, rien n'est créé). Pour MOMO et OM, un paiement BLOQUE avec code et échéance est créé.
Réponse 201 : liste des commandes créées (une par vendeur)
[
  {
    "id": 21,
    "vendeur": { "id": 2, "nom_boutique": "Chez Awa" },
    "mode": "MOMO",
    "statut": "EN_ATTENTE",
    "total": 30000,
    "adresse_livraison": "Akwa, Douala",
    "echeance_confirmation": "2026-12-12T10:00:00Z"
  }
]
echeance_confirmation vaut null pour WHATSAPP.
Le code à 6 chiffres n'est jamais renvoyé ici.
Erreurs : 400 (liste vide, quantité ≤ 0, stock insuffisant, mode inconnu, numéro manquant en MOMO/OM), 401, 403, 404 (produit introuvable ou inactif)
Exemple d'erreur de stock : { "detail": "Stock insuffisant pour Robe wax (reste 1)." }
2.2 Mes commandes (client) — liste
Méthode : GET
Adresse : /api/commandes/
Rôle autorisé : CLIENT
Réponse 200 : liste paginée des commandes du client, plus récentes d'abord. Chaque élément contient id, vendeur, mode, statut, total, date, echeance_confirmation.
Note : avant de répondre, le serveur lance verifier_echeances() (remboursement automatique des paiements dépassés).
Erreurs : 401, 403
2.3 Mes commandes (client) — détail
Méthode : GET
Adresse : /api/commandes/<id>/
Rôle autorisé : CLIENT, propriétaire de la commande
Réponse 200 :
{
  "id": 21,
  "vendeur": { "id": 2, "nom_boutique": "Chez Awa", "numero_whatsapp": "237699000000" },
  "mode": "MOMO",
  "statut": "EN_ATTENTE",
  "total": 30000,
  "adresse_livraison": "Akwa, Douala",
  "date": "2026-12-05T09:00:00Z",
  "echeance_confirmation": "2026-12-12T10:00:00Z",
  "lignes": [
    { "produit_id": 3, "nom": "Robe wax", "quantite": 2, "prix_unitaire": 15000 }
  ],
  "paiement": { "operateur": "MOMO", "statut": "BLOQUE", "montant": 30000 }
}
paiement vaut null pour WHATSAPP. Pas de code_confirmation ici.
Erreurs : 401, 403, 404 (inconnue ou à un autre client)
2.4 Commandes reçues (vendeur) — liste
Méthode : GET
Adresse : /api/vendeur/commandes/
Rôle autorisé : VENDEUR validé
Paramètre : statut (facultatif)
Réponse 200 : liste paginée des commandes adressées à ce vendeur (id, client avec nom, mode, statut, total, date).
Erreurs : 401, 403
2.5 Commande reçue (vendeur) — détail
Méthode : GET
Adresse : /api/vendeur/commandes/<id>/
Rôle autorisé : VENDEUR validé, destinataire de la commande
Réponse 200 : comme 2.3, avec en plus client (nom, téléphone) et, pour MOMO/OM, paiement.code_confirmation (6 chiffres).
Erreurs : 401, 403, 404
2.6 Accepter, refuser, passer en livraison (vendeur)
Méthode : POST
Adresses :
/api/vendeur/commandes/<id>/accepter/
/api/vendeur/commandes/<id>/refuser/
/api/vendeur/commandes/<id>/en-livraison/
Rôle autorisé : VENDEUR validé, destinataire de la commande
Envoyé : rien
Transitions autorisées : EN_ATTENTE → ACCEPTEE ou REFUSEE ; ACCEPTEE → EN_LIVRAISON.
Effet du refus : stock rétabli, et paiement passé à REMBOURSE s'il existe.
Réponse 200 : la commande avec son nouveau statut
Erreurs : 400 (transition interdite, ex. { "detail": "Passage de EN_ATTENTE à EN_LIVRAISON interdit." }), 401, 403, 404
2.7 Confirmer par code (client, MoMo/OM)
Méthode : POST
Adresse : /api/commandes/<id>/confirmer-code/
Rôle autorisé : CLIENT, propriétaire
Envoyé : { "code": "123456" }
Réponse 200 : la commande avec statut = LIVREE et paiement.statut = LIBERE
Erreurs : 400 ({ "detail": "Code incorrect" }, rien ne change ; commande non éligible ; mode WHATSAPP), 401, 403, 404
2.8 Confirmer la réception (client, WhatsApp)
Méthode : POST
Adresse : /api/commandes/<id>/confirmer-reception/
Rôle autorisé : CLIENT, propriétaire
Envoyé : rien
Réponse 200 : la commande avec statut = LIVREE
Erreurs : 400 (mode MOMO/OM ou commande pas encore en livraison), 401, 403, 404
2.9 Lien WhatsApp d'une commande
Méthode : GET
Adresse : /api/commandes/<id>/lien-whatsapp/
Rôle autorisé : CLIENT, propriétaire
Réponse 200 : { "url": "https://wa.me/237699000000?text=Bonjour%2C%20..." }
Message prérempli : nom du client, numéro de commande, produits et quantités, total en FCFA, adresse.
Erreurs : 401, 403, 404
3. Comptes
3.1 Inscription client
Méthode : POST
Adresse : /api/auth/inscription/
Rôle autorisé : public
Envoyé :
{
  "nom": "Rayane T.",
  "email": "rayane@mail.com",
  "telephone": "699000000",
  "mot_de_passe": "motdepasse8",
  "adresse": "Akwa, Douala"
}
adresse est facultative. Le rôle est toujours CLIENT : il n'est jamais envoyé par le frontend.
Réponse 201 :
{ "id": 7, "nom": "Rayane T.", "email": "rayane@mail.com", "role": "CLIENT" }
Erreurs : 400 (e-mail invalide ou déjà utilisé, mot de passe de moins de 8 caractères, champ obligatoire manquant)
3.2 Connexion
Méthode : POST
Adresse : /api/auth/connexion/
Rôle autorisé : public
Envoyé : { "email": "...", "mot_de_passe": "..." }
Réponse 200 :
{
  "access": "<jeton JWT>",
  "role": "CLIENT",
  "utilisateur": { "id": 7, "nom": "Rayane T.", "email": "rayane@mail.com" }
}
Pour un vendeur, la réponse contient aussi "statut_vendeur": "EN_ATTENTE", "VALIDE" ou "REFUSE", pour que le frontend l'oriente vers « Ma demande » ou vers le tableau de bord.
Erreurs : 400 (champ manquant), 401 (identifiants incorrects), 403 (compte suspendu : { "detail": "Compte suspendu." })
3.3 Mon compte — lecture
Méthode : GET
Adresse : /api/auth/moi/
Rôle autorisé : tout utilisateur connecté
Réponse 200 :
{
  "id": 7,
  "nom": "Rayane T.",
  "email": "rayane@mail.com",
  "telephone": "699000000",
  "adresse": "Akwa, Douala",
  "role": "CLIENT"
}
Erreurs : 401
3.4 Mon compte — modification du profil
Méthode : PATCH
Adresse : /api/auth/moi/
Rôle autorisé : tout utilisateur connecté
Envoyé : un ou plusieurs champs parmi nom, telephone, adresse. L'e-mail et le rôle ne sont pas modifiables.
Réponse 200 : le compte modifié (mêmes champs que 3.3)
Erreurs : 400, 401
4. Vendeurs
4.1 Demande vendeur (inscription)
Méthode : POST
Adresse : /api/vendeur/demande/
Rôle autorisé : public (nouveau vendeur)
Envoyé :
{
  "nom": "Awa Kamga",
  "email": "awa@mail.com",
  "telephone": "699111111",
  "mot_de_passe": "motdepasse8",
  "nom_boutique": "Chez Awa",
  "numero_whatsapp": "237699111111",
  "description": "Vêtements en wax."
}
numero_whatsapp : exactement 12 chiffres, commençant par 237.
Effet : crée un compte VENDEUR et un profil vendeur au statut EN_ATTENTE.
Réponse 201 :
{ "id": 9, "role": "VENDEUR", "statut": "EN_ATTENTE", "nom_boutique": "Chez Awa" }
Erreurs : 400 (e-mail déjà utilisé, numéro WhatsApp invalide, mot de passe trop court, champ manquant)
4.2 Nouvelle demande après un refus
Méthode : POST
Adresse : /api/vendeur/demande/
Rôle autorisé : VENDEUR connecté dont le statut est REFUSE
Envoyé : seulement nom_boutique, numero_whatsapp, description (le compte existe déjà)
Effet : le statut repasse à EN_ATTENTE et le motif de refus est effacé.
Réponse 200 : même format que 4.3
Erreurs : 400 (données invalides, ou statut EN_ATTENTE / VALIDE : { "detail": "Une demande est déjà en cours ou validée." }), 401, 403
4.3 Ma demande (suivi)
Méthode : GET
Adresse : /api/vendeur/ma-demande/
Rôle autorisé : VENDEUR connecté, quel que soit son statut
Réponse 200 :
{
  "nom_boutique": "Chez Awa",
  "numero_whatsapp": "237699111111",
  "description": "Vêtements en wax.",
  "statut": "REFUSE",
  "motif_refus": "Photo de la boutique illisible."
}
motif_refus vaut null sauf si le statut est REFUSE.
Erreurs : 401, 403 (pas un vendeur)
4.4 Règle d'accès à l'espace vendeur
Toutes les routes /api/vendeur/produits/…, /api/vendeur/commandes/… et /api/vendeur/paiements/ exigent un statut VALIDE. Un vendeur EN_ATTENTE ou REFUSE reçoit 403 avec { "detail": "Votre demande n'est pas validée." }. Seules /api/vendeur/ma-demande/ et /api/vendeur/demande/ lui restent ouvertes.

5. Modération
Rôle autorisé pour toutes les routes de cette partie : MODERATEUR. Un client, un vendeur reçoit 403.

5.1 Liste des demandes
Méthode : GET
Adresse : /api/moderation/demandes/
Paramètres : statut (EN_ATTENTE, VALIDE, REFUSE, facultatif), page
Réponse 200 :
{
  "count": 4,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 2,
      "nom_boutique": "Chez Awa",
      "vendeur": { "nom": "Awa Kamga", "email": "awa@mail.com" },
      "statut": "EN_ATTENTE",
      "date": "2026-12-05T09:00:00Z"
    }
  ]
}
Erreurs : 400 (statut inconnu), 401, 403
5.2 Détail d'une demande
Méthode : GET
Adresse : /api/moderation/demandes/<id>/
Réponse 200 : comme un élément de 5.1, plus telephone, numero_whatsapp, description, motif_refus
Erreurs : 401, 403, 404
5.3 Valider une demande
Méthode : POST
Adresse : /api/moderation/demandes/<id>/valider/
Envoyé : rien
Effet : statut EN_ATTENTE → VALIDE. Le vendeur accède alors à son espace.
Réponse 200 : la demande avec statut = VALIDE
Erreurs : 400 (la demande n'est pas EN_ATTENTE), 401, 403, 404
5.4 Refuser une demande
Méthode : POST
Adresse : /api/moderation/demandes/<id>/refuser/
Envoyé : { "motif": "Photo de la boutique illisible." } — obligatoire
Effet : statut EN_ATTENTE → REFUSE, motif enregistré.
Réponse 200 : la demande avec statut = REFUSE et motif_refus
Erreurs : 400 (motif vide ou absent, demande non EN_ATTENTE), 401, 403, 404
6. Paiements du vendeur
6.1 Mes paiements
Méthode : GET
Adresse : /api/vendeur/paiements/
Rôle autorisé : VENDEUR validé
Réponse 200 :
{
  "totaux": { "bloque": 45000, "libere": 120000, "rembourse": 15000 },
  "results": [
    {
      "commande_id": 21,
      "operateur": "MOMO",
      "montant": 30000,
      "statut": "BLOQUE",
      "echeance": "2026-12-12T10:00:00Z"
    }
  ]
}
Seules les commandes MOMO et OM ont un paiement. Le code de confirmation n'est pas dans cette liste (il se trouve au détail d'une commande reçue, 2.5).
Erreurs : 401, 403
7. Administration
Rôle autorisé pour toutes les routes de cette partie : ADMIN. Les autres rôles reçoivent 403.

7.1 Statistiques
Méthode : GET
Adresse : /api/admin/statistiques/
Réponse 200 :
{
  "utilisateurs": { "total": 52, "clients": 40, "vendeurs": 9, "moderateurs": 2, "admins": 1 },
  "vendeurs": { "en_attente": 2, "valides": 6, "refuses": 1 },
  "commandes": {
    "total": 80, "en_attente": 10, "acceptees": 8, "en_livraison": 5,
    "livrees": 50, "refusees": 3, "remboursees": 4
  },
  "ventes_simulees": 1250000
}
ventes_simulees : somme des totaux des commandes LIVREE, en FCFA.
7.2 Utilisateurs
Liste : GET /api/admin/utilisateurs/ — paramètres role, q (nom ou e-mail), page. Réponse paginée : id, nom, email, role, actif.
Suspendre : POST /api/admin/utilisateurs/<id>/suspendre/ → actif = false
Réactiver : POST /api/admin/utilisateurs/<id>/reactiver/ → actif = true
Réponse 200 (suspendre / réactiver) : l'utilisateur modifié
Effet : un compte suspendu ne peut plus se connecter (voir 3.2, erreur 403).
Erreurs : 400 (un administrateur ne peut pas se suspendre lui-même), 401, 403, 404
7.3 Modérateurs
Créer : POST /api/admin/moderateurs/
Envoyé : { "nom", "email", "telephone", "mot_de_passe" }
Réponse 201 : { "id": 12, "nom": "...", "email": "...", "role": "MODERATEUR", "actif": true }
Erreurs : 400 (e-mail déjà utilisé, mot de passe < 8 caractères)
Désactiver : POST /api/admin/moderateurs/<id>/desactiver/
Réponse 200 : le modérateur avec actif = false
Erreurs : 400 (l'utilisateur n'est pas un modérateur), 404
Liste : GET /api/admin/utilisateurs/?role=MODERATEUR
7.4 Catégories
Ajouter : POST /api/admin/categories/ — { "nom": "Maison" } → 201 { "id": 6, "nom": "Maison" }
Modifier : PATCH /api/admin/categories/<id>/ — { "nom": "Maison et jardin" } → 200
Supprimer : DELETE /api/admin/categories/<id>/ → 204
Lecture : la liste publique /api/categories/ (1.1) est réutilisée.
Erreurs : 400 (nom vide ou déjà existant ; suppression d'une catégorie qui contient encore des produits), 401, 403, 404
À trancher : refuser la suppression d'une catégorie non vide (proposition) ou autoriser et laisser les produits sans catégorie.
7.5 Produits (retirer)
Liste : GET /api/admin/produits/ — paramètres q, vendeur, actif, page. Comme 1.2 mais avec les produits inactifs et le champ actif.
Retirer : POST /api/admin/produits/<id>/retirer/ → actif = false, le produit disparaît du catalogue public.
Réponse 200 : le produit modifié
Erreurs : 401, 403, 404
7.6 Commandes et paiements (consultation)
Commandes : GET /api/admin/commandes/ (paramètres statut, page) et GET /api/admin/commandes/<id>/ (détail comme 2.3, avec client et vendeur).
Paiements : GET /api/admin/paiements/ (paramètres statut, page) : commande_id, operateur, montant, statut, echeance.
Le code de confirmation n'apparaît pas, même pour l'administrateur (à confirmer avec Herman).
Erreurs : 401, 403, 404
7.7 Lancer la vérification des délais (démonstration)
Méthode : POST
Adresse : /api/admin/verifier-delais/
Envoyé : rien
Effet : exécute verifier_echeances() : les paiements BLOQUE dont l'échéance est dépassée passent à REMBOURSE, les commandes à REMBOURSEE, et le stock est rétabli.
Réponse 200 : { "commandes_remboursees": 2 }
Erreurs : 401, 403
Points à noter dans docs/conception/decisions.md
La création de commande renvoie une liste de commandes (une par vendeur).
Le code à 6 chiffres n'est visible que du vendeur concerné (pas du client, pas de l'administrateur).
Conventions d'adresses : /api/vendeur/…, /api/moderation/…, /api/admin/….
Suppression d'un produit déjà commandé : désactivation à la place.
Jeton unique access : pas de rafraîchissement, une session expirée renvoie à la connexion.
POST /api/vendeur/demande/ sert à la première demande et à la nouvelle demande après un refus.
Suppression d'une catégorie non vide : refusée (à confirmer).
verifier_echeances() est appelée à chaque affichage de commandes.
