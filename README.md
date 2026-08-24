# Banking App — Refonte Microservices

Projet de stage : refonte d'une application bancaire vers une architecture microservices. Backend Spring Boot, gateway HAProxy, communication asynchrone RabbitMQ, frontend React. Construit de zéro (pas de migration d'un legacy réel — cadre pédagogique du stage).

## 1. Résumé — tout ce qui a été fait

### Socle initial

- **5 microservices Spring Boot** indépendants (`auth`, `accounts`, `payments`, `cards`, `loans`), chacun avec sa propre base PostgreSQL, son propre Dockerfile et ses tests (JUnit + Mockito, Testcontainers sur `accounts-service`).
- **Authentification centralisée sans état** : `auth-service` signe des JWT en RS256 ; les autres services valident les tokens localement via JWKS.
- **Communication asynchrone** `payments-service` → RabbitMQ → `accounts-service` (événement `payment.created`) pour découpler le virement du débit/crédit.
- **Un point d'entrée public unique** : gateway HAProxy (`:8080`), routage par préfixe d'URL.
- **Frontend React** (`web-app`, rôles utilisateur/conseiller, workflows de demandes).
- **Orchestration Docker Compose**, SonarQube + Trivy pour la qualité/sécurité.

### Portage sur cette machine

- Docker Desktop et WSL2 n'étaient pas installés → installés (winget + `wsl --install`), redémarrage Windows, stack relancée et vérifiée (login, JWKS, virement).
- Dépôt Git initialisé et publié sur GitHub ([AAhmed233/microservice_dxc](https://github.com/AAhmed233/microservice_dxc)), nettoyé des artefacts de build et de la config locale.

### Corrections suite aux retours de l'encadrant (Oussama Gouzine)

Trois problèmes de fiabilité remontés, corrigés et **testés en conditions réelles** (pas seulement en théorie) :

| # | Problème | Solution | Preuve |
|---|---|---|---|
| 1 | Virement dupliqué si `accounts-service` crashe entre le traitement et l'accusé de réception RabbitMQ (livraison *at-least-once*, pas *exactly-once*) | Consommateur idempotent : `ProcessedPaymentEvent` (table dédiée) mémorise chaque `paymentId` déjà traité ; `AccountBalanceService.applyPayment` ignore les doublons | Publié 2× le même message RabbitMQ → soldes inchangés au 2ᵉ envoi, log `Payment 9001 already applied, ignoring duplicate delivery` |
| 2 | Perte des données si un conteneur Postgres est supprimé/reconstruit (pas de volume Docker nommé) | Un volume nommé par base (`accounts-db-data`, `auth-db-data`, etc.) dans `docker-compose.yml` | Créé un compte → `docker compose down` + `up` → compte toujours là |
| 3 | Aucun mécanisme de rollback en cas de donnée corrompue (un volume ne protège pas contre ça) | Service `db-backup` (déclaré dans `docker-compose.yml`, tourne en continu, `pg_dump` automatique toutes les 6h + rétention 7 jours) + script manuel `scripts/backup-db.sh` pour un snapshot à la demande | Table `account` vidée en vrai (`TRUNCATE`) → restaurée depuis un dump pris avant → données identiques revenues |

### Serveur MCP pour l'équipe IA

Nouveau microservice `mcp-server` exposant des actions bancaires à des agents IA via le protocole MCP, sans jamais toucher une base de données. Détail complet dans [resume_mcp.md](resume_mcp.md).

### Jeu de données de test (30 utilisateurs)

Service `db-seed` (déclaré dans `docker-compose.yml`, exécuté une fois au démarrage, idempotent) : peuple automatiquement les 5 bases avec **30 utilisateurs de test** (`testuser01`…`testuser30`, mot de passe `Test1234!`), chacun avec un compte, une carte et un prêt, plus 30 virements/bénéficiaires en anneau (chaque utilisateur paie le suivant) — pour disposer d'un jeu de données complet permettant de tester toutes les fonctionnalités sans saisie manuelle. Vérifié en réel : comptages 30/30/30/30/30/30, login `testuser15`/`Test1234!` → JWT valide, soldes cohérents après les virements.

## 2. Architecture

### Vue d'ensemble des microservices

| Service | Port | Rôle |
|---|---|---|
| **auth-service** | 8082 | Authentifie les utilisateurs, délivre les JWT RS256, expose la clé publique (JWKS) |
| **accounts-service** | 8081 | Gère les comptes (création, consultation, IBAN, solde) ; débite/crédite via RabbitMQ (idempotent) |
| **payments-service** | 8083 | Crée/consulte les virements, publie `payment.created` sur RabbitMQ |
| **cards-service** | 8084 | Gère les cartes (création, consultation, blocage) ; jamais de PAN/CVV en clair |
| **loans-service** | 8085 | Simule/crée des prêts, calcule la mensualité par amortissement |
| **mcp-server** | 8086 | Expose des actions bancaires aux agents IA via MCP — aucun accès DB, relaie le JWT réel vers les APIs existantes |
| **web-app** | 8091 | Frontend applicatif React (rôles utilisateur/conseiller) |
| **db-backup** | — | Sauvegarde automatique périodique des 5 bases |
| **db-seed** | — | Peuple les 5 bases avec 30 utilisateurs de test (une seule fois, idempotent) |

### Diagramme de communication

```mermaid
flowchart TB
    Client(["Client Web / Mobile"])
    FE["web-app :8091"]
    GW["HAProxy Gateway :8080"]
    MCP["mcp-server :8086\n(agents IA)"]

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
    Backup[["db-backup\n(pg_dump periodique)"]]

    Client --> FE
    Client --> GW
    FE -. appels REST .-> GW
    MCP -. token JWT relaye .-> GW

    GW -->|"/auth/*"| Auth
    GW -->|"/payments/*"| Payments
    GW -->|"/cards/*"| Cards
    GW -->|"/loans/*"| Loans
    GW -->|"defaut"| Accounts

    Auth --> AuthDB
    Accounts --> AccountsDB
    Payments --> PaymentsDB
    Cards --> CardsDB
    Loans --> LoansDB

    Payments -.->|"publie payment.created"| MQ
    MQ -.->|"consomme (idempotent)"| Accounts

    Backup -.-> AuthDB
    Backup -.-> AccountsDB
    Backup -.-> PaymentsDB
    Backup -.-> CardsDB
    Backup -.-> LoansDB
```

**Principes appliqués :**
- **Un seul point d'entrée public** (HAProxy `:8080`) — les microservices métier restent sur le réseau Docker interne, injoignables depuis l'extérieur.
- **Database per service** — chaque microservice a sa propre base PostgreSQL.
- **Auth centralisée et stateless** — JWT RS256 vérifié via JWKS, pas de secret partagé.
- **Communication asynchrone découplée** — RabbitMQ, avec consommateur idempotent.
- **Aucune donnée sensible en clair** — `cards-service` ne stocke qu'un numéro masqué.
- **IA passe toujours par l'application** — `mcp-server` n'a aucun accès base de données, relaie le JWT réel de l'utilisateur vers les APIs REST existantes.

## 3. Démarrage

### Prérequis

- **Docker** avec le plugin Compose (Docker Desktop ou Rancher Desktop).
- **~8 Go de RAM minimum**. Éviter de lancer SonarQube en même temps que la stack sur une machine à 8 Go.
- Pas besoin de Java/Maven/Node en local — tout est buildé dans les conteneurs.

### Lancer la stack

```
docker compose up -d --build
```

- Premier lancement : plusieurs minutes (build de chaque service + téléchargement des images).
- Lancements suivants : `docker compose up -d` suffit (`--build` seulement si le code a changé).

Vérifier :
```
docker compose ps
```
Les bases (`*-db`) et `rabbitmq` doivent afficher `(healthy)`.

### Vérifier que ça fonctionne

| Quoi | URL | Attendu |
|---|---|---|
| Frontend applicatif | http://localhost:8091 | Page d'accueil / connexion |
| API via le gateway | http://localhost:8080/auth/.well-known/jwks.json | JSON avec une clé RSA |
| RabbitMQ (admin) | http://localhost:15672 | Login `guest` / `guest` |
| Serveur MCP | http://localhost:8086/mcp | Voir [resume_mcp.md](resume_mcp.md) pour le tester |

Identifiants démo : **`demo` / `demo1234`** (utilisateur), **`admin` / `admin1234`** (conseiller), **`testuser01`…`testuser30` / `Test1234!`** (30 comptes de test préremplis par `db-seed`, chacun avec compte + carte + prêt + virements).

```
curl -X POST http://localhost:8080/auth/login -H "Content-Type: application/json" -d "{\"username\":\"demo\",\"password\":\"demo1234\"}"
```
→ doit renvoyer un `accessToken`.

### Arrêter / relancer

- **Pause sans perte de données** : `docker compose stop` / `docker compose start`
- **`docker compose down`** : supprime les conteneurs, mais les données restent (volumes nommés). Seul `docker compose down -v` supprimerait aussi les volumes.

### Sauvegarde / restauration

- **Automatique** : le service `db-backup` sauvegarde les 5 bases toutes les 6h vers `backups/` (gitignoré). Vérifier : `docker compose logs db-backup`.
- **Manuelle, à la demande** : `./scripts/backup-db.sh`
- **Restaurer** : `docker exec -i accounts-db psql -U accounts -d accounts < backups/accounts_<horodatage>.sql`

### SonarQube (optionnel)

```
cd sonarqube
docker compose up -d
```
Accès : http://localhost:9000 (`admin`/`admin` au premier login).

**Windows + WSL2** : si SonarQube ne démarre pas, augmenter `vm.max_map_count` :
```
wsl -d <nom-distro> -u root -- sysctl -w vm.max_map_count=262144
```

## 4. Technologies utilisées

| Domaine | Technologies |
|---|---|
| **Backend** | Spring Boot 4.1 · Java 21 · Maven (+ wrapper `mvnw`) |
| **Sécurité** | Spring Security · JWT RS256 (Nimbus JOSE + JWT) · OAuth2 Resource Server · BCrypt |
| **Persistance** | PostgreSQL 16 (une base par service, volumes Docker nommés) · Spring Data JPA / Hibernate |
| **Messaging** | RabbitMQ 3.13 (topic exchange) · Spring AMQP · consommateur idempotent |
| **IA** | Spring AI 2.0 · MCP (Model Context Protocol, transport Streamable HTTP) |
| **Gateway** | HAProxy 2.9 (routage par préfixe, resolvers DNS Docker, CORS) |
| **Frontend applicatif** | React 19 · Vite · TypeScript · React Router · Axios |
| **Frontend de test** | Spring Web, page statique HTML/CSS/JS vanilla |
| **Documentation API** | springdoc-openapi (OpenAPI 3 + Swagger UI) |
| **Tests** | JUnit 5 + Mockito · Testcontainers |
| **Qualité & sécurité** | SonarQube Community · Trivy |
| **Infrastructure** | Docker · Docker Compose · sauvegarde automatique (`pg_dump`) |

## 5. Pistes non implémentées (roadmap)

Idées explorées mais volontairement hors scope du stage — à discuter si le projet continue :

- **Conformité/sécurité bancaire** : KYC, détection de fraude/AML, audit centralisé, gestion RGPD des consentements.
- **Produits bancaires supplémentaires** : paiements carte chez un marchand, prélèvements SEPA, virements programmés, comptes épargne, découvert autorisé, scoring de crédit, multi-devises, relevés PDF.
- **Expérience client** : notifications (email/SMS), support/réclamations, budgeting, stockage de documents.
- **Plateforme** : API partenaires (Open Banking), Service Registry/Config Server, 2FA/MFA.
- **Rôles supplémentaires** : conseiller par portefeuille, agent conformité, agent support, auditeur lecture seule, super-admin, partenaire marchand.
- **Fiabilité/qualité restantes** : persister la clé RSA d'`auth-service`, secrets chiffrés (au lieu des mots de passe en clair dans `docker-compose.yml`), clés d'idempotence sur `POST /payments`, CI/CD (GitHub Actions + SonarCloud + Trivy), couverture de tests réelle (JaCoCo).
