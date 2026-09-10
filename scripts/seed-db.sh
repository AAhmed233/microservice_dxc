#!/usr/bin/env bash
# =============================================================================
#  seed-db.sh — jeu de donnees de demonstration pour la stack bancaire
# =============================================================================
#  PRINCIPE : tout passe par les API REST via la gateway HAProxy.
#  Aucun INSERT SQL direct. Consequences voulues :
#    - le hash du mot de passe est produit par BCryptPasswordEncoder de l'application
#      (garanti compatible avec POST /auth/login) ;
#    - les numeros de carte sont generes par CardNumberGenerator ;
#    - les mensualites de pret sont calculees par LoanCalculator ;
#    - toutes les regles de securite et de validation s'appliquent normalement.
#
#  IDEMPOTENT : relancable sans creer de doublon.
#  Aucune table n'est creee, aucun schema n'est modifie.
#
#  Usage :
#     bash scripts/seed-db.sh
#     DEBUG=1 bash scripts/seed-db.sh          # trace : methode, URL, code HTTP, corps
#     GATEWAY=http://localhost:8080 bash scripts/seed-db.sh
#     ADMIN_USER=admin ADMIN_PASS=admin1234 bash scripts/seed-db.sh
# =============================================================================
set -uo pipefail

GATEWAY="${GATEWAY:-http://localhost:8080}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin1234}"
DEBUG="${DEBUG:-0}"

# --- Variables globales renseignees par api(). Initialisees pour `set -u`. ----
# CORRECTIF : api() n'ecrit PLUS sur stdout et n'est PLUS appelee dans un $( ).
# Une substitution de commande cree un sous-shell : les variables qu'on y affecte
# sont perdues au retour, d'ou le "HTTP_CODE: unbound variable" de la version
# precedente. api() renseigne donc deux globales, dans le shell courant.
HTTP_CODE="000"
API_BODY=""

created=0; skipped=0; failed=0
say()  { printf '%s\n' "$*"; }
ok()   { printf '  [CREE]   %s\n' "$*"; created=$((created+1)); }
skip() { printf '  [EXISTE] %s\n' "$*"; skipped=$((skipped+1)); }
err()  { printf '  [ECHEC]  %s\n' "$*" >&2; failed=$((failed+1)); }
dbg()  { [ "$DEBUG" = "1" ] && printf '    . %s\n' "$*" >&2; return 0; }

# Masque tout secret avant affichage en mode debug.
mask() {
  sed -e 's/"password":"[^"]*"/"password":"***"/g' \
      -e 's/"accessToken":"[^"]*"/"accessToken":"***"/g' \
      -e 's/Bearer [A-Za-z0-9._-]*/Bearer ***/g' <<<"${1:-}"
}

# --- extracteurs JSON, sans dependance a jq ---------------------------------
# Tolerants aux espaces : "cle":"valeur" comme "cle" : "valeur".
json_str() {
  grep -oE "\"$2\"[[:space:]]*:[[:space:]]*\"[^\"]*\"" <<<"${1:-}" | head -1 \
    | sed -E 's/.*:[[:space:]]*"//; s/"$//'
}
json_num() {
  grep -oE "\"$2\"[[:space:]]*:[[:space:]]*-?[0-9]+(\.[0-9]+)?" <<<"${1:-}" | head -1 \
    | sed -E 's/.*:[[:space:]]*//'
}
# Cherche un couple cle/valeur textuel, en tolerant les espaces.
# Echappe TOUS les metacaracteres ERE — indispensable pour les libelles du type
# "Youssef Alami (frere)" : sans cela, les parentheses formaient un groupe regex.
ere_escape() { sed 's#[][(){}.*+?^$|\\]#\\&#g' <<<"${1:-}"; }
json_has_str() { grep -qE "\"$2\"[[:space:]]*:[[:space:]]*\"$(ere_escape "$3")\"" <<<"${1:-}"; }

# =============================================================================
#  api METHOD PATH [TOKEN] [BODY]
#     -> renseigne les globales HTTP_CODE et API_BODY
#     -> ne renvoie RIEN sur stdout : ne jamais l'appeler dans $( )
#     -> code de retour 0 si 2xx, 1 sinon
# =============================================================================
api() {
  local method="$1" path="$2" token="${3:-}" body="${4:-}" raw
  local -a args=(-s -S -w $'\n%{http_code}' -X "$method" "$GATEWAY$path"
                 -H 'Content-Type: application/json' --max-time 30)
  [ -n "$token" ] && args+=(-H "Authorization: Bearer $token")
  [ -n "$body" ]  && args+=(-d "$body")

  HTTP_CODE="000"; API_BODY=""
  raw=$(curl "${args[@]}" 2>/dev/null) || {
    dbg "$method $GATEWAY$path -> curl a echoue (reseau / gateway injoignable)"
    return 1
  }
  HTTP_CODE="${raw##*$'\n'}"
  API_BODY="${raw%$'\n'*}"
  [ -z "$HTTP_CODE" ] && HTTP_CODE="000"

  dbg "$method $GATEWAY$path -> HTTP $HTTP_CODE"
  [ -n "$body" ] && dbg "  corps envoye : $(mask "$body")"

  case "$HTTP_CODE" in
    2*) return 0 ;;
    *)  dbg "  reponse : $(mask "$API_BODY" | head -c 400)"; return 1 ;;
  esac
}

# api_fail_detail "contexte" -> message d'erreur lisible avec code et corps
api_fail_detail() {
  local body_snippet
  body_snippet=$(mask "$API_BODY" | tr -d '\n' | head -c 200)
  if [ "$HTTP_CODE" = "000" ]; then
    printf '%s : gateway injoignable ou timeout' "$1"
  elif [ -n "$body_snippet" ]; then
    printf '%s (HTTP %s) : %s' "$1" "$HTTP_CODE" "$body_snippet"
  else
    printf '%s (HTTP %s)' "$1" "$HTTP_CODE"
  fi
}

# =============================================================================
#  login USER PASS -> renseigne LOGIN_TOKEN ("" si echec). Pas de sous-shell.
# =============================================================================
LOGIN_TOKEN=""
login() {
  LOGIN_TOKEN=""
  if api POST /auth/login "" "{\"username\":\"$1\",\"password\":\"$2\"}"; then
    LOGIN_TOKEN=$(json_str "$API_BODY" accessToken)
    [ -z "$LOGIN_TOKEN" ] && dbg "login $1 : HTTP 200 mais aucun champ accessToken"
  fi
}

# =============================================================================
say "== Attente de la gateway ($GATEWAY) =="
gateway_ready=0
for i in $(seq 1 60); do
  if api GET /auth/.well-known/jwks.json; then gateway_ready=1; say "  gateway prete."; break; fi
  sleep 2
done
[ "$gateway_ready" = "0" ] && { err "$(api_fail_detail 'gateway injoignable apres 120 s')"; exit 1; }

# --- 1. UTILISATEURS -------------------------------------------------------
# RegisterRequest ne contient QUE (username, password) : le modele n'a ni nom,
# ni telephone, ni email. Le nom complet est documente dans TEST-DATA.md.
say ""
say "== 1. Utilisateurs =="
USERS="
malak.drissi|Malak12345!
youssef.alami|Test12345!
sara.bennani|Test12345!
omar.idrissi|Test12345!
fatima.zahra|Test12345!
karim.tazi|Test12345!
nadia.chraibi|Test12345!
hamza.berrada|Test12345!
imane.fassi|Test12345!
reda.mansouri|Test12345!
marjane.sa|Test12345!
carrefour.maroc|Test12345!
orange.maroc|Test12345!
"
while IFS='|' read -r u p; do
  [ -z "$u" ] && continue
  login "$u" "$p"
  if [ -n "$LOGIN_TOKEN" ]; then skip "utilisateur $u"; continue; fi
  if api POST /auth/register "" "{\"username\":\"$u\",\"password\":\"$p\"}"; then
    ok "utilisateur $u"
  else
    # 400/409 = deja present selon l'implementation : on revalide par un login.
    login "$u" "$p"
    if [ -n "$LOGIN_TOKEN" ]; then skip "utilisateur $u"
    else err "$(api_fail_detail "utilisateur $u")"; fi
  fi
done <<<"$USERS"

# --- 2. TOKEN ADMIN --------------------------------------------------------
say ""
say "== 2. Connexion administrateur =="
login "$ADMIN_USER" "$ADMIN_PASS"
ADMIN_TOKEN="$LOGIN_TOKEN"
if [ -z "$ADMIN_TOKEN" ]; then
  err "$(api_fail_detail "connexion admin ($ADMIN_USER)")"
  say ""
  say "  Pistes :"
  say "    - HTTP 401 : mot de passe incorrect. Verifier ADMIN_PASS (defaut : admin1234)."
  say "    - HTTP 000 : gateway injoignable."
  say "    - Relancer avec DEBUG=1 pour voir la reponse complete."
  say "    - Verifier l'utilisateur :"
  say "        docker compose exec auth-db psql -U auth -d auth -c \\"
  say "          \"SELECT id, username, roles FROM app_user;\""
  exit 1
fi
say "  token admin obtenu (${#ADMIN_TOKEN} caracteres)."

# --- 3. COMPTES ------------------------------------------------------------
# Account = { iban, balance, ownerUsername }. Le modele n'a NI type de compte,
# NI devise. La distinction courant/epargne est une CONVENTION (voir TEST-DATA.md).
say ""
say "== 3. Comptes bancaires =="
ACCOUNTS="
malak.drissi|FR7630001007941000000000101|12500.00
malak.drissi|FR7630001007941000000000102|45000.00
malak.drissi|FR7630001007941000000000103|3200.50
youssef.alami|FR7630001007941000000000201|8400.00
youssef.alami|FR7630001007941000000000202|22000.00
sara.bennani|FR7630001007941000000000301|15750.25
sara.bennani|FR7630001007941000000000302|60000.00
omar.idrissi|FR7630001007941000000000401|3100.00
omar.idrissi|FR7630001007941000000000402|12000.00
fatima.zahra|FR7630001007941000000000501|9800.75
fatima.zahra|FR7630001007941000000000502|31000.00
karim.tazi|FR7630001007941000000000601|540.00
karim.tazi|FR7630001007941000000000602|18500.00
nadia.chraibi|FR7630001007941000000000701|27300.00
nadia.chraibi|FR7630001007941000000000702|75000.00
hamza.berrada|FR7630001007941000000000801|1250.00
hamza.berrada|FR7630001007941000000000802|6400.00
imane.fassi|FR7630001007941000000000901|19900.00
imane.fassi|FR7630001007941000000000902|52000.00
reda.mansouri|FR7630001007941000000001001|760.40
reda.mansouri|FR7630001007941000000001002|14300.00
marjane.sa|FR7630001007941000000009001|980000.00
carrefour.maroc|FR7630001007941000000009002|1250000.00
orange.maroc|FR7630001007941000000009003|640000.00
"
while IFS='|' read -r owner iban bal; do
  [ -z "$owner" ] && continue
  if api GET "/accounts/by-iban?iban=$iban" "$ADMIN_TOKEN"; then
    skip "compte $iban ($owner)"; continue
  fi
  if api POST /accounts "$ADMIN_TOKEN" \
       "{\"iban\":\"$iban\",\"balance\":$bal,\"ownerUsername\":\"$owner\"}"; then
    ok "compte $iban ($owner) = $bal"
  else
    err "$(api_fail_detail "compte $iban")"
  fi
done <<<"$ACCOUNTS"

# resout un IBAN -> accountId (renseigne ACC_ID)
ACC_ID=""
acc_id() {
  ACC_ID=""
  api GET "/accounts/by-iban?iban=$1" "$ADMIN_TOKEN" && ACC_ID=$(json_num "$API_BODY" id)
}

# --- 4. CARTES -------------------------------------------------------------
# CardRequest = { accountId, dailyLimit }. maskedNumber genere par CardNumberGenerator.
# Le modele n'a NI type (VISA/Mastercard) NI date d'expiration.
say ""
say "== 4. Cartes bancaires =="
CARDS="
FR7630001007941000000000101|2000.00
FR7630001007941000000000103|1000.00
FR7630001007941000000000201|1500.00
FR7630001007941000000000301|3000.00
FR7630001007941000000000401|800.00
FR7630001007941000000000501|1200.00
FR7630001007941000000000601|500.00
FR7630001007941000000000701|5000.00
FR7630001007941000000000801|600.00
FR7630001007941000000000901|2500.00
FR7630001007941000000001001|700.00
"
while IFS='|' read -r iban limit; do
  [ -z "$iban" ] && continue
  acc_id "$iban"
  [ -z "$ACC_ID" ] && { err "carte : compte $iban introuvable"; continue; }
  if api GET "/cards?accountId=$ACC_ID" "$ADMIN_TOKEN" && grep -q '"id"' <<<"$API_BODY"; then
    skip "carte du compte $ACC_ID"; continue
  fi
  if api POST /cards "$ADMIN_TOKEN" "{\"accountId\":$ACC_ID,\"dailyLimit\":$limit}"; then
    ok "carte compte $ACC_ID (plafond $limit)"
  else
    err "$(api_fail_detail "carte compte $ACC_ID")"
  fi
done <<<"$CARDS"

# --- 5. PRETS --------------------------------------------------------------
# LoanRequest = { accountId, principal, annualInterestRate, termMonths }.
# monthlyPayment est CALCULE par LoanCalculator. Ni type de pret, ni statut.
say ""
say "== 5. Prets =="
LOANS="
FR7630001007941000000000102|350000.00|4.5|240
FR7630001007941000000000101|50000.00|6.9|48
FR7630001007941000000000302|600000.00|4.2|300
FR7630001007941000000000401|25000.00|7.5|36
FR7630001007941000000000702|450000.00|4.8|180
FR7630001007941000000000902|80000.00|6.2|60
"
while IFS='|' read -r iban principal rate months; do
  [ -z "$iban" ] && continue
  acc_id "$iban"
  [ -z "$ACC_ID" ] && { err "pret : compte $iban introuvable"; continue; }
  if api GET "/loans?accountId=$ACC_ID" "$ADMIN_TOKEN" && grep -q '"id"' <<<"$API_BODY"; then
    skip "pret du compte $ACC_ID"; continue
  fi
  if api POST /loans "$ADMIN_TOKEN" \
       "{\"accountId\":$ACC_ID,\"principal\":$principal,\"annualInterestRate\":$rate,\"termMonths\":$months}"; then
    ok "pret compte $ACC_ID ($principal sur $months mois)"
  else
    err "$(api_fail_detail "pret compte $ACC_ID")"
  fi
done <<<"$LOANS"

# --- 6. BENEFICIAIRES + VIREMENTS -----------------------------------------
# BeneficiaryRequest = { label, iban } : l'IBAN doit correspondre a un compte REEL
# (payments-service resout accountId via accounts-service). C'est pourquoi les
# enseignes ont elles aussi un compte.
# Payment = { fromAccountId, toAccountId, amount, status } : ni date, ni libelle.
# Le sens d'une operation est donc porte par le LABEL DU BENEFICIAIRE.
say ""
say "== 6. Beneficiaires et virements =="
SEED_TX="
malak.drissi|Malak12345!|FR7630001007941000000000101|Marjane:FR7630001007941000000009001:340.50;Carrefour Maroc:FR7630001007941000000009002:820.00;Orange Maroc:FR7630001007941000000009003:199.00;Youssef Alami (frere):FR7630001007941000000000201:1500.00
youssef.alami|Test12345!|FR7630001007941000000000201|Marjane:FR7630001007941000000009001:210.00;Orange Maroc:FR7630001007941000000009003:149.00;Malak Drissi (soeur):FR7630001007941000000000101:600.00
sara.bennani|Test12345!|FR7630001007941000000000301|Carrefour Maroc:FR7630001007941000000009002:455.75;Marjane:FR7630001007941000000009001:120.00
omar.idrissi|Test12345!|FR7630001007941000000000401|Orange Maroc:FR7630001007941000000009003:99.00;Marjane:FR7630001007941000000009001:275.30
fatima.zahra|Test12345!|FR7630001007941000000000501|Carrefour Maroc:FR7630001007941000000009002:610.00
karim.tazi|Test12345!|FR7630001007941000000000601|Marjane:FR7630001007941000000009001:88.90
nadia.chraibi|Test12345!|FR7630001007941000000000701|Carrefour Maroc:FR7630001007941000000009002:1240.00;Orange Maroc:FR7630001007941000000009003:249.00
hamza.berrada|Test12345!|FR7630001007941000000000801|Marjane:FR7630001007941000000009001:145.60
imane.fassi|Test12345!|FR7630001007941000000000901|Carrefour Maroc:FR7630001007941000000009002:530.00;Marjane:FR7630001007941000000009001:310.00
reda.mansouri|Test12345!|FR7630001007941000000001001|Orange Maroc:FR7630001007941000000009003:129.00
"
while IFS='|' read -r user pass src_iban txs; do
  [ -z "$user" ] && continue
  login "$user" "$pass"
  utok="$LOGIN_TOKEN"
  [ -z "$utok" ] && { err "$(api_fail_detail "connexion $user")"; continue; }

  acc_id "$src_iban"; src_id="$ACC_ID"
  [ -z "$src_id" ] && { err "$user : compte source $src_iban introuvable"; continue; }

  api GET /beneficiaries "$utok"; existing_ben="$API_BODY"
  api GET /payments      "$utok"; existing_pay="$API_BODY"

  IFS=';' read -ra items <<<"$txs"
  for it in "${items[@]}"; do
    label="${it%%:*}"; rest="${it#*:}"; b_iban="${rest%%:*}"; amount="${rest##*:}"

    # -- beneficiaire (idempotent sur le label)
    if json_has_str "$existing_ben" label "$label"; then
      skip "beneficiaire $label ($user)"
    else
      if api POST /beneficiaries "$utok" "{\"label\":\"$label\",\"iban\":\"$b_iban\"}"; then
        ok "beneficiaire $label ($user)"
        api GET /beneficiaries "$utok"; existing_ben="$API_BODY"
      else
        err "$(api_fail_detail "beneficiaire $label ($user)")"; continue
      fi
    fi

    # -- identifiant du beneficiaire : un objet JSON par ligne, puis le label exact
    b_id=$(printf '%s' "$existing_ben" | tr '}' '\n' \
           | grep -E "\"label\"[[:space:]]*:[[:space:]]*\"$(ere_escape "$label")\"" \
           | grep -oE '"id"[[:space:]]*:[[:space:]]*[0-9]+' | head -1 | sed -E 's/.*:[[:space:]]*//')
    [ -z "$b_id" ] && { err "id du beneficiaire $label introuvable"; continue; }

    # -- virement (idempotent : couple compte destinataire + montant)
    acc_id "$b_iban"; dst_id="$ACC_ID"
    # Comparaison NUMERIQUE du montant : l'API renvoie 340.5 la ou le seed envoie 340.50.
    # Une comparaison textuelle recreerait le virement a chaque execution.
    already="no"
    if [ -n "$dst_id" ]; then
      already=$(printf '%s' "$existing_pay" | tr '}' '\n' \
        | grep -E "\"toAccountId\"[[:space:]]*:[[:space:]]*${dst_id}([,[:space:]]|$)" \
        | grep -oE '"amount"[[:space:]]*:[[:space:]]*-?[0-9]+(\.[0-9]+)?' \
        | sed -E 's/.*:[[:space:]]*//' \
        | awk -v t="$amount" '{ d = $1 - t; if (d < 0) d = -d; if (d < 0.005) f = 1 } END { print (f ? "yes" : "no") }')
    fi
    if [ "$already" = "yes" ]; then
      skip "virement $amount vers $label ($user)"
    else
      if api POST /payments "$utok" \
           "{\"fromAccountId\":$src_id,\"beneficiaryId\":$b_id,\"amount\":$amount}"; then
        ok "virement $amount -> $label ($user)"
        api GET /payments "$utok"; existing_pay="$API_BODY"
      else
        err "$(api_fail_detail "virement vers $label ($user)")"
      fi
    fi
  done
done <<<"$SEED_TX"

# =============================================================================
say ""
say "==============================================="
say " Seed termine :  $created cree(s)  |  $skipped existant(s)  |  $failed echec(s)"
say "==============================================="
say ""
say " Compte de test principal :  malak.drissi  /  Malak12345!"
say " Obtenir un JWT :"
say "   curl -s -X POST $GATEWAY/auth/login -H 'Content-Type: application/json' \\"
say "        -d '{\"username\":\"malak.drissi\",\"password\":\"Malak12345!\"}'"
say ""
[ "$failed" -gt 0 ] && exit 1
exit 0
