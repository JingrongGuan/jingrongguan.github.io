/* 200 independent runs of the paper's G(3,1) experiment (gap 1): RSGD + retraction averaging + OL/NOL
   covariance estimators (Algorithm 1, vector transport), 95% intervals for h(x) = (q'x)^2.
   Same algorithm, constants and random number generator as the page's geometry.js. */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
#define N 300000
#define NCP 60
typedef struct { uint32_t a; int has; double spare; } RNG;
static double ru(RNG *r) { r->a += 0x6D2B79F5u; uint32_t a = r->a; uint32_t t = (a ^ (a >> 15)) * (1u | a); t = (t + ((t ^ (t >> 7)) * (61u | t))) ^ t; return (double)(t ^ (t >> 14)) / 4294967296.0; }
static double rg(RNG *r) { if (r->has) { r->has = 0; return r->spare; } double x, y, s; do { x = 2 * ru(r) - 1; y = 2 * ru(r) - 1; s = x * x + y * y; } while (!s || s >= 1); double f = sqrt(-2 * log(s) / s); r->spare = y * f; r->has = 1; return x * f; }
static double dot(const double *a, const double *b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
static void unitv(double *a) { double n = sqrt(dot(a, a)); a[0] /= n; a[1] /= n; a[2] /= n; }
static const double LAM[3] = {2, 1, 0.5}; static double SQ[3], SIG[2], Q[3], HSTAR, SIGOR, BETA;
static unsigned char isStart[N + 2]; static int CP[NCP];
static void transport(double *v, const double *u, double s, const double *y, double kap) {
  double a0 = v[0] - s*u[0], a1 = v[1] - s*u[1], a2 = v[2] - s*u[2], d = a0*y[0] + a1*y[1] + a2*y[2];
  v[0] = kap*(a0 - d*y[0]); v[1] = kap*(a1 - d*y[1]); v[2] = kap*(a2 - d*y[2]);
}
static void gradH(const double *x, double *g) { double qx = dot(Q, x); for (int i = 0; i < 3; i++) g[i] = 2*qx*Q[i]; double gx = dot(g, x); for (int i = 0; i < 3; i++) g[i] -= gx*x[i]; }
/* out[c][0..8]: errOL errNOL covOL covNOL covOR lenOL lenNOL hOL-centre sigOL ; plus final dump for checking */
static void run(uint32_t seed, double out[NCP][12], int verbose) {
  RNG r = {seed, 0, 0};
  double x[3] = {0.5, -0.557, 0.663}; unitv(x); double avg[3] = {x[0], x[1], x[2]};
  double cm[3] = {0}, prevB[3] = {0}, bcur[3]; int t = 1, ell = 0, prevEll = 0, c = 0;
  double P[2][3] = {{0}}, V[2][9] = {{0}}, S[2] = {0}, QQ[2] = {0}, M[9], T[9], w[3];
  for (int k = 1; k <= N; k++) {
    double z[3]; for (int i = 0; i < 3; i++) z[i] = SQ[i] * rg(&r);
    double zx = dot(z, x), g[3]; for (int i = 0; i < 3; i++) g[i] = z[i]*zx; double gx = dot(g, x); for (int i = 0; i < 3; i++) g[i] -= gx*x[i];
    double eta = 0.5 * pow(k, -0.505), xn[3]; for (int i = 0; i < 3; i++) xn[i] = x[i] + eta*g[i]; unitv(xn);
    if (dot(avg, xn) < 0) for (int i = 0; i < 3; i++) xn[i] = -xn[i];
    memcpy(x, xn, sizeof x);
    double da = dot(avg, x), u[3], next[3]; for (int i = 0; i < 3; i++) { u[i] = (x[i]/da - avg[i]) / k; next[i] = avg[i] + u[i]; } unitv(next);
    double kap = dot(avg, next); const double *y = next;
    if (isStart[k]) { t = k; ell = 1; memcpy(cm, x, sizeof cm); }
    else { ell = k - t + 1; double xx[3]; double sgn = dot(cm, x) < 0 ? -1 : 1; for (int i = 0; i < 3; i++) xx[i] = sgn*x[i];
           double dc = dot(cm, xx); for (int i = 0; i < 3; i++) cm[i] = cm[i] + (xx[i]/dc - cm[i]) / ell; unitv(cm); }
    if (k > 1) {
      for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) M[3*i+j] = kap * ((i == j) - y[i]*y[j]);
      for (int e = 0; e < 2; e++) {   /* e = 0: OL, e = 1: NOL */
        int keep = e == 0 || isStart[k]; double *Pv = P[e], *Vv = V[e], q = QQ[e];
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) Vv[3*i+j] += -Pv[i]*u[j] - u[i]*Pv[j] + q*u[i]*u[j];
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) T[3*i+j] = M[3*i]*Vv[j] + M[3*i+1]*Vv[3+j] + M[3*i+2]*Vv[6+j];
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) Vv[3*i+j] = T[3*i]*M[3*j] + T[3*i+1]*M[3*j+1] + T[3*i+2]*M[3*j+2];
        transport(Pv, u, q, y, kap);
        if (keep) { memcpy(w, prevB, sizeof w); transport(w, u, 1, y, kap); double l2 = (double)prevEll*prevEll;
          for (int i = 0; i < 3; i++) { Pv[i] += l2*w[i]; for (int j = 0; j < 3; j++) Vv[3*i+j] += l2*w[i]*w[j]; }
          S[e] += prevEll; QQ[e] += l2; }
      }
    }
    memcpy(avg, next, sizeof avg);
    { double sgn = dot(avg, cm) < 0 ? -1 : 1, cc[3]; for (int i = 0; i < 3; i++) cc[i] = sgn*cm[i]; double dc = dot(avg, cc); for (int i = 0; i < 3; i++) bcur[i] = cc[i]/dc - avg[i]; }
    if (c < NCP && k == CP[c]) {
      double ka = avg[0], gh[3], hx = dot(Q, avg); hx *= hx; gradH(avg, gh);
      for (int e = 0; e < 2; e++) {
        double den = S[e] + ell, Vf[9]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) Vf[3*i+j] = V[e][3*i+j] + (double)ell*ell*bcur[i]*bcur[j];
        /* compare at x* through the parallel transport Gamma along the great circle from x~ to x* (the paper's eq. 19):
           Gamma(w) = w + (w.t1)(v_end - t1), t1 the unit direction towards x* at x~, v_end the arc's velocity at x*. */
        double xa[3] = {avg[0], avg[1], avg[2]}; if (xa[0] < 0) for (int i = 0; i < 3; i++) xa[i] = -xa[i];
        double ct = xa[0], t1[3] = {1 - ct*xa[0], -ct*xa[1], -ct*xa[2]}, nt = sqrt(dot(t1, t1)), G[9];
        for (int i = 0; i < 9; i++) G[i] = (i % 4 == 0);
        if (nt > 1e-14) { for (int i = 0; i < 3; i++) t1[i] /= nt; double st = nt, ve[3] = {-st*xa[0] + ct*t1[0], -st*xa[1] + ct*t1[1], -st*xa[2] + ct*t1[2]};
          for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) G[3*i+j] += (ve[i] - t1[i]) * t1[j]; }
        double GV[9], Cg[9];
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { GV[3*i+j] = 0; for (int l = 0; l < 3; l++) GV[3*i+j] += G[3*i+l]*Vf[3*l+j]; }
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { Cg[3*i+j] = 0; for (int l = 0; l < 3; l++) Cg[3*i+j] += GV[3*i+l]*G[3*j+l]; }
        (void)ka;
        double a = Cg[4]/den - SIG[0], b = (Cg[5] + Cg[7])/2/den, d = Cg[8]/den - SIG[1];
        out[c][e] = fabs((a + d)/2) + sqrt(((a - d)/2)*((a - d)/2) + b*b);
        double s2 = 0; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) s2 += gh[i]*Vf[3*i+j]*gh[j];
        double sig = sqrt(fmax(0, s2/den)), hw = 1.959964*sig/sqrt(k);
        out[c][2+e] = (hx - hw <= HSTAR && HSTAR <= hx + hw); out[c][5+e] = 2*hw;
        if (e == 1) out[c][8] = sig;
      }
      double hwo = 1.959964*SIGOR/sqrt(k); out[c][4] = (hx - hwo <= HSTAR && HSTAR <= hx + hwo); out[c][7] = hx;
      /* Confidence region R_{x~}({v : n v' S^-1 v <= chi2_{2,.95}}): does it hold x*?  In the basis (bu, bw) of the tangent
         plane at x~ that the page uses (bu = unit(e2 - (e2.x~) x~), bw = x~ x bu), with Delta = R^-1_{x~}(x*). */
      { double bu[3] = {-avg[1]*avg[0], 1 - avg[1]*avg[1], -avg[1]*avg[2]}; unitv(bu);
        double bw[3] = {avg[1]*bu[2] - avg[2]*bu[1], avg[2]*bu[0] - avg[0]*bu[2], avg[0]*bu[1] - avg[1]*bu[0]};
        double xs[3] = {1, 0, 0}; if (avg[0] < 0) xs[0] = -1; double dd = dot(avg, xs), D[3]; for (int i = 0; i < 3; i++) D[i] = xs[i]/dd - avg[i];
        double d1 = dot(D, bu), d2 = dot(D, bw);
        for (int e = 0; e < 2; e++) {
          double den = S[e] + ell, Vf[9]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) Vf[3*i+j] = V[e][3*i+j] + (double)ell*ell*bcur[i]*bcur[j];
          double a11 = 0, a12 = 0, a22 = 0; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { a11 += bu[i]*Vf[3*i+j]*bu[j]; a12 += bu[i]*Vf[3*i+j]*bw[j]; a22 += bw[i]*Vf[3*i+j]*bw[j]; }
          a11 /= den; a12 /= den; a22 /= den; double det = a11*a22 - a12*a12;
          double stat = det > 1e-300 ? k * (a22*d1*d1 - 2*a12*d1*d2 + a11*d2*d2) / det : 1e300;
          out[c][9 + e] = stat <= 5.991465; }
        /* oracle: the true Sigma at x*, Delta* = R^-1_{x*}(x~) in (e2, e3) */
        double al[3] = {avg[0], avg[1], avg[2]}; if (al[0] < 0) for (int i = 0; i < 3; i++) al[i] = -al[i];
        double p1 = al[1]/al[0], p2 = al[2]/al[0], so = k * (p1*p1/SIG[0] + p2*p2/SIG[1]);
        out[c][11] = so <= 5.991465; }
      if (verbose && k == N) printf("seed %u at n=%d: h=%.6f sigNOL=%.6f errOL=%.5f errNOL=%.5f avg=(%.6f,%.6f,%.6f)\n", seed, k, hx, out[c][8], out[c][0], out[c][1], avg[0], avg[1], avg[2]);
      c++;
    }
    memcpy(prevB, bcur, sizeof prevB); prevEll = ell;
  }
}
static double CC = 1; int main(int argc, char **argv) { if (argc > 1) CC = atof(argv[1]);
  BETA = 2 / (1 - 0.505);
  for (int i = 0; i < 3; i++) SQ[i] = sqrt(LAM[i]);
  SIG[0] = LAM[0]*LAM[1] / ((LAM[0]-LAM[1])*(LAM[0]-LAM[1])); SIG[1] = LAM[0]*LAM[2] / ((LAM[0]-LAM[2])*(LAM[0]-LAM[2]));
  { RNG rq = {57, 0, 0}; for (int i = 0; i < 3; i++) Q[i] = SQ[i]*rg(&rq); unitv(Q); }
  HSTAR = Q[0]*Q[0]; { double e1[3] = {1, 0, 0}, g[3]; gradH(e1, g); SIGOR = sqrt(g[1]*g[1]*SIG[0] + g[2]*g[2]*SIG[1]); }
  isStart[1] = 1; for (int m = 2; ; m++) { int a = (int)floor(CC * pow(m, BETA)); if (a > N) break; isStart[a] = 1; }
  for (int i = 0; i < NCP; i++) CP[i] = (int)lround(pow(10, 2 + (log10((double)N) - 2) * i / (NCP - 1)));
  printf("q = (%.6f, %.6f, %.6f)  h* = %.6f  sigma_oracle = %.6f  Sigma = diag(%.4f, %.4f)\n", Q[0], Q[1], Q[2], HSTAR, SIGOR, SIG[0], SIG[1]);
  static double out[NCP][12]; run(397, out, 1);   /* the page's own run, for a cross-check with the browser */
  const int R = 200; static double all[200][NCP][12];
  #pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < R; j++) run(1001 + j, all[j], 0);
  char fn[64]; snprintf(fn, sizeof fn, "per_run_c%g.csv", CC); FILE *f = fopen(fn, "w"); fprintf(f, "run,n,err_ol,err_nol,cov_ol,cov_nol,cov_oracle,len_ol,len_nol,h,sig_nol,reg_ol,reg_nol,reg_oracle\n");
  for (int j = 0; j < R; j++) for (int c = 0; c < NCP; c++) { fprintf(f, "%d,%d", j + 1, CP[c]); for (int v = 0; v < 12; v++) fprintf(f, ",%.8g", all[j][c][v]); fprintf(f, "\n"); }
  fclose(f); return 0;
}
