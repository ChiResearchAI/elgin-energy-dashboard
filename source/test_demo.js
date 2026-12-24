// Browser checks for the demo. Run: npm i playwright-core && node test_demo.js   (needs Google Chrome)
const { chromium } = require("playwright-core"), path = require("path");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log((v ? "PASS  " : "FAIL  ") + n, v ? "" : x); };
  const p = await b.newPage({ viewport: { width: 1360, height: 850 } }), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("request", r => { if (!/^(file|data|blob):/.test(r.url())) errs.push("network " + r.url()); });
  await p.goto("file://" + path.resolve(process.argv[2] || "index.html"));
  const ev = f => p.evaluate(f), text = () => ev(() => document.querySelector("#main").innerText);

  // Agreement with the proposal's figures
  const q = await ev(() => { const s = story("2026-11"); return [s.ch, s.g26, s.g25, s.exp, s.b26, s.b25, GAS.base, bill("2026-11").all, D.test.rows.map(r => Math.round(r.submeter / 2) + "/" + Math.round(r.building / 2)).join()]; });
  ok("November finding matches the proposal", Math.round(q[0]) === -27 && q[1] === 2737 && q[2] === 3732 && Math.round(q[3]) === 2761 && Math.round(q[4]) === 327 && Math.round(q[5]) === 444 && q[6] === 55, q);
  ok("November cost is $14,247", Math.round(q[7]) === 14247, q[7]);
  ok("Detection table matches the proposal", q[8] === "67/2,89/2,100/2,100/6,100/43" || q[8] === "67/2,89/2,100/2,100/6,100/42", q[8]);

  // Numbers agree with their source readings
  ok("Hourly gas and water add up to every daily total", await ev(() => seq(0, END).every(i => Math.abs(sum(hours("gas", i)) - D.gas[i]) < .01 && sum(hours("water", i)) === D.water[i])));
  ok("Circuit readings add up to each controller's day", await ev(() => seq(D.w0, END).every(i => seq(1, 24).every(c => D.ctrl[c - 1][i] == null || Math.abs(sum(mine(c).map(j => sum(seq(0, 23).map(h => circ(j, i, h))))) - D.ctrl[c - 1][i]) < .8))));
  ok("Nine alerts: four trace to C24-09, five have no single cause", await ev(() => { const a = alerts(), c = a.map(cause); return a.length === 9 && c.filter(x => x && x.s === "C24-09").length === 4 && c.filter(x => !x).length === 5; }));

  // Every page, at several clock dates, for both roles and with the extra building and utility on
  const junk = [];
  for (const now of ["2026-11-02", "2026-11-09", "2026-11-22", "2026-12-01", "2026-12-10"]) for (const x of [0, 1]) junk.push(...await p.evaluate(([now, x]) => {
    const o = []; S.now = idx(now); S.b2 = S.solar = !!x; S.role = x ? "Viewer" : "Administrator"; S.outage = !!x;
    if (x) U.solar = { n: "Solar production", u: "kWh" };
    for (const b of x ? ["2", "all"] : ["1"]) for (const u of x ? ["solar", "water"] : ["elec", "gas"]) for (const v of ["hourly", "daily", "weekly"]) for (const k of Object.keys(PG)) {
      Object.assign(S, { b, u, cu: u, view: v, page: k, from: S.now - 40, to: S.now, span: x ? "month" : "year", rel: x ? "both" : "elec" }); draw();
      if (/NaN|undefined|Infinity/.test($("#main").innerHTML)) o.push([now, k, u, v].join());
    } return o;
  }, [now, x]));
  ok("No broken values on any page", !junk.length, junk.slice(0, 6));
  ok("Every report month reads cleanly", await ev(() => { Object.assign(S, { now: END, b: "1", b2: false, solar: false, outage: false, role: "Administrator", page: "report" }); return seq(1, 11).every(i => { S.mon = "2026-" + String(i).padStart(2, "0"); draw(); return !/NaN|undefined/.test($("#main").innerText); }); }));
  ok("Every RFP checklist button lands on something that exists", await ev(() => RFP.flatMap(x => x[1]).every(x => { S.page = x[3]; draw(); return !x[4] || !!$("#" + x[4]); })));

  // The tour, by keyboard only
  await p.evaluate(() => { history.replaceState(null, "", "#start"); }); await p.reload();
  await p.focus("[data-tour='0']"); await p.keyboard.press("Enter"); let hl = 0;
  for (let i = 0; i < 8; i++) { hl += await ev(() => $$(".hl").length); if (process.env.SHOTS) { await p.waitForTimeout(80); await p.screenshot({ path: `${process.env.SHOTS}/tour${i}.png` }); } await p.keyboard.press("Enter"); }
  ok("Tour runs start to finish by keyboard, with a highlight at each stop", hl === 8 && await ev(() => $("#tour").hidden), hl);

  // Actions
  await p.click("#n-usage"); await p.focus("#uch svg"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Enter");
  ok("Opening a day shows its hours", await p.$eval("#k-view", e => e.value) === "hourly");
  await p.click("#n-cost"); await p.fill("#billv", "11500"); await p.click("[data-act=bill]");
  ok("An entered bill is marked Actual", /bill has arrived: \$11,500\s+Actual/.test(await text()));
  await p.fill("#r-kwh", "0.12"); await p.keyboard.press("Tab"); ok("Changing a rate changes the estimate", !/14,247/.test(await p.$eval("h1", e => e.innerText)));
  await p.click("#n-setup"); await p.fill("#k-limP", "30"); await p.keyboard.press("Tab");
  ok("Changing the alert limit changes the alerts", !/\b9 alerts/.test(await text())); ok("Changes are logged", /Alert limits changed/.test(await text()) && /Electric bill/.test(await text()));
  await p.selectOption("#k-role", "Viewer"); ok("A viewer cannot change settings", await p.$eval("#k-limP", e => e.disabled)); await p.selectOption("#k-role", "Administrator");
  await p.click("#n-checks"); await p.click("[data-act=outage]"); await p.click("#n-overview"); ok("A silent source is marked Out of date", /Out of date/.test(await text()));
  await p.click("#n-lab"); await p.click("[data-csv=lab]"); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("[data-act=save]")]);
  ok("The class data downloads as CSV", /sample-lab/.test(dl.suggestedFilename())); await p.click("[data-act=close]");
  ok("No page errors and no network requests", !errs.length, errs.slice(0, 3));
  await b.close(); console.log(bad ? bad + " failed" : "All checks passed"); process.exit(bad ? 1 : 0);
})();
