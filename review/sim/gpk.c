/* The paper's Figure 4 experiment on G(p,k): PCA by Riemannian SGD on the Grassmann manifold, retraction averaging,
   online batch means, and the OL / NOL covariance estimators (paper Eq. 15 and 17) computed online with vector
   transport (the paper's recursion for the deviations b~_{j,n}); error = || Gamma Sigma~_n Gamma^T - Sigma ||_op at x_star (Gamma: parallel transport along
   the geodesic from x~_n to x_star). Setup as in Section 5.1: xi ~ N(0, diag(lambda)) (the paper's fixed rotation Q only
   rotates everything and leaves the error unchanged), lambda_j = 1/j + gap (j <= k), 1/(j-1) (j > k), gap = 1,
   gamma_n = 0.5 n^-0.505, a_1 = 1, a_m = floor(c m^beta), beta = 2/(1-alpha), projection (polar) retraction, N = 3e5.
   usage: gpk p k c runs  -> prints one line per checkpoint: n errOL errNOL (means over runs); per-run file per_run_*.csv */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
#define NMAX 300000
#define NCP 60
#define PM 10
#define KM 3
#define DM ((PM-KM)*KM + 6)
typedef struct { uint32_t a; int has; double spare; } RNG;
static double ru(RNG *r) { r->a += 0x6D2B79F5u; uint32_t a = r->a; uint32_t t = (a ^ (a >> 15)) * (1u | a); t = (t + ((t ^ (t >> 7)) * (61u | t))) ^ t; return (double)(t ^ (t >> 14)) / 4294967296.0; }
static double rg(RNG *r) { if (r->has) { r->has = 0; return r->spare; } double x, y, s; do { x = 2 * ru(r) - 1; y = 2 * ru(r) - 1; s = x * x + y * y; } while (!s || s >= 1); double f = sqrt(-2 * log(s) / s); r->spare = y * f; r->has = 1; return x * f; }
static int P, K, D; static double LAM[PM], SQL[PM], SIGT[PM * KM], X0[PM * KM], CC;
static unsigned char isStart[NMAX + 2], isEnd[NMAX + 2]; static int CP[NCP];
#define AT(X, i, j) X[(i) * K + (j)]
static void orth(double *X) {   /* Gram-Schmidt on the k columns (twice, for accuracy) */
  for (int pass = 0; pass < 2; pass++) for (int j = 0; j < K; j++) {
    for (int l = 0; l < j; l++) { double r = 0; for (int i = 0; i < P; i++) r += AT(X, i, l) * AT(X, i, j); for (int i = 0; i < P; i++) AT(X, i, j) -= r * AT(X, i, l); }
    double n = 0; for (int i = 0; i < P; i++) n += AT(X, i, j) * AT(X, i, j); n = sqrt(n); for (int i = 0; i < P; i++) AT(X, i, j) /= n; }
}
static void invk(const double *A, double *B) {   /* k x k inverse, Gauss-Jordan with pivoting */
  double M[KM][2 * KM]; for (int i = 0; i < K; i++) for (int j = 0; j < K; j++) { M[i][j] = A[i * K + j]; M[i][K + j] = i == j; }
  for (int c = 0; c < K; c++) { int p = c; for (int r = c + 1; r < K; r++) if (fabs(M[r][c]) > fabs(M[p][c])) p = r;
    if (p != c) for (int j = 0; j < 2 * K; j++) { double t = M[c][j]; M[c][j] = M[p][j]; M[p][j] = t; }
    double d = M[c][c]; for (int j = 0; j < 2 * K; j++) M[c][j] /= d;
    for (int r = 0; r < K; r++) if (r != c) { double f = M[r][c]; for (int j = 0; j < 2 * K; j++) M[r][j] -= f * M[c][j]; } }
  for (int i = 0; i < K; i++) for (int j = 0; j < K; j++) B[i * K + j] = M[i][K + j];
}
static void rinv(const double *X, const double *Y, double *V) {   /* R^{-1}_X(Y) = Y (X'Y)^{-1} - X */
  double M[KM * KM], Mi[KM * KM];
  for (int a = 0; a < K; a++) for (int b = 0; b < K; b++) { double s = 0; for (int i = 0; i < P; i++) s += AT(X, i, a) * AT(Y, i, b); M[a * K + b] = s; }
  invk(M, Mi);
  for (int i = 0; i < P; i++) for (int b = 0; b < K; b++) { double s = 0; for (int a = 0; a < K; a++) s += AT(Y, i, a) * Mi[a * K + b]; AT(V, i, b) = s - AT(X, i, b); }
}
static void jacobi(int n, double *A, double *ev, double *Vec) {   /* symmetric eigen, A destroyed; Vec columns = vectors */
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) Vec[i * n + j] = i == j;
  for (int sweep = 0; sweep < 60; sweep++) { double off = 0; for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) off += A[i * n + j] * A[i * n + j]; if (off < 1e-26) break;
    for (int p = 0; p < n; p++) for (int q = p + 1; q < n; q++) { double apq = A[p * n + q]; if (fabs(apq) < 1e-300) continue;
      double th = (A[q * n + q] - A[p * n + p]) / (2 * apq), t = (th >= 0 ? 1 : -1) / (fabs(th) + sqrt(th * th + 1)), c = 1 / sqrt(t * t + 1), s = t * c;
      for (int k = 0; k < n; k++) { double akp = A[k * n + p], akq = A[k * n + q]; A[k * n + p] = c * akp - s * akq; A[k * n + q] = s * akp + c * akq; }
      for (int k = 0; k < n; k++) { double apk = A[p * n + k], aqk = A[q * n + k]; A[p * n + k] = c * apk - s * aqk; A[q * n + k] = s * apk + c * aqk; }
      for (int k = 0; k < n; k++) { double vkp = Vec[k * n + p], vkq = Vec[k * n + q]; Vec[k * n + p] = c * vkp - s * vkq; Vec[k * n + q] = s * vkp + c * vkq; } } }
  for (int i = 0; i < n; i++) ev[i] = A[i * n + i];
}
/* the error of one estimate S (in the coordinates of x~'s complement basis Qp) after transport to x_star */
static double errAt(const double *Xt, const double *Qp, const double *S, double den) {
  int d = D; double H[PM * KM], G[KM * KM], gev[KM], V[KM * KM], U[PM * KM], th[KM];
  double xs[PM * KM] = {0}; for (int j = 0; j < K; j++) AT(xs, j, j) = 1;
  rinv(Xt, xs, H);   /* (I - XX')Y(X'Y)^{-1} = U tan(Theta) V' : Log_{x~}(x*) = U Theta V' */
  for (int a = 0; a < K; a++) for (int b = 0; b < K; b++) { double s = 0; for (int i = 0; i < P; i++) s += AT(H, i, a) * AT(H, i, b); G[a * K + b] = s; }
  jacobi(K, G, gev, V);
  for (int j = 0; j < K; j++) { double sg = sqrt(fmax(gev[j], 0)); th[j] = atan(sg);
    for (int i = 0; i < P; i++) { double s = 0; for (int a = 0; a < K; a++) s += AT(H, i, a) * V[a * K + j]; AT(U, i, j) = sg > 1e-13 ? s / sg : 0; } }
  double XV[PM * KM]; for (int i = 0; i < P; i++) for (int j = 0; j < K; j++) { double s = 0; for (int a = 0; a < K; a++) s += AT(Xt, i, a) * V[a * K + j]; AT(XV, i, j) = s; }
  double A[PM * PM]; for (int i = 0; i < P; i++) for (int l = 0; l < P; l++) { double s = i == l; for (int j = 0; j < K; j++) s += -AT(XV, i, j) * sin(th[j]) * AT(U, l, j) + (cos(th[j]) - 1) * AT(U, i, j) * AT(U, l, j); A[i * P + l] = s; }
  double Y1[PM * KM]; for (int i = 0; i < P; i++) for (int b = 0; b < K; b++) { double s = 0; for (int j = 0; j < K; j++) s += (AT(XV, i, j) * cos(th[j]) + AT(U, i, j) * sin(th[j])) * V[b * K + j]; AT(Y1, i, b) = s; }
  double R0[KM * KM], R0i[KM * KM]; for (int a = 0; a < K; a++) for (int b = 0; b < K; b++) R0[a * K + b] = AT(Y1, a, b); invk(R0, R0i);
  int q = P - K; double AQ[PM * PM]; for (int i = 0; i < P; i++) for (int a = 0; a < q; a++) { double s = 0; for (int l = 0; l < P; l++) s += A[i * P + l] * Qp[l * q + a]; AQ[i * q + a] = s; }
  static __thread double T[DM * DM], TS[DM * DM], C[DM * DM], ev[DM], vv[DM * DM];
  for (int i = K; i < P; i++) for (int jj = 0; jj < K; jj++) for (int a = 0; a < q; a++) for (int b = 0; b < K; b++) T[((i - K) * K + jj) * d + a * K + b] = AQ[i * q + a] * R0i[b * K + jj];
  for (int r = 0; r < d; r++) for (int c = 0; c < d; c++) { double s = 0; for (int l = 0; l < d; l++) s += T[r * d + l] * S[l * d + c]; TS[r * d + c] = s; }
  for (int r = 0; r < d; r++) for (int c = 0; c < d; c++) { double s = 0; for (int l = 0; l < d; l++) s += TS[r * d + l] * T[c * d + l]; C[r * d + c] = s / den - (r == c ? SIGT[r] : 0); }
  for (int r = 0; r < d; r++) for (int c = 0; c < r; c++) { double m = (C[r * d + c] + C[c * d + r]) / 2; C[r * d + c] = C[c * d + r] = m; }
  jacobi(d, C, ev, vv); double mx = 0; for (int i = 0; i < d; i++) mx = fmax(mx, fabs(ev[i])); return mx;
}
/* The estimators online, as in the paper's Algorithm 1 (the page's G(3,1) code is this with k = 1): each finished batch
   mean's deviation b_j = R^{-1}_{x~j}(c_j) is taken once, then carried along with x~ by b <- Lambda(b - u), where u is the
   averaging step and Lambda the vector transport of the retraction, Lambda(W) = (I - YY') W (X'Y) from x~ = X to Y.
   V = sum l_j^2 vec(b_j) vec(b_j)', Pv = sum l_j^2 vec(b_j), q = sum l_j^2 are carried the same way. */
#define DA (PM * KM)
static void transV(double *V, const double *Pi, const double *Mk, int da) {   /* V <- M V M', M = Pi (x) Mk' on vec(W) */
  static __thread double W[DA * DA];
  for (int col = 0; col < da; col++) {   /* left: rows */
    double t1[DA]; for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int c = 0; c < K; c++) s += V[(i * K + c) * da + col] * Mk[c * K + a]; t1[i * K + a] = s; }
    for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int l = 0; l < P; l++) s += Pi[i * P + l] * t1[l * K + a]; W[(i * K + a) * da + col] = s; } }
  for (int row = 0; row < da; row++) {   /* right: columns */
    double t1[DA]; for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int c = 0; c < K; c++) s += W[row * da + i * K + c] * Mk[c * K + a]; t1[i * K + a] = s; }
    for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int l = 0; l < P; l++) s += Pi[i * P + l] * t1[l * K + a]; V[row * da + i * K + a] = s; } }
}
static void transW(double *w, const double *Pi, const double *Mk) {   /* w <- Pi w Mk */
  double t1[DA]; for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int c = 0; c < K; c++) s += w[i * K + c] * Mk[c * K + a]; t1[i * K + a] = s; }
  for (int i = 0; i < P; i++) for (int a = 0; a < K; a++) { double s = 0; for (int l = 0; l < P; l++) s += Pi[i * P + l] * t1[l * K + a]; w[i * K + a] = s; }
}
static void run(uint32_t seed, double out[NCP][2]) {
  RNG r = {seed, 0, 0};
  int da = P * K, d = D, q = P - K;
  double x[PM * KM], avg[PM * KM], cm[PM * KM], v[PM * KM], xi[PM], nx[PM * KM], prevB[DA] = {0}, bcur[DA] = {0};
  memcpy(x, X0, sizeof x); memcpy(avg, X0, sizeof avg);
  static __thread double Vv[2][DA * DA], Pv[2][DA], Sd[DM * DM];
  memset(Vv, 0, sizeof Vv); memset(Pv, 0, sizeof Pv);
  double QQ[2] = {0}, SS[2] = {0};
  int t = 1, c = 0, ell = 0, prevEll = 0;
  for (int n = 1; n <= NMAX; n++) {
    for (int i = 0; i < P; i++) xi[i] = SQL[i] * rg(&r);
    double xx[KM]; for (int j = 0; j < K; j++) { double s = 0; for (int i = 0; i < P; i++) s += xi[i] * AT(x, i, j); xx[j] = s; }
    double px[PM]; for (int i = 0; i < P; i++) { double s = 0; for (int j = 0; j < K; j++) s += AT(x, i, j) * xx[j]; px[i] = xi[i] - s; }
    double g = 0.5 * pow(n, -0.505); for (int i = 0; i < P; i++) for (int j = 0; j < K; j++) AT(x, i, j) += g * px[i] * xx[j];
    orth(x);
    /* the averaging step u (tangent at x~), and the new x~ */
    double u[DA]; if (n == 1) { memcpy(nx, x, sizeof nx); for (int i = 0; i < da; i++) u[i] = 0; }
    else { rinv(avg, x, v); for (int i = 0; i < da; i++) { u[i] = v[i] / n; nx[i] = avg[i] + u[i]; } orth(nx); }
    if (isStart[n]) { t = n; memcpy(cm, x, sizeof cm); ell = 1; } else { ell = n - t + 1; rinv(cm, x, v); for (int i = 0; i < da; i++) cm[i] += v[i] / ell; orth(cm); }
    if (n > 1) {
      double Mk[KM * KM], Pi[PM * PM];
      for (int a = 0; a < K; a++) for (int b = 0; b < K; b++) { double s = 0; for (int i = 0; i < P; i++) s += AT(avg, i, a) * AT(nx, i, b); Mk[a * K + b] = s; }
      for (int i = 0; i < P; i++) for (int l = 0; l < P; l++) { double s = i == l; for (int a = 0; a < K; a++) s -= AT(nx, i, a) * AT(nx, l, a); Pi[i * P + l] = s; }
      for (int e = 0; e < 2; e++) {   /* e = 0: OL (every batch mean kept), e = 1: NOL (batch ends only) */
        int keep = e == 0 || isStart[n]; double *V = Vv[e], *Pp = Pv[e], qq = QQ[e];
        for (int i = 0; i < da; i++) for (int j = 0; j < da; j++) V[i * da + j] += -Pp[i] * u[j] - u[i] * Pp[j] + qq * u[i] * u[j];
        for (int i = 0; i < da; i++) Pp[i] -= qq * u[i];
        transV(V, Pi, Mk, da); transW(Pp, Pi, Mk);
        if (keep) { double w[DA]; for (int i = 0; i < da; i++) w[i] = prevB[i] - u[i]; transW(w, Pi, Mk); double l2 = (double)prevEll * prevEll;
          for (int i = 0; i < da; i++) { Pp[i] += l2 * w[i]; for (int j = 0; j < da; j++) V[i * da + j] += l2 * w[i] * w[j]; }
          SS[e] += prevEll; QQ[e] += l2; }
      }
    }
    memcpy(avg, nx, sizeof avg);
    rinv(avg, cm, bcur);
    if (c < NCP && n == CP[c]) {
      double Qp[PM * PM]; int m = 0;
      for (int e = 0; e < P && m < q; e++) { double w[PM]; for (int i = 0; i < P; i++) w[i] = i == e;
        for (int pass = 0; pass < 2; pass++) { for (int j = 0; j < K; j++) { double s = 0; for (int i = 0; i < P; i++) s += AT(avg, i, j) * w[i]; for (int i = 0; i < P; i++) w[i] -= s * AT(avg, i, j); }
          for (int a = 0; a < m; a++) { double s = 0; for (int i = 0; i < P; i++) s += Qp[i * q + a] * w[i]; for (int i = 0; i < P; i++) w[i] -= s * Qp[i * q + a]; } }
        double nn = 0; for (int i = 0; i < P; i++) nn += w[i] * w[i]; nn = sqrt(nn); if (nn < 1e-6) continue;
        for (int i = 0; i < P; i++) Qp[i * q + m] = w[i] / nn; m++; }
      for (int e = 0; e < 2; e++) {
        double den = SS[e] + ell, l2 = (double)ell * ell;
        /* Sd = L (V + l^2 b b') L', L: vec(W) -> Qp' W */
        for (int r1 = 0; r1 < d; r1++) for (int c1 = 0; c1 < d; c1++) {
          int a1 = r1 / K, j1 = r1 % K, a2 = c1 / K, j2 = c1 % K; double s = 0;
          for (int i = 0; i < P; i++) for (int i2 = 0; i2 < P; i2++) s += Qp[i * q + a1] * Qp[i2 * q + a2] * (Vv[e][(i * K + j1) * da + i2 * K + j2] + l2 * bcur[i * K + j1] * bcur[i2 * K + j2]);
          Sd[r1 * d + c1] = s; }
        out[c][e] = errAt(avg, Qp, Sd, den);
      }
      c++;
    }
    memcpy(prevB, bcur, sizeof prevB); prevEll = ell;
  }
}
int main(int argc, char **argv) {
  P = atoi(argv[1]); K = atoi(argv[2]); CC = atof(argv[3]); int R = atoi(argv[4]); D = (P - K) * K;
  for (int j = 0; j < P; j++) { LAM[j] = j < K ? 1.0 / (j + 1) + 1.0 : 1.0 / j; SQL[j] = sqrt(LAM[j]); }
  for (int i = K; i < P; i++) for (int j = 0; j < K; j++) SIGT[(i - K) * K + j] = LAM[i] * LAM[j] / ((LAM[j] - LAM[i]) * (LAM[j] - LAM[i]));
  if (P == 3 && K == 1) { double a[3] = {0.5, -0.557, 0.663}; memcpy(X0, a, sizeof a); orth(X0); }   /* the start used on the page */
  else { RNG r0 = {7, 0, 0}; for (int i = 0; i < P * K; i++) X0[i] = rg(&r0); orth(X0); }
  double beta = 2 / (1 - 0.505); isStart[1] = 1;
  for (int m = 2; ; m++) { int a = (int)floor(CC * pow(m, beta)); if (a > NMAX) break; isStart[a] = 1; }
  for (int n = 1; n <= NMAX; n++) isEnd[n] = isStart[n + 1];
  for (int i = 0; i < NCP; i++) CP[i] = (int)lround(pow(10, 2 + (log10((double)NMAX) - 2) * i / (NCP - 1)));
  static double all[200][NCP][2];
  #pragma omp parallel
  {
    #pragma omp for schedule(dynamic)
    for (int j = 0; j < R; j++) run(1001 + j, all[j]); }
  char fn[96]; snprintf(fn, sizeof fn, "per_run_G%d%d_c%g.csv", P, K, CC); FILE *f = fopen(fn, "w"); fprintf(f, "run,n,err_ol,err_nol\n");
  for (int j = 0; j < R; j++) for (int c = 0; c < NCP; c++) fprintf(f, "%d,%d,%.8g,%.8g\n", j + 1, CP[c], all[j][c][0], all[j][c][1]);
  fclose(f);
  for (int c = 0; c < NCP; c++) { double a = 0, b = 0; for (int j = 0; j < R; j++) { a += all[j][c][0]; b += all[j][c][1]; } printf("%d %.6f %.6f\n", CP[c], a / R, b / R); }
  return 0;
}
