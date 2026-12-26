/*
 * Pruebas de la interfaz en un Chrome sin ventana, con pantalla de celular y de escritorio.
 * Necesita puppeteer (npm i puppeteer en otra carpeta y NODE_PATH apuntando a ella) y la página servida por http:
 *   npx http-server -p 8125 .      y luego      node tests/interfaz.js
 */
"use strict";
const assert = require("assert");
const puppeteer = require("puppeteer");
const URL = process.env.URL || "http://127.0.0.1:8125/";
const espera = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const bien = (c, m) => { assert.ok(c, m); ok++; console.log("  ✓ " + m); };
(async () => {
  const nav = await puppeteer.launch({ args: ["--no-sandbox"] });
  for (const modo of ["celular", "escritorio"]) {
    console.log("· " + modo);
    const pg = await nav.newPage(); const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    pg.on("console", m => { if (m.type() === "error") errores.push(m.text()); });
    if (modo === "celular") await pg.emulate(puppeteer.KnownDevices["Pixel 5"]); else await pg.setViewport({ width: 1366, height: 900 });
    await pg.goto(URL, { waitUntil: "networkidle0" });
    await pg.evaluate(() => localStorage.clear()); await pg.reload({ waitUntil: "networkidle0" });
    await pg.click("[data-hacer=ejemplo]"); await pg.click("[data-hacer=completo]"); await pg.$eval('button[data-panel="medidas"]', b => b.click()); await espera(200);
    bien(await pg.$eval("#g-diag svg", s => s.querySelectorAll("circle").length > 40), "el gráfico de diagnóstico dibuja los datos del ejemplo");
    const ancho = await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    bien(ancho, "no hay desborde horizontal");
    await pg.$eval('button[data-panel="ajuste"]', b => b.click());
    await pg.click("#ajustar");
    await pg.waitForFunction(() => !document.getElementById("ajustar").disabled && !document.getElementById("ajuste-res").classList.contains("oculto"), { timeout: 60000 });
    const t = await pg.$eval("#tabla-params", e => e.textContent);
    bien(/Theis|Hantush/.test(t) && /transmisividad/.test(t), "el ajuste muestra la tabla de parámetros");
    const comp = await pg.$eval("#comparacion", e => e.textContent);
    bien(/Theis46[23]/.test(comp.replace(/\s/g, "")), "Oude Korendijk: Theis da T ≈ 463 m²/d en la comparación");
    await pg.$eval('button[data-panel="recta"]', b => b.click()); await espera(300);
    bien(await pg.$$eval("#cj-pozos svg.grafico", s => s.length) === 2, "Cooper-Jacob dibuja un gráfico por piezómetro");
    await pg.$eval('button[data-panel="metodologia"]', b => b.click()); await espera(300);
    bien(await pg.$$eval("#metodologia .katex", k => k.length) > 20, "la metodología renderiza las ecuaciones");
    // ejemplo con recuperación
    await pg.$eval('button[data-panel="datos"]', b => b.click());
    await pg.select("#ejemplo", "hardinxveld"); await espera(300);
    bien(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "sin desborde horizontal con un ejemplo de nombre largo");
    await pg.$eval('button[data-panel="recta"]', b => b.click()); await espera(300);
    const rec = await pg.$eval("#rec-pozos", e => e.textContent);
    bien(/1[.\s]?32\d|1\s?324|1324/.test(rec.replace(/\u00a0/g, "")), "Hardinxveld: la recuperación da T ≈ 1324 m²/d");
    // Neuman en el ejemplo de Lohman
    if (modo === "escritorio") {
      await pg.$eval('button[data-panel="datos"]', b => b.click());
      await pg.select("#ejemplo", "lohman"); await espera(300);
      await pg.$eval('button[data-panel="ajuste"]', b => b.click());
      bien(await pg.$eval("#m-neuman", e => e.checked && !e.disabled), "Neuman queda marcado en el ejemplo de Lohman");
      await pg.click("#ajustar");
      await pg.waitForFunction(() => !document.getElementById("ajustar").disabled && !document.getElementById("ajuste-res").classList.contains("oculto"), { timeout: 120000 });
      const c2 = await pg.$eval("#comparacion", e => e.textContent);
      bien(/Neuman/.test(c2) && /drenaje diferido|mejora/.test(c2), "Lohman: la comparación favorece a Neuman");
      await pg.screenshot({ path: "/tmp/pb-escritorio.png", fullPage: false });
    } else {
      await pg.$eval('button[data-panel="datos"]', b => b.click()); await espera(200);
      await pg.screenshot({ path: "/tmp/pb-celular.png", fullPage: true });
    }
    bien(errores.length === 0, "sin errores en la consola" + (errores.length ? ": " + errores.join(" | ") : ""));
    await pg.close();
  }
  await nav.close();
  console.log("\n" + ok + " pruebas de interfaz bien");
})().catch(e => { console.error("FALLA:", e.message); process.exit(1); });
