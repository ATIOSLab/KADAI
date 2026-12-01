#!/usr/bin/env python3
"""Sapuan rute API KADAI.

Menemukan seluruh `src/app/api/**/route.ts`, lalu memanggil setiap rute dengan
GET:

1. tanpa sesi  -> harus ditolak (401/403/307/404/405), tidak boleh 200 berisi data
2. sesi manager -> tidak boleh ada 5xx dan tidak boleh 401 (sesi harus sah)
3. sesi kasir   -> tidak boleh ada 5xx/401, DAN status harus mengikuti gate
   peran GET aktual yang diturunkan dari kode (src/lib/rbac.ts + route.ts):
   - rute tanpa gate peran / gate memuat CASHIER  -> kasir boleh 200
   - gate mengecualikan CASHIER                   -> kasir WAJIB 403

Rute publik yang memang boleh diakses tanpa sesi ada di ALLOW_ANON.

Sapuan tambahan untuk metode tulis (POST/PUT/PATCH/DELETE) hanya jalan bila
KADAI_UJI_TULIS=1 — hanya untuk stack throwaway (ci-lokal.sh), karena body
dikirim "{}" dan handler yang lupa memvalidasi bisa menulis baris sampah:
   - anon  -> handler tidak boleh memberi 2xx (celah sesi) atau 5xx
   - kasir -> gate yang mengecualikan kasir WAJIB 403; tanpa 5xx/401

Pemakaian:
    export KADAI_BASE=https://kadai.asia
    export KADAI_TOKEN_MANAGER="<cookie session manager>"
    export KADAI_TOKEN_KASIR="<cookie session kasir>"
    python scripts/e2e/regresi-rute-api.py            # cari rute dari repo
    python scripts/e2e/regresi-rute-api.py daftar.txt # atau pakai daftar rute

Keluar dengan kode 1 bila ada pelanggaran.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = os.environ.get("KADAI_BASE", "http://localhost:3000").rstrip("/")
UA = os.environ.get(
    "KADAI_UA",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
)
TOK_MGR = os.environ.get("KADAI_TOKEN_MANAGER", "")
TOK_KASIR = os.environ.get("KADAI_TOKEN_KASIR", "")
TOK_INVENTORY = os.environ.get("KADAI_TOKEN_INVENTORY", "")
TOK_ACCOUNTANT = os.environ.get("KADAI_TOKEN_ACCOUNTANT", "")
TOK_KITCHEN = os.environ.get("KADAI_TOKEN_KITCHEN", "")
# Peran tambahan yang ikut disapu bila tokennya ada: (peran, token, label).
PERAN_TAMBAHAN = [
    ("INVENTORY", TOK_INVENTORY, "inventory"),
    ("ACCOUNTANT", TOK_ACCOUNTANT, "akuntan"),
    ("KITCHEN", TOK_KITCHEN, "dapur"),
]

# Rute yang memang publik (health check & katalog paket untuk halaman harga).
ALLOW_ANON = {"/api/health", "/api/public/plans"}
# Endpoint auth yang memang boleh dipanggil tanpa sesi (login publik, logout
# idempoten, registrasi, kode demo kiosk).
WRITE_ANON_ALLOW = {"/api/auth/login", "/api/auth/logout", "/api/auth/register",
                     "/api/auth/verify-demo-code", "/api/demo-requests",
                     "/api/referrals/register"}
# Publik KONDISIONAL: 403-nya datang dari kondisi non-peran (env saklar
# registrasi, secret header webhook), bukan dari gate RBAC — tidak bisa
# ditegakkan "pasti boleh" untuk peran mana pun.
KONDISIONAL = {"/api/auth/register", "/api/telegram/webhook"}
# Rute webhook/cron punya autentikasi sendiri (shared secret), bukan cookie.
SHARED_SECRET_PREFIX = ("/api/cron/", "/api/webhooks/", "/api/payments/callback",
                        "/api/admin/seed-demo", "/api/bot")

AKAR = Path(__file__).resolve().parents[2]
API_DIR = AKAR / "src" / "app" / "api"
RBAC_FILE = AKAR / "src" / "lib" / "rbac.ts"

HASIL = []


def konstanta_peran():
    """Ekspansi konstanta peran dari src/lib/rbac.ts + src/app/api/_lib/*.ts
    -> {NAMA: [ROLE, ...]}."""
    sets = {}
    berkas = [RBAC_FILE] + sorted(API_DIR.glob("_lib/*.ts"))
    for b in berkas:
        t = b.read_text(encoding="utf-8")
        for m in re.finditer(r"export const (\w+) = \[([^\]]*)\]", t):
            nama, isi = m.group(1), m.group(2)
            peran = re.findall(r'"([A-Z_]+)"', isi)
            for ref in re.findall(r"\.\.\.(\w+)", isi):
                peran.extend(sets.get(ref, []))
            sets[nama] = list(dict.fromkeys(peran))
        # Alias tanpa bracket: export const A = B; (mis. SUPER_ADMIN_ROLES = PLATFORM_ROLES)
        for m in re.finditer(r"export const (\w+) = ([A-Z0-9_]+);", t):
            nama, ref = m.group(1), m.group(2)
            if ref in sets:
                sets[nama] = sets[ref]
    return sets


SETS = konstanta_peran()


def rute_file(rute):
    rel = rute.removeprefix("/api").strip("/")
    return API_DIR / Path(rel) / "route.ts"


METODE = ("GET", "POST", "PUT", "PATCH", "DELETE")


def metode_di_rute(rute):
    """Metode HTTP yang punya handler di file route."""
    f = rute_file(rute)
    if not f.is_file():
        return []
    t = f.read_text(encoding="utf-8")
    return [m for m in METODE if re.search(rf"export async function {m}\s*\(", t)]


def _ekstrak_gate(body):
    """Role gate dari teks handler/helper: bentuk negasi !hasRequiredRole(...)
    (konstanta + literal inline). Assignment non-gate TIDAK dihitung."""
    konst = set(re.findall(r"!hasRequiredRole\([^,]+,\s*([A-Z0-9_]+)\)", body))
    peran = set()
    for k in konst:
        peran.update(SETS.get(k, []))
    for lit in re.findall(r"!hasRequiredRole\([^,]+,\s*\[([^\]]*)\]\)", body):
        peran.update(re.findall(r'"([A-Z_]+)"', lit))
    return peran, konst


# Helper gate dari file lain yang dipetakan manual ke konstanta peran.
SPECIAL_HELPER_SET = {"assertFinanceAccess": "FINANCE_ROLES"}


def _gate_helper(f, t, body):
    """Gate lewat helper: panggilan ke `async function NAMA(` di file yang sama
    (mis. requireAdmin -> SUPER_ADMIN_ROLES) atau SPECIAL_HELPER_SET."""
    peran = set()
    for nama, kset in SPECIAL_HELPER_SET.items():
        if re.search(rf"\b{nama}\s*\(", body):
            peran.update(SETS.get(kset, []))
    for hm in re.finditer(r"\basync function (\w+)\s*\(", t):
        nama = hm.group(1)
        if not re.search(rf"\b{nama}\s*\(", body):
            continue
        sisa = t[hm.end():]
        nxt = re.search(r"\n(?:export )?(?:async function|const|function) ", sisa)
        hb = sisa[: nxt.start() if nxt else len(sisa)]
        hp, _ = _ekstrak_gate(hb)
        if hp:
            peran.update(hp)
    return peran


def peran_diizinkan(rute, metode="GET"):
    """Peran yang diizinkan handler <metode> menurut kode. None = tanpa gate peran."""
    f = rute_file(rute)
    if not f.is_file():
        return None
    t = f.read_text(encoding="utf-8")
    m = re.search(rf"export async function {metode}\s*\(", t)
    if not m:
        return None
    sisa = t[m.end():]
    nxt = re.search(r"\nexport (?:async function|const|default) ", sisa)
    body = sisa[: nxt.start() if nxt else len(sisa)]
    peran, konst = _ekstrak_gate(body)
    peran |= _gate_helper(f, t, body)
    if not konst and not peran:
        return None  # tidak ada gate peran di handler ini
    return peran


def gate_rute(rute, metode="GET"):
    """Klasifikasi handler: ("role", set) | ("auth", None) | ("public", None)
    | ("deny-all", None) | None (tidak terdeteksi -> toleran)."""
    f = rute_file(rute)
    if not f.is_file():
        return None
    t = f.read_text(encoding="utf-8")
    # deny-all: handler tanpa parameter yang langsung menolak (mis. order POST: 403 konstan).
    # Rute yang memang boleh anon (register, login, ...) dikecualikan: 403 di sana
    # hanyalah saklar konfigurasi, bukan gate peran.
    if rute in KONDISIONAL:
        return None
    if (rute not in WRITE_ANON_ALLOW
            and re.search(rf"export async function {metode}\s*\(\s*\)", t)):
        m0 = re.search(rf"export async function {metode}\s*\(\s*\)", t)
        s0 = t[m0.end():]
        n0 = re.search(r"\nexport (?:async function|const|default) ", s0)
        n0s = n0.start() if n0 else len(s0)
        b0 = s0[:n0s]
        if re.search(r"status:\s*403", b0) and len(b0) < 600:
            return ("deny-all", None)
    m = re.search(rf"export async function {metode}\s*\(", t)
    if not m:
        return None
    sisa = t[m.end():]
    nxt = re.search(r"\nexport (?:async function|const|default) ", sisa)
    body = sisa[: nxt.start() if nxt else len(sisa)]
    peran, _ = _ekstrak_gate(body)
    peran |= _gate_helper(f, t, body)
    if peran:
        return ("role", peran)
    if re.search(r"getSessionUserFromRequest|getServerSessionUser|!sessionUser\b", body):
        return ("auth", None)  # sesi wajib, tanpa gate peran
    return ("public", None)    # tanpa sesi sama sekali (login, webhook, track, dll)


# ── GERBANG VERTIKAL (jenis usaha) ───────────────────────────────────────────
# Middleware (src/proxy.ts -> isRouteAvailableForBusinessType) menolak rute API
# milik modul non-universal bila businessType toko TIDAK mengaktifkan modul itu,
# TERLEPAS dari gate peran. Tanpa menghormati gerbang ini, rute seperti
# /api/laundry/* untuk tenant FNB_RESTAURANT akan tampak "menolak kasir keliru"
# padahal 403-nya memang by design (modul laundry tak dimiliki). Peta modul->
# tipe diturunkan dari kode sumber agar tidak usang.
KATALOG_FILE = AKAR / "src" / "lib" / "business-catalog.ts"


def _pisah_level_atas(isi):
    """Pecah isi array JS pada koma level-teratas (hormati (...) [] {} dan string)."""
    bagian, buf, depth, q = [], "", 0, None
    for ch in isi:
        if q:
            buf += ch
            if ch == q:
                q = None
            continue
        if ch in "\"'`":
            q, buf = ch, buf + ch
            continue
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        if ch == "," and depth == 0:
            bagian.append(buf)
            buf = ""
        else:
            buf += ch
    if buf.strip():
        bagian.append(buf)
    return [b.strip() for b in bagian if b.strip()]


def _ekspansi_modul(expr, konst):
    """Nilai `modules`/array -> daftar ModuleKey. Dukung literal, konstanta,
    ...spread, .slice(a,b), dan .filter((m) => m !== "x")."""
    expr = expr.strip()
    if expr.startswith("..."):
        return _ekspansi_modul(expr[3:], konst)
    m = re.fullmatch(r'"(\w+)"', expr)
    if m:
        return [m.group(1)]
    m = re.fullmatch(r"(\w+)", expr)
    if m:
        return list(konst.get(m.group(1), []))
    m = re.match(r"^(\w+)\.slice\((\d+)\s*(?:,\s*(\d+))?\)$", expr)
    if m:
        arr = konst.get(m.group(1), [])
        a = int(m.group(2))
        b = int(m.group(3)) if m.group(3) else None
        return arr[a:b]
    m = re.match(r"^(\w+)\.filter\(", expr)
    if m:
        arr = konst.get(m.group(1), [])
        drop = set(re.findall(r'!==\s*"(\w+)"', expr))
        return [x for x in arr if x not in drop]
    return []


def _parse_katalog():
    """(tipe_untuk_modul, modul_gerbang) dari src/lib/business-catalog.ts."""
    src = KATALOG_FILE.read_text(encoding="utf-8")
    konst = {}
    for m in re.finditer(r"const\s+(\w+):\s*ModuleKey\[\]\s*=\s*\[(.*?)\];", src, re.S):
        isi = []
        for tok in _pisah_level_atas(m.group(2)):
            isi += _ekspansi_modul(tok, konst)
        konst[m.group(1)] = list(dict.fromkeys(isi))

    modul_gerbang = {}
    blok = src[src.index("export const MODULES"):src.index("// ── PROFIL")]
    bagian = re.split(r"\n  (\w+): \{", blok)
    for i in range(1, len(bagian), 2):
        key, body = bagian[i], bagian[i + 1]
        univ = re.search(r"universal:\s*(true|false)", body)
        if not univ or univ.group(1) != "false":
            continue
        apis = re.findall(r'"(/api[^"]*)"', body)
        rp = re.search(r"routePattern:\s*\/(.+?)\/[,}]", body)
        modul_gerbang[key] = (apis, rp.group(1) if rp else None)

    profil = {}
    pblok = src[src.index("export const BUSINESS_PROFILES"):src.index("export const BUSINESS_CATEGORIES")]
    bagian = re.split(r"\n  (\w+): \{", pblok)
    for i in range(1, len(bagian), 2):
        body = bagian[i + 1]
        km = re.search(r'key:\s*"(\w+)"', body)
        mm = re.search(r"modules:\s*(.+?),\s*\n", body, re.S)
        if km and mm:
            profil[km.group(1)] = _ekspansi_modul(mm.group(1), konst)

    tipe_untuk_modul = {}
    for tipe, mods in profil.items():
        for mo in mods:
            tipe_untuk_modul.setdefault(mo, set()).add(tipe)
    return tipe_untuk_modul, modul_gerbang


TIPE_UNTUK_MODUL, MODUL_GERBANG = _parse_katalog()


def _pola_cocok(pola, rute):
    try:
        return re.search(pola.replace("\\/", "/"), rute) is not None
    except re.error:
        return rute.startswith(pola.replace("\\/", "/"))


def gerbang_vertikal(rute):
    """Modul non-universal yang menggerbangi rute ini."""
    mods = set()
    for key, (apis, rp) in MODUL_GERBANG.items():
        if any(rute == a or rute.startswith(a + "/") for a in apis):
            mods.add(key)
        elif rp and _pola_cocok(rp, rute):
            mods.add(key)
    return mods


def ditolak_vertikal(rute, business_type):
    """True bila middleware pasti menolak rute ini untuk businessType tsb."""
    if not business_type:
        return False
    return any(business_type not in TIPE_UNTUK_MODUL.get(mo, set())
               for mo in gerbang_vertikal(rute))


def business_type_tenant():
    """businessType toko dari sesi yang diuji (env KADAI_BUSINESS_TYPE menang)."""
    bt = os.environ.get("KADAI_BUSINESS_TYPE", "").strip()
    if bt:
        return bt
    if not TOK_MGR:
        return ""
    st, body, _ = panggil("/api/auth/session", TOK_MGR)
    try:
        d = json.loads(body)
    except Exception:  # noqa: BLE001
        return ""

    def cari(o):
        if isinstance(o, dict):
            v = o.get("businessType")
            if isinstance(v, str) and v:
                return v
            for x in o.values():
                r = cari(x)
                if r:
                    return r
        elif isinstance(o, list):
            for x in o:
                r = cari(x)
                if r:
                    return r
        return None

    return cari(d) or ""


def peran_diizinkan_get(rute):
    return peran_diizinkan(rute, "GET")


def catat(nama, lulus, detail=""):
    HASIL.append((nama, lulus, detail))
    print(f"{'LULUS' if lulus else 'GAGAL'}  {nama}{(' — ' + detail) if detail else ''}")


def temukan_rute():
    if len(sys.argv) > 1:
        return [b.strip() for b in Path(sys.argv[1]).read_text().splitlines() if b.strip()]
    if not API_DIR.is_dir():
        raise SystemExit(f"direktori rute tidak ditemukan: {API_DIR}")
    rute = []
    for f in API_DIR.rglob("route.ts"):
        rel = f.parent.relative_to(API_DIR).as_posix()
        rute.append("/api" + ("" if rel == "." else "/" + rel))
    return sorted(rute)


def normalisasi(rute):
    """Ganti segmen dinamis [id] dengan nilai contoh supaya bisa dipanggil."""
    return re.sub(r"\[[^\]]+\]", "cm0000000000000000000000", rute)


def panggil(rute, token=None, metode="GET", body=None):
    h = {"User-Agent": UA, "Accept": "application/json", "Origin": BASE}
    if token:
        h["Cookie"] = f"session={token}"
    if body is not None:
        h["Content-Type"] = "application/json"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + rute, headers=h, method=metode, data=data)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read(4000).decode("utf-8", "replace"), r.url
    except urllib.error.HTTPError as e:
        return e.code, e.read(4000).decode("utf-8", "replace"), e.url
    except Exception as e:  # noqa: BLE001 - koneksi/timeout
        return 0, str(e), ""


def sapuan_peran_get(peran_target, token, label, rute, tutup_vertikal=None):
    """Sapuan GET untuk satu peran. Ekspektasi diturunkan dari kode:
    - ("role", set)           -> set memuat peran: PASTI boleh (403 = tertolak
                                 keliru); set mengecualikan: PASTI 403 (selain
                                 403 = bocor)
    - ("auth"/"public", None) -> peran PASTI boleh (hanya butuh sesi / publik)
    - ("deny-all", None)      -> PASTI 403 untuk semua peran
    - None                    -> toleran (cukup tanpa 5xx/401)
    `tutup_vertikal` = rute yang ditolak middleware karena jenis usaha toko
    tidak memiliki modulnya; 403 di sana wajar (bukan pelanggaran RBAC).
    """
    galat, bocor, tolak, tutup_gerbang = [], [], [], []
    tutup_vertikal = frozenset(tutup_vertikal or ())
    harap403 = 0
    for r in rute:
        if any(r.startswith(p) for p in SHARED_SECRET_PREFIX):
            continue  # autentikasi shared secret, bukan sesi peran
        g = gate_rute(r, "GET")
        if g is None:
            pasti_boleh = pasti_larang = False
        elif g[0] == "role":
            pasti_larang = peran_target not in g[1]
            pasti_boleh = not pasti_larang
        elif g[0] == "deny-all":
            pasti_boleh, pasti_larang = False, True
        else:  # auth / public
            pasti_boleh, pasti_larang = True, False
        if pasti_larang:
            harap403 += 1
        st, body, _ = panggil(normalisasi(r), token)
        if st >= 500:
            galat.append(f"{r} HTTP {st}")
        elif st == 401:
            galat.append(f"{r} HTTP 401 sesi ditolak")
        elif pasti_larang and st != 403:
            bocor.append(f"{r} HTTP {st}")
        elif pasti_boleh and st == 403:
            if r in tutup_vertikal:
                tutup_gerbang.append(r)
            else:
                tolak.append(f"{r} HTTP 403 padahal {label} boleh di sini")
    print(f"  {label}: {len(rute)} rute diuji, {len(galat)} bermasalah, "
          f"{len(bocor)} bocor RBAC, {len(tolak)} tertolak keliru, "
          f"{len(tutup_gerbang)} ditutup gerbang vertikal, "
          f"{harap403} rute non-{label}")
    catat(f"sesi {label} tanpa 5xx/401 di semua rute", not galat,
          "; ".join(galat[:3]))
    catat(f"{label} WAJIB 403 di rute yang gate-nya mengecualikan {peran_target}",
          not bocor, "; ".join(bocor[:3]))
    catat(f"{label} tidak ditolak di rute yang gate-nya memuat {peran_target}",
          not tolak, "; ".join(tolak[:3]))


def main():
    rute = temukan_rute()
    if not rute:
        raise SystemExit("tidak ada rute untuk diuji")
    dinamis = [r for r in rute if "[" in r]
    statis = [r for r in rute if "[" not in r]
    print(f"BASE={BASE} rute={len(rute)} (statis {len(statis)}, dinamis {len(dinamis)})")
    if not TOK_MGR:
        raise SystemExit("KADAI_TOKEN_MANAGER wajib untuk uji rute dengan sesi")

    bocor, galat, tolak = [], [], 0
    for r in rute:
        if any(r.startswith(p) for p in SHARED_SECRET_PREFIX):
            continue
        st, body, _ = panggil(normalisasi(r))
        if r in ALLOW_ANON:
            catat(f"anon {r} publik sesuai desain", st == 200, f"HTTP {st}")
            continue
        if st == 200:
            bocor.append(r)
            catat(f"anon {r} TIDAK membocorkan data", False, f"HTTP 200 {body[:80]}")
        elif st >= 500:
            galat.append(f"{r} anon HTTP {st}")
        else:
            tolak += 1
    print(f"  anon: {tolak} rute tertutup, {len(bocor)} bocor, {len(galat)} 5xx "
          f"(dinamis ikut diuji dengan ID palsu)")
    catat(f"anon ditolak di {tolak} rute non-publik (0 bocor, 0 5xx)",
          not bocor and not galat, "; ".join((bocor + galat)[:3]))

    n_mgr = 0
    for r in rute:
        if any(r.startswith(p) for p in SHARED_SECRET_PREFIX):
            continue  # shared secret, bukan sesi peran (konsisten sapuan lain)
        n_mgr += 1
        st, body, _ = panggil(normalisasi(r), TOK_MGR)
        if st >= 500:
            galat.append(f"{r} HTTP {st}")
        elif st == 401:
            galat.append(f"{r} HTTP 401 sesi ditolak")
    print(f"  manager: {n_mgr} rute diuji (shared secret dilewati), {len(galat)} bermasalah")
    catat(f"sesi manager diterima di {n_mgr} rute & tanpa 5xx", not galat,
          "; ".join(galat[:3]))

    bt = business_type_tenant()
    tutup_vertikal = {r for r in rute if ditolak_vertikal(r, bt)}
    if MODUL_GERBANG:
        peta = {k: sorted(TIPE_UNTUK_MODUL.get(k, set())) for k in sorted(MODUL_GERBANG)}
        print(f"  vertikal: businessType={bt or 'UNKNOWN'} gerbang_modul={peta}")
        print(f"  vertikal: {len(tutup_vertikal)} rute ditutup gerbang jenis usaha")

    if not TOK_KASIR:
        raise SystemExit("KADAI_TOKEN_KASIR wajib untuk uji rute dengan peran kasir")
    sapuan_peran_get("CASHIER", TOK_KASIR, "kasir", rute, tutup_vertikal)
    for peran_target, token, label in PERAN_TAMBAHAN:
        if token:
            sapuan_peran_get(peran_target, token, label, rute, tutup_vertikal)

    if os.environ.get("KADAI_UJI_TULIS") == "1":
        if not (BASE.startswith("http://127.0.0.1") or BASE.startswith("http://localhost")):
            raise SystemExit(
                "KADAI_UJI_TULIS=1 HANYA untuk stack lokal; BASE=%s. "
                "Sapuan tulis menembak POST/PUT/PATCH/DELETE dan dilarang "
                "menyentuh apa pun selain 127.0.0.1/localhost." % BASE)
        print("  -- sapuan metode tulis (anon + tiap peran, body {}) --")
        galat_tulis, terbuka_tulis = [], []
        n_tulis = 0
        for r in rute:
            if any(r.startswith(p) for p in SHARED_SECRET_PREFIX):
                continue
            for metode in ("POST", "PUT", "PATCH", "DELETE"):
                if metode not in metode_di_rute(r):
                    continue
                n_tulis += 1
                st_a, _, _ = panggil(normalisasi(r), None, metode, {})
                if st_a >= 500:
                    galat_tulis.append(f"anon {metode} {r} HTTP {st_a}")
                elif 200 <= st_a < 300 and r not in WRITE_ANON_ALLOW:
                    terbuka_tulis.append(f"anon {metode} {r} HTTP {st_a}")
        print(f"  tulis(anon): {n_tulis} handler diuji, {len(galat_tulis)} 5xx, "
              f"{len(terbuka_tulis)} terbuka")
        catat("tulis: anon tidak menembus handler (tanpa 2xx/5xx)",
              not terbuka_tulis and not galat_tulis,
              "; ".join((terbuka_tulis + galat_tulis)[:3]))

        semua_peran = [("CASHIER", TOK_KASIR, "kasir")] + PERAN_TAMBAHAN
        for peran_target, token, label in semua_peran:
            if not token:
                continue
            galat_p, bocor_p, tolak_p = [], [], []
            n_p = 0
            for r in rute:
                if any(r.startswith(p) for p in SHARED_SECRET_PREFIX):
                    continue
                for metode in ("POST", "PUT", "PATCH", "DELETE"):
                    if metode not in metode_di_rute(r):
                        continue
                    g = gate_rute(r, metode)
                    if g is None:
                        continue  # tak terurai -> toleran
                    n_p += 1
                    if g[0] == "role":
                        pasti_larang = peran_target not in g[1]
                        pasti_boleh = not pasti_larang
                    elif g[0] == "deny-all":
                        pasti_larang, pasti_boleh = True, False
                    else:  # auth / public
                        pasti_larang, pasti_boleh = False, True
                    st, _, _ = panggil(normalisasi(r), token, metode, {})
                    if st >= 500:
                        galat_p.append(f"{label} {metode} {r} HTTP {st}")
                    elif st == 401:
                        galat_p.append(f"{label} {metode} {r} HTTP 401 sesi ditolak")
                    elif pasti_larang and st != 403:
                        bocor_p.append(f"{label} {metode} {r} HTTP {st}")
                    elif pasti_boleh and st == 403 and r not in tutup_vertikal:
                        tolak_p.append(f"{label} {metode} {r} HTTP 403 padahal boleh")
            print(f"  tulis({label}): {n_p} handler terklasifikasi diuji, "
                  f"{len(galat_p)} 5xx/401, {len(bocor_p)} bocor peran, "
                  f"{len(tolak_p)} tertolak keliru")
            catat(f"tulis: {label} tanpa 5xx/401 di handler tulis", not galat_p,
                  "; ".join(galat_p[:3]))
            catat(f"tulis: {label} WAJIB 403 di gate yang mengecualikan {peran_target}",
                  not bocor_p, "; ".join(bocor_p[:3]))
            catat(f"tulis: {label} tidak ditolak di handler auth/publik/berperan",
                  not tolak_p, "; ".join(tolak_p[:3]))

    lulus = sum(1 for _, ok, _ in HASIL if ok)
    print(f"RINGKASAN: {lulus}/{len(HASIL)} lulus")
    if lulus != len(HASIL):
        print("  gagal: " + "; ".join(f"{n} [{d}]" for n, ok, d in HASIL if not ok))
        sys.exit(1)


if __name__ == "__main__":
    main()