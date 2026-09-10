#!/usr/bin/env bash
# =============================================================================
# Cree UN utilisateur de test isole, pour valider le parcours de virement
# (chatbot -> Agent 4 -> email de validation -> Agent 5 -> execution).
#
# PRINCIPE : tout passe par les API REST existantes. Aucune ecriture SQL directe.
#   - le hachage BCrypt est fait par auth-service,
#   - le JWT est emis par auth-service,
#   - les regles metier (propriete du compte, beneficiaire) sont appliquees
#     par accounts-service et payments-service.
# Ecrire l'utilisateur en SQL produirait un mot de passe non hache, donc
# inutilisable a la connexion.
#
# IDEMPOTENT : relancable sans rien dupliquer ni ecraser.
# NE TOUCHE A AUCUN utilisateur existant.
#
#   Usage :  bash scripts/create-test-user.sh
#            GATEWAY=http://localhost:8080 ADMIN_USER=admin ADMIN_PASS=admin1234 \
#              bash scripts/create-test-user.sh
# =============================================================================
set -u

GATEWAY="${GATEWAY:-http://localhost:8080}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin1234}"

# --- Identite de test --------------------------------------------------------
TEST_USER="${TEST_USER:-test.transfer}"
TEST_PASS="${TEST_PASS:-TestTransfer123!}"
TEST_IBAN="${TEST_IBAN:-FR7630001007941000000009901}"
TEST_BALANCE="${TEST_BALANCE:-25000.00}"

# --- Beneficiaire : le compte principal de malak.drissi ----------------------
BENEF_LABEL="${BENEF_LABEL:-Malak Drissi}"
BENEF_IBAN="${BENEF_IBAN:-FR7630001007941000000000101}"

say(){ printf '%s\n' "$*"; }
die(){ printf 'ERREUR: %s\n' "$*" >&2; exit 1; }

# --- Appel HTTP : ecrit dans des GLOBALES, jamais dans $( ) -------------------
# (une fonction appelee dans $( ) tourne dans un sous-shell : les variables
#  qu'elle affecte y sont perdues -- bug rencontre sur seed-db.sh)
HTTP_CODE="000"; API_BODY=""
api(){                                   # api METHODE CHEMIN TOKEN [CORPS]
  local method="$1" path="$2" token="${3:-}" body="${4:-}" raw
  local -a args=(-sS -o - -w $'\n%{http_code}' -X "$method" "${GATEWAY}${path}")
  [ -n "$token" ] && args+=(-H "Authorization: Bearer ${token}")
  if [ -n "$body" ]; then args+=(-H "Content-Type: application/json" -d "$body"); fi
  raw="$(curl "${args[@]}" 2>/dev/null)" || { HTTP_CODE="000"; API_BODY=""; return 1; }
  HTTP_CODE="${raw##*$'\n'}"; API_BODY="${raw%$'\n'*}"
  [ "$HTTP_CODE" -ge 200 ] 2>/dev/null && [ "$HTTP_CODE" -lt 300 ]
}

json_str(){ sed -n "s/.*\"$2\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" <<<"$1" | head -1; }
json_num(){ sed -n "s/.*\"$2\"[[:space:]]*:[[:space:]]*\([0-9.]*\).*/\1/p" <<<"$1" | head -1; }

LOGIN_TOKEN=""
login(){ LOGIN_TOKEN=""
  if api POST /auth/login "" "{\"username\":\"$1\",\"password\":\"$2\"}"; then
    LOGIN_TOKEN="$(json_str "$API_BODY" accessToken)"
  fi
  [ -n "$LOGIN_TOKEN" ]
}

say "== 1. Disponibilite de la passerelle =="
api GET /auth/.well-known/jwks.json "" "" \
  || die "passerelle injoignable sur ${GATEWAY} (docker compose up -d ?)"
say "   OK ${GATEWAY}"

say "== 2. Connexion administrateur =="
login "$ADMIN_USER" "$ADMIN_PASS" || die "connexion admin refusee (ADMIN_USER/ADMIN_PASS)"
ADMIN_TOKEN="$LOGIN_TOKEN"
say "   OK"

say "== 3. Utilisateur de test =="
# 409 = deja present : c'est un succes pour un script idempotent.
if api POST /auth/register "" "{\"username\":\"$TEST_USER\",\"password\":\"$TEST_PASS\"}"; then
  say "   cree      : $TEST_USER"
elif [ "$HTTP_CODE" = "409" ]; then
  say "   existe    : $TEST_USER (inchange)"
else
  die "creation impossible (HTTP $HTTP_CODE) : $API_BODY"
fi

login "$TEST_USER" "$TEST_PASS" || die "connexion du compte de test refusee"
USER_TOKEN="$LOGIN_TOKEN"
say "   connexion : OK"

say "== 4. Compte bancaire de test =="
ACCOUNT_ID=""
if api GET "/accounts/by-iban?iban=${TEST_IBAN}" "$ADMIN_TOKEN"; then
  ACCOUNT_ID="$(json_num "$API_BODY" id)"
  say "   existe    : ${TEST_IBAN} (id ${ACCOUNT_ID})"
else
  api POST /accounts "$ADMIN_TOKEN" \
    "{\"iban\":\"$TEST_IBAN\",\"balance\":$TEST_BALANCE,\"ownerUsername\":\"$TEST_USER\"}" \
    || die "creation du compte impossible (HTTP $HTTP_CODE) : $API_BODY"
  ACCOUNT_ID="$(json_num "$API_BODY" id)"
  say "   cree      : ${TEST_IBAN} (id ${ACCOUNT_ID}) solde ${TEST_BALANCE}"
fi
[ -n "$ACCOUNT_ID" ] || die "identifiant de compte introuvable"

say "== 5. Beneficiaire (compte destinataire) =="
api GET "/accounts/by-iban?iban=${BENEF_IBAN}" "$ADMIN_TOKEN" \
  || die "le compte destinataire ${BENEF_IBAN} n'existe pas -- lancez d'abord: bash scripts/seed-db.sh"

BENEF_ID=""
if api GET /beneficiaries "$USER_TOKEN"; then
  BENEF_ID="$(sed -n "s/.*{\"id\":\([0-9]*\)[^}]*\"iban\":\"${BENEF_IBAN}\".*/\1/p" <<<"$API_BODY" | head -1)"
fi
if [ -n "$BENEF_ID" ]; then
  say "   existe    : ${BENEF_LABEL} (id ${BENEF_ID})"
else
  api POST /beneficiaries "$USER_TOKEN" \
    "{\"label\":\"$BENEF_LABEL\",\"iban\":\"$BENEF_IBAN\"}" \
    || die "creation du beneficiaire impossible (HTTP $HTTP_CODE) : $API_BODY"
  BENEF_ID="$(json_num "$API_BODY" id)"
  say "   cree      : ${BENEF_LABEL} (id ${BENEF_ID})"
fi

say "== 6. Verifications =="
api GET /accounts "$USER_TOKEN" || die "lecture des comptes impossible"
BALANCE="$(json_num "$API_BODY" balance)"
say "   /accounts       : solde lu = ${BALANCE}"
api GET /beneficiaries "$USER_TOKEN" || die "lecture des beneficiaires impossible"
say "   /beneficiaries  : OK"
api GET /payments "$USER_TOKEN" || die "lecture des paiements impossible"
say "   /payments       : OK (le compte peut emettre un virement)"

cat <<EOT

=============================================================
 COMPTE DE TEST PRET
=============================================================
 Nom d'utilisateur : ${TEST_USER}
 Mot de passe      : ${TEST_PASS}
 Identifiant compte: ${ACCOUNT_ID}
 IBAN              : ${TEST_IBAN}
 Solde             : ${BALANCE}
 Beneficiaire      : ${BENEF_LABEL} (id ${BENEF_ID}) -> ${BENEF_IBAN}

 Test manuel du virement, hors chatbot :
   curl -X POST ${GATEWAY}/payments \\
     -H "Authorization: Bearer \$(curl -s -X POST ${GATEWAY}/auth/login \\
        -H 'Content-Type: application/json' \\
        -d '{"username":"${TEST_USER}","password":"${TEST_PASS}"}' \\
        | sed -n 's/.*"accessToken":"\\([^"]*\\)".*/\\1/p')" \\
     -H 'Content-Type: application/json' \\
     -d '{"fromAccountId":${ACCOUNT_ID},"beneficiaryId":${BENEF_ID},"amount":100.00}'
=============================================================
EOT
