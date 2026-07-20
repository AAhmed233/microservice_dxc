# Banking App — Refonte Microservices

Projet de stage : refonte d'une application bancaire vers une architecture microservices. Backend Spring Boot, gateway HAProxy, communication asynchrone RabbitMQ. Construit de zéro (pas de migration d'un legacy réel — cadre pédagogique du stage).

## 1. Architecture

```
Client Web / Mobile
        │
        ▼
┌─────────────────────┐
│   HAProxy Gateway    │  port unique public : 8080
│  (routage par prefix)│
└──────────┬───────────┘
           │
   ┌───────┼────────────────────┬─────────────┬─────────────┐
   ▼       ▼                    ▼             ▼             ▼
auth-svc  accounts-svc     payments-svc   cards-svc     loans-svc
:8082      :8081              :8083         :8084         :8085
   │          │                   │             │             │
   │          └──────┐   ┌────────┘             │             │
   │                 ▼   ▼                      │             │
   │            RabbitMQ (topic exchange)        │             │
   │            "payments.exchange"              │             │
   │                                              │             │
   ▼          ▼                ▼                ▼             ▼
auth-db  accounts-db     payments-db       cards-db      loans-db
(PostgreSQL, une base dediee par service — aucun partage direct)
```

`web-frontend` (port 8090) est une console de test statique, exposée séparément — ce n'est pas une API métier, donc elle ne passe pas par le gateway HAProxy.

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
