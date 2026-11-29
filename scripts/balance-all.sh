#!/bin/sh
# Resumo do balanceamento nos três perfis de jogador.
cd "$(dirname "$0")/.." && for p in ativo meio idle; do node scripts/balance.mjs $p 50 --summary; done
