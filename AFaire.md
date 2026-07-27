# À faire — vers une architecture bancaire plus complète

5 microservices (auth, comptes, virements, cartes, prêts) couvrent le strict minimum pour démontrer une architecture microservices, mais une vraie banque expose beaucoup plus de domaines métier et de rôles. Ce document liste ce qui manque, à titre de roadmap — rien ici n'est implémenté.

## 1. Microservices manquants

### Conformité & sécurité (les plus critiques pour une banque réelle)

| Service proposé | Rôle |
|---|---|
| **kyc-service** | Vérification d'identité à l'ouverture de compte (pièce d'identité, justificatif de domicile, selfie) avant qu'un conseiller puisse approuver une demande de compte. Aujourd'hui l'admin approuve « à l'aveugle », sans aucune preuve d'identité. |
| **compliance-service (AML)** | Détection des opérations suspectes (montants inhabituels, vélocité de virements, listes de sanctions/PEP), déclaration d'opérations suspectes, gel de compte. |
| **fraud-detection-service** | Scoring temps réel des virements/paiements carte (règles + éventuellement un modèle simple) avant validation. |
| **audit-service / reporting-service** | Consommateur d'événements centralisant toute l'activité (créations, virements, approbations, blocages) pour la traçabilité réglementaire — prévu dans la conception initiale, jamais construit. |
| **consent-service (RGPD)** | Gestion des consentements, export des données personnelles, droit à l'oubli, journal des accès aux données d'un client. |

### Produits bancaires manquants

| Service proposé | Rôle |
|---|---|
| **card-transactions-service** | Simulation de paiements carte chez des marchands (aujourd'hui les cartes existent mais ne servent à aucune transaction réelle) — autorisation, plafond consommé glissant, historique. |
| **direct-debit-service** | Prélèvements SEPA (mandats, prélèvements récurrents), différent d'un virement ponctuel. |
| **scheduled-payments-service** | Virements programmés / récurrents (ex. loyer tous les 1er du mois) — actuellement chaque virement est ponctuel et manuel. |
| **savings-service** | Comptes épargne (taux de rémunération, plafond réglementaire type Livret A), différents d'un compte courant. |
| **overdraft-service** | Découvert autorisé : plafond négatif, agios, alertes de dépassement. |
| **credit-scoring-service** | Évaluation objective du risque avant prêt (revenus déclarés, historique, ratio d'endettement) — aujourd'hui le conseiller fixe le taux « à la main » sans aide à la décision. |
| **fx-service** | Multi-devises et conversion — tout est en EUR aujourd'hui, alors qu'une expérience type Revolut repose beaucoup sur le multi-devise. |
| **statements-service** | Génération de relevés de compte périodiques (PDF), export CSV/OFX pour la comptabilité personnelle. |

### Expérience client & support

| Service proposé | Rôle |
|---|---|
| **notifications-service** | Email/SMS/push sur événements (virement reçu, carte bloquée, demande approuvée/refusée) — prévu dans la conception initiale, jamais construit. Aujourd'hui l'utilisateur doit revenir consulter le statut lui-même. |
| **support-service** | Tickets de réclamation / litiges (ex. contester un virement), avec suivi de statut. |
| **budgeting-service** | Catégorisation des dépenses, budgets, analyse des habitudes de consommation. |
| **documents-service** | Stockage sécurisé des pièces jointes (justificatifs KYC, contrats de prêt signés, RIB). |

### Plateforme / infrastructure

| Sujet | Détail |
|---|---|
| **Open banking / API partenaires** | Exposer une API tierce (PSD2-like) avec clés API, scopes limités, quotas — pour des partenaires marchands ou agrégateurs financiers. |
| **Service Registry & Config Server** | Eureka/Consul + Spring Cloud Config si le nombre de services continue de grandir (actuellement des URLs Docker en dur). |
| **2FA / MFA** | Authentification à deux facteurs (TOTP ou SMS) sur les opérations sensibles (virement important, changement de mot de passe). |

## 2. Rôles / acteurs à ajouter

Aujourd'hui : `ROLE_USER` (client) et `ROLE_ADMIN` (conseiller qui voit et approuve tout). Une vraie organisation bancaire sépare davantage les responsabilités :

| Rôle proposé | Différence avec l'existant |
|---|---|
| **ROLE_ADVISOR (conseiller)** | Aujourd'hui `ROLE_ADMIN` voit et approuve toutes les demandes de toute la banque. Un vrai conseiller ne gère qu'un portefeuille de clients qui lui sont assignés. |
| **ROLE_COMPLIANCE_OFFICER** | Accès en lecture aux transactions pour investiguer une alerte AML, sans droit d'approuver des demandes commerciales. |
| **ROLE_SUPPORT_AGENT** | Accès aux tickets de réclamation et aux informations de contact du client, mais pas aux soldes ni à l'historique financier complet. |
| **ROLE_AUDITOR** | Lecture seule sur l'ensemble des logs/transactions pour un audit externe (commissaire aux comptes, régulateur), sans aucun droit d'écriture. |
| **ROLE_SUPER_ADMIN** | Au-dessus de `ROLE_ADMIN` : gère les comptes des conseillers eux-mêmes, la configuration de la plateforme, les rôles. Aujourd'hui rien ne distingue un admin technique d'un conseiller métier. |
| **ROLE_MERCHANT / partenaire** | Un commerçant qui reçoit des paiements carte via l'API (nécessaire si `card-transactions-service` est construit) — un acteur non-humain avec ses propres identifiants API. |

## 3. Autres manques transverses déjà identifiés dans le README

Voir la section « 4. Améliorations possibles » du [README](README.md) pour les manques de fiabilité/sécurité/qualité (persistance de la clé RSA, volumes Docker nommés, gestion des secrets, CI/CD, etc.) qui s'appliquent aux services existants plutôt qu'à de nouveaux domaines métier.
