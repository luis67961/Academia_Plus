#!/usr/bin/env bash
set -euo pipefail

echo '1/3 Compilando y ejecutando pruebas Java...'
./mvnw clean verify

echo '2/3 Ejecutando pruebas del frontend...'
node --test pruebas/*.test.mjs src/test/js/*.mjs

echo '3/3 Revisando sintaxis de los modulos JavaScript...'
find src/main/resources/static/PLUSTWENTY/js -name '*.js' -print0 | xargs -0 -n1 node --check

echo 'VALIDACION COMPLETA: proyecto listo para prueba funcional.'
