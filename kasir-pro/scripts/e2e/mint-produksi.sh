#!/usr/bin/env bash
# Mint ulang sesi manager & kasir tenant demo di produksi, lalu simpan sebagai
# file token lokal (jangan di-commit). Token KADAI hanya berlaku 2 jam dan mati
# bila baris user berubah — panggil skrip ini sebelum tiap batch e2e.
#
# Kebutuhan: set KADAI_SSH_HOST dan KADAI_APP_CONTAINER secara eksplisit via env.
#
# Pemakaian:
#   KADAI_SSH_HOST=user@host KADAI_APP_CONTAINER=kadai-app-1 \
#     bash scripts/e2e/mint-produksi.sh manager.resto@kadai.asia kasir.resto@kadai.asia
#   export KADAI_TOKEN_MANAGER=$(cat scripts/e2e/.token-manager.txt)
#   export KADAI_TOKEN_KASIR=$(cat scripts/e2e/.token-kasir.txt)
set -euo pipefail
umask 077

HOST="${KADAI_SSH_HOST:?Set KADAI_SSH_HOST (mis. user@host)}"
CONTAINER="${KADAI_APP_CONTAINER:?Set KADAI_APP_CONTAINER (nama container app)}"
DIR="$(cd "$(dirname "$0")" && pwd)"

if [ "$#" -lt 2 ]; then
  echo "pemakaian: $0 <email-manager> <email-kasir>"
  exit 2
fi

cleanup() {
  ssh "$HOST" "rm -f /tmp/mint-sesi.mjs /tmp/tok-manager.txt /tmp/tok-kasir.txt && docker exec $CONTAINER rm -f /tmp/mint-sesi.mjs" >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Salin sementara ke /tmp container (bukan ke image /app) lalu hapus setelah selesai.
scp -q "$DIR/mint-sesi.mjs" "$HOST:/tmp/mint-sesi.mjs"
ssh "$HOST" "docker cp /tmp/mint-sesi.mjs $CONTAINER:/tmp/mint-sesi.mjs"

for spec in "$1:manager" "$2:kasir"; do
  EMAIL="${spec%:*}"
  ROLE="${spec##*:}"
  ssh "$HOST" "docker exec -w /app $CONTAINER node /tmp/mint-sesi.mjs '$EMAIL' > /tmp/tok-$ROLE.txt"
  scp -q "$HOST:/tmp/tok-$ROLE.txt" "$DIR/.token-$ROLE.txt"
  tr -d '\r\n' < "$DIR/.token-$ROLE.txt" > "$DIR/.token-$ROLE.clean"
  chmod 600 "$DIR/.token-$ROLE.clean"
  mv "$DIR/.token-$ROLE.clean" "$DIR/.token-$ROLE.txt"
done

echo "token ditulis: $DIR/.token-manager.txt, $DIR/.token-kasir.txt"