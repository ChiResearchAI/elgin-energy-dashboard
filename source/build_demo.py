"""Builds the evaluator demo page from the same sample building as the first working example.
Run from this folder:  RAW_DIR=../data/raw python3 build_demo.py
Meter readings are SYNTHETIC. Weather is real (NOAA GHCN-Daily)."""
import sys, os, json, base64, csv, datetime as dt, re
sys.path.insert(0, "../code")
import numpy as np, weather, sample_building as sb, analyze as an

b = sb.build(); D = b["days"]; n = len(D); iso = [d.isoformat() for d in D]; at = iso.index
test = an.detection_test(b, trials=200)
k = b["kwh"].reshape(542, n, 24)
# Same planted fault and data gap as the first working example, so the numbers agree with the proposal's figures.
evt, e0 = int(np.where(b["ctrl"] == 23)[0][8]), at("2026-11-09")
for d in range(4):
    k[evt, e0 + d, 21:] += 14; k[evt, e0 + d + 1, :6] += 14
gapc, gapd = np.where(b["ctrl"] == 9)[0], at("2026-11-21")
main = an.daily(b).sum(0) * (1 + np.random.default_rng(7).normal(0, .002, n))
k[gapc, gapd, 9:15] = 0
C = an.daily(b); B = C.sum(0); subs = B.copy(); B[gapd] = main[gapd]
X = an.design(b); bp, bs, bf = an.run(X, B); fits = [an.run(X, C[c]) for c in range(24)]
w0, r0 = at("2026-11-01"), at("2026-10-25")

def split(total, shape):
    """Whole-number hourly values that add up exactly to the daily total."""
    raw = shape / shape.sum() * total; f = np.floor(raw); short = int(round(total - f.sum()))
    f[np.argsort(raw - f)[::-1][:short]] += 1
    return f.astype(int)
h = np.arange(24); open_ = ((h >= 7) & (h < 21)).astype(float)
gasd, watd = np.round(b["gas"]).astype(int), np.round(b["water"]).astype(int)
gash = np.array([split(gasd[i]*10, np.maximum(0, 55 - b["temp"][i]) + .6 + .4*open_) for i in range(n)])      # tenths of a therm
wath = np.array([split(watd[i], .05 + open_*(.03 + b["occ"][i])) for i in range(n)])

# Wind and precipitation: DuPage Airport, the published station that reports both
obs = {}
for r in csv.reader(open(f"{weather.RAW}/USW00094892.csv")):
    if r[2] in ("PRCP", "AWND") and r[5] == "" and r[1] >= "20250101": obs[(r[1], r[2])] = int(r[3])
key = lambda d, e: obs.get((d.strftime("%Y%m%d"), e))
wx = weather.daily()
R = lambda a, d=0: [None if x is None or np.isnan(x) else (round(float(x), d) if d else int(round(float(x)))) for x in a]
sens = [f"C{c+1:02d}-{j+1:02d}" for c in range(24) for j in range(int((b['ctrl'] == c).sum()))]
raw = np.round(k[:, r0:n].astype(float) * 1000); assert raw.max() < 65000
raw = raw.astype("<u2"); raw[gapc, gapd - r0, 9:15] = 65535
data = dict(start=iso[0], n=n, hi=R(b["hi"], 1), lo=R(b["lo"], 1), src=[wx[d][2][0] if d in wx else "-" for d in D], occ=R(b["occ"], 2),
  wind=[None if key(d, "AWND") is None else round(key(d, "AWND")/10*2.23694, 1) for d in D], rain=[None if key(d, "PRCP") is None else round(key(d, "PRCP")/254, 2) for d in D],
  elec=R(B), exp=R(bp), gas=gasd.tolist(), water=watd.tolist(), eh=R(k.sum(0).ravel()), gh=gash.ravel().tolist(), wh=wath.ravel().tolist(),
  areas=sb.AREAS, ctrl=[R([None if c == 9 and i == gapd else C[c, i] for i in range(n)]) for c in range(24)],
  w0=w0, r0=r0, cexp=[R(fits[c][0][w0:], 1) for c in range(24)], csd=[R(fits[c][1][w0:], 2) for c in range(24)],
  evt=e0, gapd=gapd, sens=sens, main=R(main[w0:]), subs=R(subs[w0:]), test=test, align=weather.alignment_report())
page = open("page.html").read()
font = base64.b64encode(open("font/package/files/schibsted-grotesk-latin-wght-normal.woff2", "rb").read()).decode()
page = page.replace("/*CSS*/", open("style.css").read().replace("FONTDATA", font))
page = page.replace("/*DATA*/null", json.dumps(data, separators=(",", ":"))).replace("/*RAW*/", base64.b64encode(raw.tobytes()).decode())
page = page.replace("/*APP*/", open("app.js").read())
open("index.html", "w").write(page); print("index.html", len(page))
