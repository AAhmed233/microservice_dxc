#!/usr/bin/env bash
# Insere l'utilisateur de test dans auth-db, puis teste la connexion reelle.
set -u
DB_CONTAINER="${DB_CONTAINER:-auth-db}"
GATEWAY="${GATEWAY:-http://localhost:8080}"
USERNAME="test.transfer"
PASSWORD='TestTransfer123!'

echo "== 0. Structure reelle de la table (les noms de colonnes viennent d'Hibernate) =="
docker exec -i "$DB_CONTAINER" psql -U auth -d auth -c '\d app_user' || exit 1

echo
echo "== 1. Insertion =="
docker exec -i "$DB_CONTAINER" psql -U auth -d auth -v ON_ERROR_STOP=1 \
  < "$(dirname "$0")/create-test-user.sql" || exit 1

echo
echo "== 2. Test de connexion via l'endpoint utilise par le frontend =="
RESP="$(curl -s -w $'\n%{http_code}' -X POST "${GATEWAY}/auth/login" \
        -H 'Content-Type: application/json' \
        -d "{\"username\":\"${USERNAME}\",\"password\":\"${PASSWORD}\"}")"
CODE="${RESP##*$'\n'}"; BODY="${RESP%$'\n'*}"
echo "HTTP ${CODE}"
echo "${BODY}"

if [ "$CODE" != "200" ]; then
  echo
  echo "ECHEC de la connexion. Pistes :"
  echo "  - auth-service met en cache ? redemarrez-le :  docker compose restart auth-service"
  echo "  - le hachage n'a pas ete insere tel quel (guillemets du shell) : verifiez la longueur = 60"
  exit 1
fi

echo
echo "== 3. Contenu du JWT (entete et charge utile, signature non verifiee ici) =="
TOKEN="$(sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p' <<<"$BODY")"
for part in 1 2; do
  seg="$(cut -d. -f${part} <<<"$TOKEN")"
  pad=$(( (4 - ${#seg} % 4) % 4 )); seg="${seg}$(printf '=%.0s' $(seq 1 $pad))"
  printf '%s\n' "$seg" | tr '_-' '/+' | base64 -d 2>/dev/null; echo
done
