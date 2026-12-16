/* Tries every combination of A and B answers for one survey and reports,
   for each active offering, how many combinations rank it #1 on its own
   (strictly higher match % than every other offering), plus one example.
   Build and run with: npm run winners -- SURVEY-NAME  (needs gcc with OpenMP). */
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include "data.h"
#define TOPBITS (Q < 6 ? 0 : 6)
#define PARTS (1 << TOPBITS)
static long long wins[PARTS][N], ties[PARTS];
static int bestm[PARTS][N];
static uint64_t ex[PARTS][N];
static int dn[Q], dio[Q][N], dd[Q][N];
int main(void) {
  for (int q = 0; q < Q; q++) {
    dn[q] = 0;
    for (int o = 0; o < N; o++) { int d = PB[q][o] - PA[q][o]; if (d) { dio[q][dn[q]] = o; dd[q][dn[q]] = d; dn[q]++; } }
  }
  const int LOW = Q - TOPBITS;
  #pragma omp parallel for schedule(dynamic, 1)
  for (int t = 0; t < PARTS; t++) {
    int pts[N] = {0}, side[Q]; uint64_t state = 0;
    for (int o = 0; o < N; o++) { wins[t][o] = 0; bestm[t][o] = -1; ex[t][o] = 0; }
    ties[t] = 0;
    for (int q = 0; q < Q; q++) {
      side[q] = (q >= LOW) && ((t >> (q - LOW)) & 1);
      if (side[q]) state |= 1ULL << q;
      for (int o = 0; o < N; o++) pts[o] += side[q] ? PB[q][o] : PA[q][o];
    }
    uint64_t total = 1ULL << LOW;
    for (uint64_t k = 0; k < total; k++) {
      if (k) { /* Gray code: flip one answer per step */
        int q = __builtin_ctzll(k), s = side[q] ^= 1, n = dn[q];
        state ^= 1ULL << q;
        if (s) for (int i = 0; i < n; i++) pts[dio[q][i]] += dd[q][i];
        else for (int i = 0; i < n; i++) pts[dio[q][i]] -= dd[q][i];
      }
      int m1 = -1, m2 = -1, who = -1;
      for (int o = 0; o < N; o++) { int p = PCT[o][pts[o]]; if (p > m1) { m2 = m1; m1 = p; who = o; } else if (p > m2) m2 = p; }
      if (m1 > m2) { wins[t][who]++; if (m1 - m2 > bestm[t][who]) { bestm[t][who] = m1 - m2; ex[t][who] = state; } }
      else ties[t]++;
    }
  }
  long long tie = 0, total = 0; int missing = 0;
  for (int t = 0; t < PARTS; t++) tie += ties[t];
  printf("%-16s %16s %8s  %s\n", "offering", "sole #1 count", "best gap", "example answers (best gap)");
  for (int o = 0; o < N; o++) {
    long long w = 0; int b = -1; uint64_t e = 0;
    for (int t = 0; t < PARTS; t++) { w += wins[t][o]; if (bestm[t][o] > b) { b = bestm[t][o]; e = ex[t][o]; } }
    total += w;
    if (!w) missing++;
    printf("%-16s %16lld %7d%%  ", CODES[o], w, b < 0 ? 0 : b);
    if (w) for (int q = 0; q < Q; q++) putchar((e >> q) & 1 ? 'B' : 'A');
    putchar('\n');
  }
  printf("Combinations with a tie for #1: %lld\nCombinations with one clear #1: %lld\n", tie, total);
  printf(missing ? "FAIL: %d offering(s) never rank #1 on their own.\n" : "PASS: every active offering ranks #1 on its own at least once.\n", missing);
  return missing ? 1 : 0;
}
