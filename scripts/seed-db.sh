#!/bin/sh
# Peuple les 5 bases avec 30 utilisateurs de test + comptes + virements + cartes + prets,
# pour avoir un jeu de donnees complet permettant de tester toute l'application.
# S'execute automatiquement au demarrage via le service "db-seed" de docker-compose.yml.
# Idempotent : ne fait rien si les utilisateurs de test existent deja.
set -e

AUTH_HOST=auth-db; AUTH_USER=auth; AUTH_DB=auth
ACCOUNTS_HOST=accounts-db; ACCOUNTS_USER=accounts; ACCOUNTS_DB=accounts
PAYMENTS_HOST=payments-db; PAYMENTS_USER=payments; PAYMENTS_DB=payments
CARDS_HOST=cards-db; CARDS_USER=cards; CARDS_DB=cards
LOANS_HOST=loans-db; LOANS_USER=loans; LOANS_DB=loans

# Hash BCrypt precalcule pour le mot de passe "Test1234!" (identique pour les 30 comptes de test)
PASSWORD_HASH='$2b$10$uxvTek59LZGvM4KebbCSXO6zJ2mSWnrsp/IDTGJ2V1odoEyrl9/L2'

wait_for_table() {
  host=$1; user=$2; db=$3; table=$4
  echo "[db-seed] attente de la table '$table' sur $db..."
  until PGPASSWORD="$user" psql -h "$host" -U "$user" -d "$db" -tAc "SELECT to_regclass('$table')" 2>/dev/null | grep -q "^$table\$"; do
    sleep 3
  done
}

wait_for_table "$AUTH_HOST" "$AUTH_USER" "$AUTH_DB" "app_user"
wait_for_table "$ACCOUNTS_HOST" "$ACCOUNTS_USER" "$ACCOUNTS_DB" "account"
wait_for_table "$PAYMENTS_HOST" "$PAYMENTS_USER" "$PAYMENTS_DB" "payment"
wait_for_table "$PAYMENTS_HOST" "$PAYMENTS_USER" "$PAYMENTS_DB" "beneficiary"
wait_for_table "$CARDS_HOST" "$CARDS_USER" "$CARDS_DB" "card"
wait_for_table "$LOANS_HOST" "$LOANS_USER" "$LOANS_DB" "loan"

ALREADY=$(PGPASSWORD="$AUTH_USER" psql -h "$AUTH_HOST" -U "$AUTH_USER" -d "$AUTH_DB" -tAc "SELECT count(*) FROM app_user WHERE username='testuser01'")
if [ "$ALREADY" != "0" ]; then
  echo "[db-seed] deja seede (testuser01 existe) -- rien a faire."
  exit 0
fi

echo "[db-seed] creation de 30 utilisateurs + comptes + cartes + prets..."

ACC_IDS_FILE=/tmp/account_ids.txt
: > "$ACC_IDS_FILE"

i=1
while [ "$i" -le 30 ]; do
  num=$(printf '%02d' "$i")
  username="testuser${num}"
  iban="FR7630006$(printf '%018d' "$i")"
  balance=$(awk -v i="$i" 'BEGIN{printf "%.2f", 1000 + i*137.5}')

  PGPASSWORD="$AUTH_USER" psql -h "$AUTH_HOST" -U "$AUTH_USER" -d "$AUTH_DB" -v ON_ERROR_STOP=1 -c \
    "INSERT INTO app_user (username, password_hash, roles) VALUES ('${username}', '${PASSWORD_HASH}', 'ROLE_USER');"

  account_id=$(PGPASSWORD="$ACCOUNTS_USER" psql -h "$ACCOUNTS_HOST" -U "$ACCOUNTS_USER" -d "$ACCOUNTS_DB" -tAq -v ON_ERROR_STOP=1 -c \
    "INSERT INTO account (iban, balance, owner_username) VALUES ('${iban}', ${balance}, '${username}') RETURNING id;")

  echo "${username} ${account_id}" >> "$ACC_IDS_FILE"

  card_num=$(printf '**** **** **** %04d' "$((1000 + i))")
  daily_limit=$(awk -v i="$i" 'BEGIN{printf "%.2f", 500 + i*10}')
  card_status="ACTIVE"
  if [ $((i % 6)) -eq 0 ]; then card_status="BLOCKED"; fi
  PGPASSWORD="$CARDS_USER" psql -h "$CARDS_HOST" -U "$CARDS_USER" -d "$CARDS_DB" -v ON_ERROR_STOP=1 -c \
    "INSERT INTO card (account_id, masked_number, daily_limit, status) VALUES (${account_id}, '${card_num}', ${daily_limit}, '${card_status}');"

  # 3 profils de pret en rotation -- mensualites precalculees avec la formule exacte de LoanCalculator.java
  case $(( i % 3 )) in
    0) principal=5000;  rate=5;   term=12; payment=428.04 ;;
    1) principal=10000; rate=4.5; term=24; payment=436.48 ;;
    *) principal=20000; rate=6;   term=36; payment=608.44 ;;
  esac
  PGPASSWORD="$LOANS_USER" psql -h "$LOANS_HOST" -U "$LOANS_USER" -d "$LOANS_DB" -v ON_ERROR_STOP=1 -c \
    "INSERT INTO loan (account_id, principal, annual_interest_rate, term_months, monthly_payment) VALUES (${account_id}, ${principal}, ${rate}, ${term}, ${payment});"

  i=$((i+1))
done

echo "[db-seed] 30 utilisateurs/comptes/cartes/prets crees. Creation des virements + beneficiaires (anneau : chacun paie le suivant)..."

i=1
while [ "$i" -le 30 ]; do
  next=$((i % 30 + 1))
  from_id=$(sed -n "${i}p" "$ACC_IDS_FILE" | awk '{print $2}')
  from_user=$(sed -n "${i}p" "$ACC_IDS_FILE" | awk '{print $1}')
  to_id=$(sed -n "${next}p" "$ACC_IDS_FILE" | awk '{print $2}')
  next_num=$(printf '%02d' "$next")
  to_iban="FR7630006$(printf '%018d' "$next")"
  amount=$(awk -v i="$i" 'BEGIN{printf "%.2f", 50 + i*3.25}')

  PGPASSWORD="$PAYMENTS_USER" psql -h "$PAYMENTS_HOST" -U "$PAYMENTS_USER" -d "$PAYMENTS_DB" -v ON_ERROR_STOP=1 -c \
    "INSERT INTO beneficiary (owner_username, label, iban, account_id) VALUES ('${from_user}', 'testuser${next_num}', '${to_iban}', ${to_id});"

  PGPASSWORD="$PAYMENTS_USER" psql -h "$PAYMENTS_HOST" -U "$PAYMENTS_USER" -d "$PAYMENTS_DB" -v ON_ERROR_STOP=1 -c \
    "INSERT INTO payment (from_account_id, to_account_id, amount, status) VALUES (${from_id}, ${to_id}, ${amount}, 'SENT');"

  # applique le debit/credit correspondant (normalement fait par accounts-service via l'evenement RabbitMQ payment.created)
  PGPASSWORD="$ACCOUNTS_USER" psql -h "$ACCOUNTS_HOST" -U "$ACCOUNTS_USER" -d "$ACCOUNTS_DB" -v ON_ERROR_STOP=1 -c \
    "UPDATE account SET balance = balance - ${amount} WHERE id = ${from_id}; UPDATE account SET balance = balance + ${amount} WHERE id = ${to_id};"

  i=$((i+1))
done

echo "[db-seed] termine : 30 utilisateurs (mot de passe 'Test1234!'), 30 comptes, 30 cartes, 30 prets, 30 virements, 30 beneficiaires."
