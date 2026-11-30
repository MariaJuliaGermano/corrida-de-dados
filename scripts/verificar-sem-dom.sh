#!/bin/sh
# Verificação "sem DOM" independente do ESLint (seção 3 do docs/PLANO.md).
# Procura usos proibidos em client/src. A única exceção é o ponto de
# montagem do React em client/src/main.jsx.
set -eu

PADRAO='document\.|window\.|querySelector|getElementById|classList|\.style\.|addEventListener|showModal|confirm\(|useRef|innerHTML|insertRow|deleteRow'

ACHADOS=$(grep -rnE "$PADRAO" client/src --include='*.js' --include='*.jsx' \
  | grep -vE "^client/src/main\.jsx:[0-9]+:const raiz = document\.getElementById\('raiz'\);$" || true)

if [ -n "$ACHADOS" ]; then
  echo "Regra \"sem DOM\" violada:"
  echo "$ACHADOS"
  exit 1
fi

echo "OK: nenhum acesso direto ao DOM em client/src."
