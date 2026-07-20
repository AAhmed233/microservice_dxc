# Démarrage du projet sur une autre machine

Guide pour relancer la stack complète (API + gateway + front) sur un nouveau PC.

## 1. Prérequis

- **Docker** avec le plugin Compose — Docker Desktop ou Rancher Desktop (celui utilisé pendant le dev). Vérifier avec :
  ```
  docker --version
  docker compose version
  ```
- **~8 Go de RAM minimum** pour la machine hôte. La stack complète (12 conteneurs : 5 services + 5 bases + RabbitMQ + HAProxy) consomme plusieurs Go. Sur une machine à 8 Go, éviter de lancer SonarQube (section 5) en même temps que la stack.
- Pas besoin d'installer Java ni Maven en local — tout est buildé à l'intérieur des conteneurs Docker (chaque service embarque son `mvnw`).
- Connexion internet pour le tout premier build (téléchargement des dépendances Maven et des images Docker de base).

## 2. Copier le projet

Copier tout le dossier `DXC/` (avec `docker-compose.yml`, `haproxy/`, `services/`, `sonarqube/`) sur la nouvelle machine, en gardant la structure telle quelle.

## 3. Démarrer la stack principale

Depuis la racine du projet (`DXC/`) :

```
docker compose up -d --build
```

- Premier lancement : compte plusieurs minutes (build Maven de chaque service + téléchargement des images PostgreSQL/RabbitMQ/HAProxy).
- Lancements suivants : quelques secondes (`docker compose up -d` suffit, `--build` seulement si le code a changé).

Vérifier que tout est up :

```
docker compose ps
```

Les bases (`*-db`) et `rabbitmq` doivent afficher `(healthy)`. Les services applicatifs (`*-service`) doivent afficher `Up`.

## 4. Vérifier que ça fonctionne

| Quoi | URL | Attendu |
|---|---|---|
| Front (console de test) | http://localhost:8090 | Page de connexion, identifiants pré-remplis |
| API via le gateway | http://localhost:8080/auth/.well-known/jwks.json | JSON avec une clé RSA |
| RabbitMQ (interface admin) | http://localhost:15672 | Login `guest` / `guest` |

Identifiants de connexion démo (seedés automatiquement par `auth-service`) : **`demo` / `demo1234`**

Test rapide en ligne de commande :
```
curl -X POST http://localhost:8080/auth/login -H "Content-Type: application/json" -d "{\"username\":\"demo\",\"password\":\"demo1234\"}"
```
→ doit renvoyer un `accessToken`.

## 5. SonarQube (optionnel, séparé de la stack principale)

Volontairement dans un `docker-compose.yml` à part (`sonarqube/`) pour ne jamais démarrer automatiquement avec la stack principale — évite de surcharger la RAM.

```
cd sonarqube
docker compose up -d
```

Attendre que ce soit prêt (1-2 min, Elasticsearch doit démarrer) :
```
curl http://localhost:9000/api/system/status
```
→ attendre `"status":"UP"`.

**Important sur Windows + WSL2** : Elasticsearch (utilisé par SonarQube) exige `vm.max_map_count >= 262144`. Si SonarQube ne démarre pas, l'augmenter dans la VM WSL du moteur Docker :
```
wsl -l -v                                          # trouver le nom de la distro (ex: rancher-desktop, docker-desktop)
wsl -d <nom-distro> -u root -- sysctl -w vm.max_map_count=262144
```
Ce réglage ne persiste pas au redémarrage de la VM — à refaire si besoin après un reboot.

Accès : http://localhost:9000 — premier login `admin` / `admin`, mot de passe à changer à la première connexion.

Pour lancer une analyse sur un service (exemple `accounts-service`) :
1. Générer un token dans SonarQube (User > My Account > Security)
2. Depuis `services/accounts-service` :
   ```
   export SONAR_TOKEN=<le_token>
   ./mvnw clean test org.sonarsource.scanner.maven:sonar-maven-plugin:5.7.0.6970:sonar -Dsonar.projectKey=accounts-service -Dsonar.host.url=http://localhost:9000
   ```
   (Ne jamais mettre le token directement dans la commande — toujours via variable d'environnement.)

## 6. Arrêter / relancer

- **Mettre en pause sans perdre les données** : `docker compose stop` (et `docker compose start` pour reprendre)
- **⚠️ Ne pas utiliser `docker compose down`** sauf si tu acceptes de perdre les données des bases : les bases PostgreSQL n'utilisent pas de volumes nommés, leurs données vivent dans les conteneurs eux-mêmes. `down` supprime les conteneurs → perte des comptes/virements/cartes/prêts créés en test. `stop` les arrête juste, les données restent.

## 7. Si ça ne marche pas

- **HAProxy renvoie 503** : son fichier de config (`haproxy/haproxy.cfg`) est monté depuis l'hôte mais n'est relu qu'au démarrage du conteneur. Si le fichier a été modifié après coup, il faut `docker compose restart haproxy`.
- **Un service crash avec "Connection refused" vers sa base** : ne devrait plus arriver (healthchecks configurés), mais si ça arrive : `docker compose up -d` à nouveau force la re-vérification des dépendances.
- **Le moteur Docker plante sous charge** (observé sur une machine à 8 Go RAM pendant le dev) : redémarrer Rancher Desktop / Docker Desktop, puis `docker compose up -d` pour tout relancer — les données des conteneurs non supprimés sont conservées.
