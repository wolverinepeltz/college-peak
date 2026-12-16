#!/bin/sh
# Usage: npm run winners -- SURVEY-NAME
set -e
cd "$(dirname "$0")/../.."
node scripts/winners/gen.mjs "$1"
gcc -O3 -march=native -fopenmp scripts/winners/winners.c -o scripts/winners/winners
./scripts/winners/winners
