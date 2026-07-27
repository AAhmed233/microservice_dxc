# Banking App — Refonte Microservices

Projet de stage : refonte d'une application bancaire vers une architecture microservices. Backend Spring Boot, gateway HAProxy, communication asynchrone RabbitMQ. Construit de zéro (pas de migration d'un legacy réel — cadre pédagogique du stage).

## 0. Résumé du projet

Ce qui a été mis en place de bout en bout :

- **5 microservices Spring Boot** indépendants (`auth`, `accounts`, `payments`, `cards`, `loans`), chacun avec sa propre base PostgreSQL, son propre Dockerfile et sa propre suite de tests (JUnit + Mockito, Testcontainers sur `accounts-service`).
- **Authentification centralisée sans état** : `auth-service` signe des JWT en RS256 ; les 4 autres services valident les tokens localement via la clé publique exposée en JWKS, sans appel réseau à chaque requête ni secret partagé. Inscription libre (`POST /auth/register`) en plus du login.
- **Rôles réellement appliqués côté backend** : `ROLE_USER` / `ROLE_ADMIN` portés par le JWT, mappés en autorités Spring Security (`@PreAuthorize`) dans chaque service — pas de simple masquage côté front. Chaque compte a un propriétaire (`ownerUsername`), et `payments`/`cards`/`loans-service` vérifient la propriété via un appel HTTP synchrone vers `accounts-service` avant d'agir.
- **Workflows de demande validés par un conseiller (admin)** : ouverture de compte, demande de carte (plafond fixé à la validation) et demande de prêt (taux fixé à la validation) passent par un statut `PENDING → APPROVED/REJECTED` avant de créer la ressource réelle.
- **Bénéficiaires par IBAN** : un utilisateur enregistre ses bénéficiaires (résolution et vérification de l'IBAN auprès d'`accounts-service`) et ne peut virer que vers un compte ainsi enregistré.
- **Communication asynchrone** entre `payments-service` et `accounts-service` via RabbitMQ (événement `payment.created`), pour découpler le virement du débit/crédit des comptes.
- **Un point d'entrée public unique** : gateway HAProxy (`:8080`) qui route par préfixe d'URL vers le bon service ; tous les microservices restent injoignables depuis l'extérieur du réseau Docker.
- **Vrai frontend applicatif** (`web-app`, React 19 + Vite + TypeScript, `:8091`) : page d'accueil publique, inscription, tableau de bord et navigation différents selon le rôle (utilisateur / conseiller), page Paramètres (langue FR/EN, thème clair/sombre + 4 couleurs d'accent), menu latéral coulissant, animations (Framer Motion). L'ancienne console de test (`web-frontend`, HTML/JS vanilla, `:8090`) reste disponible pour des tests API bruts.
- **Orchestration Docker Compose** : 14 conteneurs (6 services applicatifs + 5 bases + RabbitMQ + HAProxy + front React), healthchecks sur toutes les bases, build multi-stage à partir du code source (pas besoin de Java/Node en local).
- **Qualité & sécurité** : SonarQube Community en local (analyse statique, Quality Gate), Trivy pour le scan de vulnérabilités des images Docker.
- **Portage sur une nouvelle machine** : redéploiement complet testé sur un second PC (installation de Docker Desktop + WSL2, `docker compose up -d --build`, vérification des endpoints), puis publication du code sur GitHub (dépôt nettoyé des artefacts de build et de la config locale via `.gitignore`).

Roadmap détaillée des services/rôles manquants pour se rapprocher d'une vraie banque : voir [AFaire.md](AFaire.md).

## 1. Architecture

### Vue d'ensemble des microservices

| Service | Port | Rôle métier |
|---|---|---|
| **auth-service** | 8082 | Authentifie les utilisateurs et délivre les JWT RS256 ; expose la clé publique (JWKS) utilisée par tous les autres services pour vérifier les tokens sans secret partagé |
| **accounts-service** | 8081 | Gère les comptes bancaires (création, consultation, IBAN, solde) ; débite/crédite automatiquement les comptes en écoutant les événements de virement sur RabbitMQ |
| **payments-service** | 8083 | Crée et consulte les virements entre comptes ; publie un événement `payment.created` sur RabbitMQ au lieu d'appeler `accounts-service` directement |
| **cards-service** | 8084 | Gère les cartes bancaires liées à un compte (création avec plafond journalier, consultation, blocage/opposition) ; ne stocke jamais de PAN/CVV en clair |
| **loans-service** | 8085 | Simule et crée des prêts (montant, taux, durée) et calcule la mensualité par amortissement classique |
| **web-app** | 8091 | Vrai frontend applicatif (React + Vite + TS) : landing page publique, inscription, espace utilisateur (comptes, bénéficiaires, virements, demandes carte/prêt) et espace conseiller (validation des demandes), servi par nginx |
| **web-frontend** | 8090 | Console de test statique (HTML/JS vanilla), hors gateway, qui appelle les 5 services ci-dessus via HAProxy pour des tests API bruts |

### Diagramme de communication

```mermaid
flowchart TB
    Client(["Client Web / Mobile"])
    FE["web-app :8091\n(front applicatif React)"]
    TestFE["web-frontend :8090\n(console de test)"]
    GW["HAProxy Gateway :8080\n(routage par préfixe, CORS)"]

    Auth["auth-service :8082"]
    Accounts["accounts-service :8081"]
    Payments["payments-service :8083"]
    Cards["cards-service :8084"]
    Loans["loans-service :8085"]

    AuthDB[("auth-db")]
    AccountsDB[("accounts-db")]
    PaymentsDB[("payments-db")]
    CardsDB[("cards-db")]
    LoansDB[("loans-db")]

    MQ{{"RabbitMQ\npayments.exchange"}}

    Client --> FE
    Client --> TestFE
    Client --> GW
    FE -. appels REST .-> GW
    TestFE -. appels REST .-> GW

    GW -->|"/auth/*"| Auth
    GW -->|"/payments/*, /beneficiaries/*"| Payments
    GW -->|"/cards/*, /card-requests/*"| Cards
    GW -->|"/loans/*, /loan-requests/*"| Loans
    GW -->|"défaut (/accounts/*, /account-requests/*)"| Accounts

    Auth --> AuthDB
    Accounts --> AccountsDB
    Payments --> PaymentsDB
    Cards --> CardsDB
    Loans --> LoansDB

    Payments -.->|"publie payment.created"| MQ
    MQ -.->|"consomme (débit/crédit)"| Accounts

    Accounts -.->|"vérifie JWT via JWKS"| Auth
    Payments -.->|"vérifie JWT via JWKS"| Auth
    Cards -.->|"vérifie JWT via JWKS"| Auth
    Loans -.->|"vérifie JWT via JWKS"| Auth

    Payments -->|"vérifie propriété du compte"| Accounts
    Cards -->|"vérifie propriété du compte"| Accounts
    Loans -->|"vérifie propriété du compte"| Accounts
```

**Légende :** traits pleins = appels HTTP synchrones (client → gateway → service, service → sa base, ou service → `accounts-service` pour une vérification de propriété) ; traits pointillés = communication asynchrone (RabbitMQ) et vérification JWT (aucun appel réseau réel, juste la clé publique récupérée une fois via JWKS).

**Principes appliqués :**
- **Un seul port public par frontend** (HAProxy `:8080` pour l'API, `:8091`/`:8090` pour les fronts) — tous les microservices métier restent sur le réseau Docker interne (`backend-network`), non joignables depuis l'extérieur.
- **Database per service** — chaque microservice possède sa propre base PostgreSQL, aucune base partagée.
- **Auth centralisée et stateless** — `auth-service` signe des JWT en **RS256** ; les autres services valident les tokens via son endpoint JWKS (`/auth/.well-known/jwks.json`), sans secret partagé. Le claim `roles` du JWT est mappé en autorités Spring Security (`@PreAuthorize`) dans chaque service.
- **Propriété vérifiée en synchrone** — `payments`/`cards`/`loans-service` appellent `GET /accounts/{id}` sur `accounts-service` (en propageant le token de l'appelant) pour vérifier qu'un compte appartient bien à l'utilisateur avant d'agir dessus ; un admin passe outre cette vérification.
- **Communication asynchrone** — `payments-service` publie un événement `payment.created` sur RabbitMQ ; `accounts-service` le consomme pour débiter/créditer les comptes, sans appel HTTP direct entre les deux services.
- **Aucune donnée sensible en clair** — `cards-service` ne stocke jamais de PAN/CVV complet, uniquement un numéro masqué généré côté serveur.
- **Résolution dynamique des backends** — HAProxy utilise les resolvers DNS Docker (`init-addr none`), donc pas besoin de redémarrer HAProxy quand un service redémarre (seulement si sa config `.cfg` change).

## 2. Résumé des APIs

### auth-service (`:8082`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/auth/login` | Authentifie un utilisateur (`username`/`password`), retourne un JWT RS256 (15 min) | Non |
| POST | `/auth/register` | Crée un utilisateur (`ROLE_USER` par défaut) | Non |
| GET | `/auth/.well-known/jwks.json` | Expose la clé publique RSA au format JWK, utilisée par les autres services pour vérifier les tokens | Non |

Comptes seedés au démarrage : `demo` / `demo1234` (`ROLE_USER`) et `admin` / `admin1234` (`ROLE_ADMIN`).

### accounts-service (`:8081`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| GET | `/accounts` | Liste les comptes (les siens pour un `ROLE_USER`, tous pour un `ROLE_ADMIN`) | Oui (JWT) |
| GET | `/accounts/{id}` | Consulte un compte (propriétaire ou admin uniquement) | Oui (JWT) |
| GET | `/accounts/by-iban?iban=` | Résout un IBAN en identifiant de compte (utilisé pour enregistrer un bénéficiaire) | Oui (JWT) |
| POST | `/accounts` | Crée un compte directement (IBAN fourni, sans propriétaire) — usage admin/interne | Oui (`ROLE_ADMIN`) |
| POST | `/account-requests` | Demande l'ouverture d'un compte (dépôt initial souhaité) | Oui (JWT) |
| GET | `/account-requests/mine` | Liste mes demandes d'ouverture de compte | Oui (JWT) |
| GET | `/account-requests` | Liste toutes les demandes | Oui (`ROLE_ADMIN`) |
| POST | `/account-requests/{id}/approve` | Approuve une demande : génère l'IBAN et crée le compte | Oui (`ROLE_ADMIN`) |
| POST | `/account-requests/{id}/reject` | Refuse une demande | Oui (`ROLE_ADMIN`) |
| *(interne)* | Listener RabbitMQ `accounts.payment-events` | Consomme `payment.created`, débite le compte source et crédite le compte destination | — |

### payments-service (`:8083`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| GET | `/payments` | Liste mes virements (tous pour un admin) | Oui (JWT) |
| POST | `/payments` | Crée un virement (compte source + bénéficiaire enregistré + montant), publie l'événement `payment.created` | Oui (JWT) |
| GET | `/payments/{id}` | Consulte un virement | Oui (JWT) |
| GET | `/beneficiaries` | Liste mes bénéficiaires | Oui (JWT) |
| POST | `/beneficiaries` | Ajoute un bénéficiaire par IBAN (résolu et vérifié via `accounts-service`) | Oui (JWT) |
| DELETE | `/beneficiaries/{id}` | Supprime un de mes bénéficiaires | Oui (JWT) |

### cards-service (`:8084`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| GET | `/cards` | Liste mes cartes (toutes pour un admin) | Oui (JWT) |
| POST | `/cards` | Crée une carte directement (plafond imposé) — usage admin/interne | Oui (`ROLE_ADMIN`) |
| GET | `/cards/{id}` | Consulte une carte | Oui (JWT) |
| POST | `/cards/{id}/block` | Bloque une carte (opposition), self-service pour le titulaire | Oui (JWT) |
| POST | `/card-requests` | Demande une carte (compte lié, plafond souhaité) | Oui (JWT) |
| GET | `/card-requests/mine` / `/card-requests` | Mes demandes / toutes les demandes | Oui (JWT / `ROLE_ADMIN`) |
| POST | `/card-requests/{id}/approve` | Approuve en fixant le plafond définitif : génère le numéro masqué et crée la carte | Oui (`ROLE_ADMIN`) |
| POST | `/card-requests/{id}/reject` | Refuse la demande | Oui (`ROLE_ADMIN`) |

### loans-service (`:8085`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| GET | `/loans` | Liste mes prêts (tous pour un admin) | Oui (JWT) |
| POST | `/loans` | Crée un prêt directement (taux imposé) — usage admin/interne | Oui (`ROLE_ADMIN`) |
| GET | `/loans/{id}` | Consulte un prêt | Oui (JWT) |
| POST | `/loan-requests` | Demande un prêt (compte lié, montant, durée) | Oui (JWT) |
| GET | `/loan-requests/mine` / `/loan-requests` | Mes demandes / toutes les demandes | Oui (JWT / `ROLE_ADMIN`) |
| POST | `/loan-requests/{id}/approve` | Approuve en fixant le taux définitif : calcule la mensualité et crée le prêt | Oui (`ROLE_ADMIN`) |
| POST | `/loan-requests/{id}/reject` | Refuse la demande | Oui (`ROLE_ADMIN`) |

### Communs à tous les services métier

| Route | Description |
|---|---|
| `GET /actuator/health` | Healthcheck (utilisé par Docker Compose) |
| `GET /v3/api-docs` | Spécification OpenAPI générée depuis le code |
| `GET /swagger-ui.html` | Interface Swagger interactive |

### web-app (`:8091`)

Frontend applicatif React. Pages publiques : accueil (`/`), connexion (`/login`), inscription (`/register`). Espace utilisateur : tableau de bord, comptes, bénéficiaires, virements, cartes, prêts, demandes, paramètres (langue/thème). Espace conseiller (`ROLE_ADMIN`) : tableau de bord agrégé et validation des demandes de compte/carte/prêt. Tout passe par HAProxy (`http://localhost:8080`), aucun appel direct aux services.

### web-frontend (`:8090`)

Console de test HTML/JS statique (pas d'API REST propre) — appelle les services ci-dessus via HAProxy (`http://localhost:8080`) et affiche un journal des requêtes/réponses en direct. Ne reflète pas les évolutions de rôles/workflows ci-dessus (elle appelle les endpoints d'origine).

## 3. Technologies utilisées

| Domaine | Technologies |
|---|---|
| **Backend** | Spring Boot 4.1 · Java 21 · Maven (+ wrapper `mvnw`) |
| **Sécurité** | Spring Security (rôles via JWT + `@PreAuthorize`) · JWT RS256 (Nimbus JOSE + JWT) · OAuth2 Resource Server · BCrypt |
| **Persistance** | PostgreSQL 16 (une base par service) · Spring Data JPA / Hibernate |
| **Messaging** | RabbitMQ 3.13 (topic exchange) · Spring AMQP |
| **Communication inter-services** | `RestClient` (Spring) pour la vérification synchrone de propriété de compte |
| **Gateway** | HAProxy 2.9 (routage par préfixe, resolvers DNS Docker, CORS) |
| **Frontend applicatif** | React 19 · Vite · TypeScript · React Router · Axios · Framer Motion (animations) |
| **Frontend de test** | Spring Web (`spring-boot-starter-web`) servant une page statique HTML/CSS/JS vanilla (sans framework ni build) |
| **Documentation API** | springdoc-openapi (OpenAPI 3 + Swagger UI) |
| **Tests** | JUnit 5 + Mockito · Testcontainers (PostgreSQL réel, démontré sur `accounts-service`) |
| **Qualité & sécurité** | SonarQube Community (local, Quality Gate) · Trivy (scan de vulnérabilités des images Docker) |
| **Infrastructure** | Docker · Docker Compose (orchestration locale, healthchecks sur toutes les bases) |

## 4. Améliorations possibles

> Pour la liste des microservices et des rôles/acteurs manquants pour se rapprocher d'une vraie banque (KYC, fraude, épargne, transactions carte, conformité, etc.), voir [AFaire.md](AFaire.md).

**Fiabilité / production-readiness**
- Persister la clé RSA d'`auth-service` (actuellement régénérée à chaque redémarrage → tous les JWT émis avant deviennent invalides)
- Volumes Docker nommés pour les bases PostgreSQL (les données vivent actuellement dans la couche writable des conteneurs — perdues si un conteneur est supprimé, pas juste stoppé)
- Gestion des secrets via Vault / config chiffrée au lieu des mots de passe en clair dans `docker-compose.yml`
- Clés d'idempotence sur `POST /payments` pour éviter un double virement en cas de retry réseau

**Sécurité**
- Restreindre le CORS d'HAProxy (`Access-Control-Allow-Origin: *`) à l'origine réelle du frontend en production — le wildcard actuel est volontairement permissif pour faciliter les tests locaux
- Rate limiting sur HAProxy (stick-tables) contre le brute force, évoqué mais jamais implémenté
- Documenter/justifier explicitement la désactivation CSRF (faux positif SonarQube — légitime car API stateless JWT, mais à annoter avec `// NOSONAR`)
- Garde de rôle côté front sur les routes `/admin/*` : un utilisateur normal qui tape l'URL voit la page avec une erreur 403 au lieu d'être redirigé proprement (le backend bloque bien la donnée, seule l'UX est à polir)

**Qualité**
- Intégrer JaCoCo pour que SonarQube récupère la couverture de tests réelle (actuellement 0%, non câblé)
- Étendre le test Testcontainers (fait sur `accounts-service` seulement) aux 4 autres services
- CI/CD : GitHub Actions avec SonarCloud + Trivy dans le pipeline (actuellement testé en local uniquement, faute de dépôt Git)
- Corriger les code smells restants (constructeur déprécié `Jackson2JsonMessageConverter()`, exceptions génériques dans les `SecurityConfig`)

**Fonctionnel / architecture**
- `reporting-service` : consommateur d'audit centralisant tous les événements métier (prévu dans la conception initiale, jamais construit)
- `notifications-service` : email/SMS/push sur événements (virement effectué, carte bloquée, etc.)
- Étendre RabbitMQ à `cards-service` et `loans-service` (aujourd'hui seuls `accounts-service` et `payments-service` communiquent en asynchrone)
- Service Registry (Eureka/Consul) et Config Server (Spring Cloud Config) si le nombre de services grandit encore
- Migration vers Kubernetes pour un déploiement multi-nœuds (le docker-compose actuel est mono-hôte)
