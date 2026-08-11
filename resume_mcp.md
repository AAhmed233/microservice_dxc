# Serveur MCP — résumé

## Contexte

L'encadrant de stage (Oussama Gouzine) a demandé de préparer les APIs de l'application pour qu'une future équipe IA puisse les utiliser via un **serveur MCP** (Model Context Protocol), afin de permettre à des agents IA d'exécuter des actions sur l'application.

Précision de sécurité donnée ensuite (message WhatsApp), 4 exigences explicites :
1. Vérifier que le token utilisé par l'IA est valide et correspond au bon utilisateur.
2. Vérifier que cet utilisateur est autorisé à effectuer l'action demandée.
3. Définir précisément les actions que l'IA est autorisée à exécuter.
4. Vérifier que tous les prérequis de l'action sont remplis avant de l'autoriser.

Et surtout : **l'IA ne doit jamais communiquer directement avec la base de données** — elle doit obligatoirement passer par l'application (une couche intermédiaire qui fait les vérifications).

## Ce qui a été construit

Nouveau microservice **`services/mcp-server`** (Spring Boot 4.1, Java 21, `spring-ai-starter-mcp-server-webmvc:2.0.0`, transport Streamable HTTP, endpoint `POST /mcp`, port `8086`).

### Principe de conception : aucune logique dupliquée

Chaque controller existant (`PaymentController`, `CardController`, `AccountController`...) fait déjà, à chaque requête HTTP :
- validation du JWT (signature RS256 + expiration) via JWKS
- vérification de rôle (`Roles.isAdmin`)
- vérification de propriété du compte (`AccountsClient.isAccessible`, appel HTTP inter-service avec le token propagé)
- vérification des prérequis métier (ex. bénéficiaire existant pour un virement)

**Le serveur MCP ne fait qu'une chose : relayer le vrai token JWT de l'utilisateur vers ces APIs REST existantes, via la gateway HAProxy.** Il n'a aucune dépendance JPA/Postgres — architecturalement incapable de toucher une base de données. Résultat : les 4 exigences de sécurité sont satisfaites automatiquement, sans dupliquer aucune logique.

### Mapping exigences → implémentation

| Exigence de l'encadrant | Comment elle est satisfaite |
|---|---|
| Token valide, bon utilisateur | Le service cible (ex. `accounts-service`) valide le JWT via JWKS, comme pour tout client — `mcp-server` ne fait aucune validation locale, il relaie juste |
| Utilisateur autorisé pour l'action | Le service cible applique `Roles.isAdmin`, `accountsClient.isAccessible`, `@PreAuthorize("hasRole('ADMIN')")` — inchangé |
| Actions autorisées définies précisément | Liste blanche fixe de 8 méthodes `@McpTool` — pas de tool générique "appelle n'importe quelle route" |
| Prérequis vérifiés avant exécution | Logique métier déjà en place dans chaque controller (ex. bénéficiaire introuvable → refus) |
| Pas de communication directe avec la base | `mcp-server` n'a ni driver Postgres, ni JPA, ni Hibernate dans ses dépendances — seul un `RestClient` vers `http://haproxy:8080` |

### Outils exposés (8, liste blanche fixe)

| Outil | Action |
|---|---|
| `getAccount` | Consulter un compte |
| `listMyAccounts` | Lister ses comptes |
| `createPayment` | Créer un virement |
| `getPayment` | Consulter un virement |
| `getCard` | Consulter une carte |
| `blockCard` | Bloquer une carte |
| `createLoan` | Simuler/créer un prêt (réservé admin) |
| `getLoan` | Consulter un prêt |

Chaque outil prend un `bearerToken` en paramètre (obtenu via `POST /auth/login`, comme n'importe quel client) — l'IA agit toujours **au nom d'un utilisateur réel**, jamais avec un accès générique.

## Comment l'équipe IA va exploiter ce serveur

Pour brancher un agent IA (Claude, GPT, un chatbot interne, etc.) sur l'application, l'équipe IA n'a besoin de connaître ni le schéma des bases, ni le code des microservices — seulement l'URL du serveur MCP :

1. **Connecter leur client/agent MCP** à `http://mcp-server:8086/mcp` (réseau Docker interne) ou `http://localhost:8086/mcp` (depuis l'hôte). N'importe quel client compatible MCP (Claude, un framework agent, Spring AI côté client...) fait automatiquement le handshake (`initialize`) et découvre les 8 outils disponibles avec leurs descriptions et schémas — aucune intégration à coder à la main par service.
2. **Obtenir un token JWT** pour l'utilisateur au nom duquel l'agent doit agir, via l'API existante `POST /auth/login` (`http://localhost:8080/auth/login`) — exactement comme le ferait le frontend web. C'est ce token qui doit être passé en paramètre `bearerToken` à chaque appel d'outil.
3. **Laisser l'agent choisir et enchaîner les outils** en langage naturel (ex. l'utilisateur demande "bloque ma carte 12" → l'agent appelle `blockCard(bearerToken, 12)` tout seul, sans que l'équipe IA ait écrit de logique de routage).
4. **Aucune configuration de sécurité supplémentaire côté équipe IA** : s'ils utilisent un token qui n'appartient pas au bon utilisateur, ou tentent une action non autorisée, le refus vient automatiquement de l'application existante (404/403/401) — l'équipe IA n'a rien à implémenter pour ça, juste à gérer proprement le message d'erreur reçu.

En résumé : l'équipe IA traite `mcp-server` comme une boîte noire "outils bancaires" — se connecter, s'authentifier au nom d'un utilisateur réel, et appeler les 8 actions disponibles. Toute la sécurité et la logique métier restent entièrement du côté de l'application déjà construite.

## Fichiers créés

- `services/mcp-server/pom.xml`, `Dockerfile`, `application.properties`
- `McpServerApplication.java` — point d'entrée Spring Boot
- `GatewayClient.java` — seul point de sortie vers le reste de la stack, `RestClient` + `Authorization: Bearer <token>`
- `AccountTools.java`, `PaymentTools.java`, `CardTools.java`, `LoanTools.java` — les 8 outils `@McpTool`
- `PaymentToolsTest.java` — tests unitaires (mock de `GatewayClient`)
- `docker-compose.yml` — service `mcp-server` ajouté (port `8086`)

## Tests réalisés (conditions réelles, pas seulement en théorie)

1. **Handshake MCP** : `initialize` → session établie, `serverInfo.name: "dxc-banking-mcp-server"`.
2. **Découverte des outils** : `tools/list` → les 8 outils apparaissent avec description + schéma JSON des paramètres.
3. **Appel autorisé** : admin appelle `getAccount(1)` → données réelles du compte retournées.
4. **Appel refusé (utilisateur non autorisé)** : `demo` (non-admin, ne possède pas le compte) appelle `getAccount(1)` → refusé (404, la vraie logique d'`accounts-service` s'applique, pas de contournement).
5. **Appel refusé (token invalide)** : token bidon → refusé (401, le JWT est bien vérifié en aval).
6. **Tests unitaires** : `PaymentToolsTest` (3/3) — vérifie que le token est bien transmis et qu'une erreur amont remonte proprement.

## Preuve technique — les 3 commandes curl et leurs vraies réponses

Commandes exécutées telles quelles (`$SESSION` = ID retourné par `initialize`, `$ADMIN_TOKEN`/`$DEMO_TOKEN` = obtenus via `POST /auth/login`).

### Test 1 — admin consulte le compte 1 → autorisé

```bash
curl -s -X POST http://localhost:8086/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "Mcp-Session-Id: $SESSION" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"getAccount\",\"arguments\":{\"bearerToken\":\"$ADMIN_TOKEN\",\"accountId\":1}}}"
```
Réponse réelle :
```json
data:{"jsonrpc":"2.0","id":5,"result":{"content":[{"type":"text","text":"{\"iban\":\"FR9999TESTVOLUME\",\"balance\":1224.56,\"id\":1,\"ownerUsername\":null}"}],"isError":false}}
```

### Test 2 — demo (non-admin, ne possède pas le compte) → refusé

```bash
curl -s -X POST http://localhost:8086/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "Mcp-Session-Id: $SESSION" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"tools/call\",\"params\":{\"name\":\"getAccount\",\"arguments\":{\"bearerToken\":\"$DEMO_TOKEN\",\"accountId\":1}}}"
```
Réponse réelle :
```json
data:{"jsonrpc":"2.0","id":6,"result":{"content":[{"type":"text","text":"Action refusee par l'application (HTTP 404): "}],"isError":false}}
```

### Test 3 — token invalide → refusé

```bash
curl -s -X POST http://localhost:8086/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -H "Mcp-Session-Id: $SESSION" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"getAccount\",\"arguments\":{\"bearerToken\":\"un-token-invalide\",\"accountId\":1}}}"
```
Réponse réelle :
```json
data:{"jsonrpc":"2.0","id":7,"result":{"content":[{"type":"text","text":"Action refusee par l'application (HTTP 401): "}],"isError":false}}
```

## Pour la réunion avec l'encadrant

Montrer directement le tableau "Mapping exigences → implémentation" ci-dessus, et les 3 tests curl ci-dessus (succès / refus utilisateur / refus token) comme preuve concrète que chacune de ses 4 exigences est respectée, sans qu'aucune ligne de code de sécurité n'ait été dupliquée ou réinventée — tout repose sur l'application existante.
