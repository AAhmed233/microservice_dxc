# Banking App — Refonte Microservices

Projet de stage : refonte d'une application bancaire vers une architecture microservices. Backend Spring Boot, gateway HAProxy, communication asynchrone RabbitMQ. Construit de zéro (pas de migration d'un legacy réel — cadre pédagogique du stage).

## 0. Résumé du projet

Ce qui a été mis en place de bout en bout :

- **5 microservices Spring Boot** indépendants (`auth`, `accounts`, `payments`, `cards`, `loans`), chacun avec sa propre base PostgreSQL, son propre Dockerfile et sa propre suite de tests (JUnit + Mockito, Testcontainers sur `accounts-service`).
- **Authentification centralisée sans état** : `auth-service` signe des JWT en RS256 ; les 4 autres services valident les tokens localement via la clé publique exposée en JWKS, sans appel réseau à chaque requête ni secret partagé.
- **Communication asynchrone** entre `payments-service` et `accounts-service` via RabbitMQ (événement `payment.created`), pour découpler le virement du débit/crédit des comptes.
- **Un point d'entrée public unique** : gateway HAProxy (`:8080`) qui route par préfixe d'URL vers le bon service ; tous les microservices restent injoignables depuis l'extérieur du réseau Docker.
- **Frontend de test** (`web-frontend`, `:8090`) : console HTML/JS vanilla pour exercer les 5 APIs et visualiser les requêtes/réponses en direct.
- **Orchestration Docker Compose** : 12 conteneurs (5 services + 5 bases + RabbitMQ + HAProxy), healthchecks sur toutes les bases, build multi-stage à partir du code source (pas besoin de Java/Maven en local).
- **Qualité & sécurité** : SonarQube Community en local (analyse statique, Quality Gate), Trivy pour le scan de vulnérabilités des images Docker.
- **Portage sur une nouvelle machine** : redéploiement complet testé sur un second PC (installation de Docker Desktop + WSL2, `docker compose up -d --build`, vérification des endpoints), puis publication du code sur GitHub (dépôt nettoyé des artefacts de build et de la config locale via `.gitignore`).

## 1. Architecture

### Vue d'ensemble des microservices

| Service | Port | Rôle métier |
|---|---|---|
| **auth-service** | 8082 | Authentifie les utilisateurs et délivre les JWT RS256 ; expose la clé publique (JWKS) utilisée par tous les autres services pour vérifier les tokens sans secret partagé |
| **accounts-service** | 8081 | Gère les comptes bancaires (création, consultation, IBAN, solde) ; débite/crédite automatiquement les comptes en écoutant les événements de virement sur RabbitMQ |
| **payments-service** | 8083 | Crée et consulte les virements entre comptes ; publie un événement `payment.created` sur RabbitMQ au lieu d'appeler `accounts-service` directement |
| **cards-service** | 8084 | Gère les cartes bancaires liées à un compte (création avec plafond journalier, consultation, blocage/opposition) ; ne stocke jamais de PAN/CVV en clair |
| **loans-service** | 8085 | Simule et crée des prêts (montant, taux, durée) et calcule la mensualité par amortissement classique |
| **web-frontend** | 8090 | Console de test statique (HTML/JS vanilla), hors gateway, qui appelle les 5 services ci-dessus via HAProxy pour démontrer les flux bout en bout |

### Diagramme de communication

```mermaid
flowchart TB
    Client(["Client Web / Mobile"])
    FE["web-frontend :8090\n(console de test)"]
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
    Client --> GW
    FE -. appels REST .-> GW

    GW -->|"/auth/*"| Auth
    GW -->|"/payments/*"| Payments
    GW -->|"/cards/*"| Cards
    GW -->|"/loans/*"| Loans
    GW -->|"défaut"| Accounts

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
```

**Légende :** traits pleins = appels HTTP synchrones (client → gateway → service, ou service → sa base) ; traits pointillés = communication asynchrone (RabbitMQ) et vérification JWT (aucun appel réseau réel, juste la clé publique récupérée une fois via JWKS).

**Principes appliqués :**
- **Un seul port public** (HAProxy `:8080`) — tous les services restent sur le réseau Docker interne (`backend-network`), non joignables depuis l'extérieur.
- **Database per service** — chaque microservice possède sa propre base PostgreSQL, aucune base partagée.
- **Auth centralisée et stateless** — `auth-service` signe des JWT en **RS256** ; les autres services valident les tokens via son endpoint JWKS (`/auth/.well-known/jwks.json`), sans secret partagé.
- **Communication asynchrone** — `payments-service` publie un événement `payment.created` sur RabbitMQ ; `accounts-service` le consomme pour débiter/créditer les comptes, sans appel HTTP direct entre les deux services.
- **Aucune donnée sensible en clair** — `cards-service` ne stocke jamais de PAN/CVV complet, uniquement un numéro masqué généré côté serveur.
- **Résolution dynamique des backends** — HAProxy utilise les resolvers DNS Docker (`init-addr none`), donc pas besoin de redémarrer HAProxy quand un service redémarre (seulement si sa config `.cfg` change).

## 2. Résumé des APIs

### auth-service (`:8082`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/auth/login` | Authentifie un utilisateur (`username`/`password`), retourne un JWT RS256 (15 min) | Non |
| GET | `/auth/.well-known/jwks.json` | Expose la clé publique RSA au format JWK, utilisée par les autres services pour vérifier les tokens | Non |

Utilisateur de démo seedé au démarrage : `demo` / `demo1234`.

### accounts-service (`:8081`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/accounts` | Crée un compte (IBAN, solde initial) | Oui (JWT) |
| GET | `/accounts/{id}` | Consulte un compte | Oui (JWT) |
| *(interne)* | Listener RabbitMQ `accounts.payment-events` | Consomme `payment.created`, débite le compte source et crédite le compte destination | — |

### payments-service (`:8083`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/payments` | Crée un virement (compte source, compte destination, montant), publie l'événement `payment.created` | Oui (JWT) |
| GET | `/payments/{id}` | Consulte un virement | Oui (JWT) |

### cards-service (`:8084`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/cards` | Crée une carte liée à un compte (plafond journalier) — génère un numéro masqué, jamais de PAN réel | Oui (JWT) |
| GET | `/cards/{id}` | Consulte une carte | Oui (JWT) |
| POST | `/cards/{id}/block` | Bloque une carte (opposition) | Oui (JWT) |

### loans-service (`:8085`)

| Méthode | Route | Description | Auth requise |
|---|---|---|---|
| POST | `/loans` | Simule/crée un prêt (montant, taux annuel, durée), calcule la mensualité par amortissement classique | Oui (JWT) |
| GET | `/loans/{id}` | Consulte un prêt | Oui (JWT) |

### Communs à tous les services métier

| Route | Description |
|---|---|
| `GET /actuator/health` | Healthcheck (utilisé par Docker Compose) |
| `GET /v3/api-docs` | Spécification OpenAPI générée depuis le code |
| `GET /swagger-ui.html` | Interface Swagger interactive |

### web-frontend (`:8090`)

Console de test HTML/JS statique (pas d'API REST propre) — appelle les 5 services ci-dessus via HAProxy (`http://localhost:8080`) et affiche un journal des requêtes/réponses en direct.

## 3. Technologies utilisées

| Domaine | Technologies |
|---|---|
| **Backend** | Spring Boot 4.1 · Java 21 · Maven (+ wrapper `mvnw`) |
| **Sécurité** | Spring Security · JWT RS256 (Nimbus JOSE + JWT) · OAuth2 Resource Server · BCrypt |
| **Persistance** | PostgreSQL 16 (une base par service) · Spring Data JPA / Hibernate |
| **Messaging** | RabbitMQ 3.13 (topic exchange) · Spring AMQP |
| **Gateway** | HAProxy 2.9 (routage par préfixe, resolvers DNS Docker, CORS) |
| **Frontend** | Spring Web (`spring-boot-starter-web`) servant une page statique HTML/CSS/JS vanilla (sans framework ni build) |
| **Documentation API** | springdoc-openapi (OpenAPI 3 + Swagger UI) |
| **Tests** | JUnit 5 + Mockito · Testcontainers (PostgreSQL réel, démontré sur `accounts-service`) |
| **Qualité & sécurité** | SonarQube Community (local, Quality Gate) · Trivy (scan de vulnérabilités des images Docker) |
| **Infrastructure** | Docker · Docker Compose (orchestration locale, healthchecks sur toutes les bases) |

## 4. Améliorations possibles

**Fiabilité / production-readiness**
- Persister la clé RSA d'`auth-service` (actuellement régénérée à chaque redémarrage → tous les JWT émis avant deviennent invalides)
- Volumes Docker nommés pour les bases PostgreSQL (les données vivent actuellement dans la couche writable des conteneurs — perdues si un conteneur est supprimé, pas juste stoppé)
- Gestion des secrets via Vault / config chiffrée au lieu des mots de passe en clair dans `docker-compose.yml`
- Clés d'idempotence sur `POST /payments` pour éviter un double virement en cas de retry réseau

**Sécurité**
- Restreindre le CORS d'HAProxy (`Access-Control-Allow-Origin: *`) à l'origine réelle du frontend en production — le wildcard actuel est volontairement permissif pour faciliter les tests locaux
- Rate limiting sur HAProxy (stick-tables) contre le brute force, évoqué mais jamais implémenté
- Documenter/justifier explicitement la désactivation CSRF (faux positif SonarQube — légitime car API stateless JWT, mais à annoter avec `// NOSONAR`)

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
