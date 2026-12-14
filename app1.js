// Geometrie  trojúhelníku
const L = 210;
const ODMOCNINA_3 = Math.sqrt(3);
const VR = { x: 35,  y: 220 };
const VG = { x: 245, y: 220 };
const VB = { x: 140, y: 220 - (L * ODMOCNINA_3) / 2 };

// Přednastavené kombinace vah
const PREDVOLBY = {
    prumer: { r: 1 / 3, g: 1 / 3, b: 1 / 3 },
    luma:   { r: 0.299, g: 0.587, b: 0.114 },
    r:      { r: 1, g: 0, b: 0 },
    g:      { r: 0, g: 1, b: 0 },
    b:      { r: 0, g: 0, b: 1 }
};

// Odkazy na prvky ze stránky
const svg = document.getElementById("trojuhelnikSvg");
const posuvnyBod = document.getElementById("posuvnyBod");
const platnoPuvodni = document.getElementById("platnoPuvodni");
const platnoVysledek = document.getElementById("platnoVysledek");
const ctxPuvodni = platnoPuvodni.getContext("2d", { willReadFrequently: true });
const ctxVysledek = platnoVysledek.getContext("2d");

const hodnotaR = document.getElementById("hodnotaR");
const hodnotaG = document.getElementById("hodnotaG");
const hodnotaB = document.getElementById("hodnotaB");
const rovniceR = document.getElementById("rovniceR");
const rovniceG = document.getElementById("rovniceG");
const rovniceB = document.getElementById("rovniceB");
const textSoucet = document.getElementById("textSoucet");
const poznamkaLuma = document.getElementById("poznamkaLuma");

const vstupSoubor = document.getElementById("vstupSoubor");
const vyberPredlohy = document.getElementById("vyberPredlohy");
const tlacitkoReset = document.getElementById("tlacitkoReset");
const tlacitkaPredvoleb = document.querySelectorAll("#skupinaPredvoleb button");

// Aktuální stav aplikace
let vahy = { r: 0.299, g: 0.587, b: 0.114 };
let puvodniData = null;
let vyslednaData = null;
let tahneSe = false;

// Formát čísla na 3 desetinná místa
function formatujCislo(cislo) {
    return cislo.toFixed(3).replace(".", ",");
}

// Zaokrouhlení vah na tisíciny tak, aby zobrazený součet vždy vyšel 1,000
function pripravTextVah(w, nazevPredvolby) {
    if (nazevPredvolby === "prumer") {
        return { r: "0,333", g: "0,333", b: "0,333" };
    }

    const tisiciny = [w.r * 1000, w.g * 1000, w.b * 1000];
    const cele = [
        Math.floor(tisiciny[0]),
        Math.floor(tisiciny[1]),
        Math.floor(tisiciny[2])
    ];
    const zbytek = 1000 - (cele[0] + cele[1] + cele[2]);

    // Přičtení zbývající tisíciny k položkám s největší desetinnou částí
    const poradi = [0, 1, 2];
    poradi.sort(function (a, b) {
        return (tisiciny[b] - cele[b]) - (tisiciny[a] - cele[a]);
    });

    for (let i = 0; i < zbytek; i++) {
        cele[poradi[i]] += 1;
    }

    return {
        r: formatujCislo(cele[0] / 1000),
        g: formatujCislo(cele[1] / 1000),
        b: formatujCislo(cele[2] / 1000)
    };
}

// Převod vah (wR, wG, wB) na souřadnice v SVG
function vahyNaSvg(w) {
    return {
        x: w.r * VR.x + w.g * VG.x + w.b * VB.x,
        y: w.r * VR.y + w.g * VG.y + w.b * VB.y
    };
}

// Najde nejbližší bod na úsečce AB (kdyz je mimo trojúhelník)
function nejblizsiBodNaUsecce(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const delkaNaDruhou = abx * abx + aby * aby;
    let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / delkaNaDruhou;

    if (t < 0) t = 0;
    if (t > 1) t = 1;

    return {
        x: a.x + t * abx,
        y: a.y + t * aby
    };
}

// Přímý výpočet vah ze souřadnic bodu v SVG
function spocitejHrubeVahy(x, y) {
    const u = (x - VR.x) / L;
    const v = (VR.y - y) / L; // osa y v SVG směřuje dolů

    const wB = (2 * v) / ODMOCNINA_3;
    const wG = u - v / ODMOCNINA_3;
    const wR = 1 - u - v / ODMOCNINA_3;

    return { r: wR, g: wG, b: wB };
}

// Převod souřadnic kurzoru (s ořezem na hrany)
function svgNaVahy(px, py) {
    let w = spocitejHrubeVahy(px, py);

    // Pokud je některá váha záporná, bod je mimo trojúhelník -> promítneme ho na nejbližší hranu
    if (w.r < 0 || w.g < 0 || w.b < 0) {
        const bod = { x: px, y: py };
        const kandidati = [
            nejblizsiBodNaUsecce(bod, VR, VG),
            nejblizsiBodNaUsecce(bod, VG, VB),
            nejblizsiBodNaUsecce(bod, VB, VR)
        ];

        let nejlepsi = kandidati[0];
        let minVzdalenost = Infinity;

        for (let i = 0; i < kandidati.length; i++) {
            const dx = kandidati[i].x - px;
            const dy = kandidati[i].y - py;
            const d = dx * dx + dy * dy;
            if (d < minVzdalenost) {
                minVzdalenost = d;
                nejlepsi = kandidati[i];
            }
        }
        w = spocitejHrubeVahy(nejlepsi.x, nejlepsi.y);
    }

    // Ošetření drobných záporných chyb ze zaokrouhlení na součet 1
    w.r = Math.max(0, w.r);
    w.g = Math.max(0, w.g);
    w.b = Math.max(0, w.b);

    const soucet = w.r + w.g + w.b || 1;
    return {
        r: w.r / soucet,
        g: w.g / soucet,
        b: w.b / soucet
    };
}

// Zvýraznění aktivního tlačítka předvolby
function zvyrazniPredvolbu(aktivniKlic) {
    for (let i = 0; i < tlacitkaPredvoleb.length; i++) {
        const tlacitko = tlacitkaPredvoleb[i];
        if (tlacitko.dataset.predvolba === aktivniKlic) {
            tlacitko.classList.add("btn-primary");
        } else {
            tlacitko.classList.remove("btn-primary");
        }
    }
}

// Přepočet všech pixelů na stupně šedi podle vztahu Y = wR*R + wG*G + wB*B
function prevedNaSedou() {
    if (!puvodniData || !vyslednaData) return;

    const vstup = puvodniData.data;
    const vystup = vyslednaData.data;
    const wR = vahy.r;
    const wG = vahy.g;
    const wB = vahy.b;

    for (let i = 0; i < vstup.length; i += 4) {
        const jas = Math.round(wR * vstup[i] + wG * vstup[i + 1] + wB * vstup[i + 2]);
        vystup[i]     = jas;
        vystup[i + 1] = jas;
        vystup[i + 2] = jas;
        vystup[i + 3] = vstup[i + 3]; // zachování průhlednosti
    }

    ctxVysledek.putImageData(vyslednaData, 0, 0);
}

// Aktualizace polohy bodu, textů vah, rovnice i samotného obrazu
function nastavVahy(noveVahy, nazevPredvolby) {
    vahy = noveVahy;

    const pozice = vahyNaSvg(vahy);
    posuvnyBod.setAttribute("cx", pozice.x.toFixed(2));
    posuvnyBod.setAttribute("cy", pozice.y.toFixed(2));

    const texty = pripravTextVah(vahy, nazevPredvolby);
    hodnotaR.textContent = texty.r;
    hodnotaG.textContent = texty.g;
    hodnotaB.textContent = texty.b;
    rovniceR.textContent = texty.r;
    rovniceG.textContent = texty.g;
    rovniceB.textContent = texty.b;

    textSoucet.textContent = "Součet = " + formatujCislo(vahy.r + vahy.g + vahy.b);

    const jeLuma = (nazevPredvolby === "luma") ||
        (texty.r === "0,299" && texty.g === "0,587" && texty.b === "0,114");

    poznamkaLuma.style.display = jeLuma ? "block" : "none";
    zvyrazniPredvolbu(jeLuma ? "luma" : nazevPredvolby);

    prevedNaSedou();
}

// Vykreslení vestavěné zkušební předlohy
function vykresliPredlohu(typ) {
    const sirka = 640;
    const vyska = 420;
    platnoPuvodni.width = sirka;
    platnoPuvodni.height = vyska;
    platnoVysledek.width = sirka;
    platnoVysledek.height = vyska;

    if (typ === "kruhy") {
        // Neutrální šedé pozadí (128, 128, 128)
        ctxPuvodni.fillStyle = "rgb(128, 128, 128)";
        ctxPuvodni.fillRect(0, 0, sirka, vyska);

        const kruhy = [
            { x: 185, y: 165, r: 95, barva: "rgb(255, 0, 0)" },
            { x: 455, y: 165, r: 95, barva: "rgb(0, 255, 0)" },
            { x: 320, y: 285, r: 95, barva: "rgb(0, 0, 255)" }
        ];

        for (let i = 0; i < kruhy.length; i++) {
            const k = kruhy[i];
            ctxPuvodni.beginPath();
            ctxPuvodni.arc(k.x, k.y, k.r, 0, Math.PI * 2);
            ctxPuvodni.fillStyle = k.barva;
            ctxPuvodni.fill();
            ctxPuvodni.lineWidth = 3;
            ctxPuvodni.strokeStyle = "#ffffff";
            ctxPuvodni.stroke();
        }
    } else {
        // Horní polovina: barevné spektrum se stínováním
        const spektrum = ctxPuvodni.createLinearGradient(0, 0, sirka, 0);
        spektrum.addColorStop(0.00, "#ff0000");
        spektrum.addColorStop(0.17, "#ffff00");
        spektrum.addColorStop(0.33, "#00ff00");
        spektrum.addColorStop(0.50, "#00ffff");
        spektrum.addColorStop(0.67, "#0000ff");
        spektrum.addColorStop(0.83, "#ff00ff");
        spektrum.addColorStop(1.00, "#ff0000");
        ctxPuvodni.fillStyle = spektrum;
        ctxPuvodni.fillRect(0, 0, sirka, 210);

        const stinovani = ctxPuvodni.createLinearGradient(0, 0, 0, 210);
        stinovani.addColorStop(0, "rgba(255,255,255,0.40)");
        stinovani.addColorStop(0.5, "rgba(255,255,255,0)");
        stinovani.addColorStop(1, "rgba(0,0,0,0.45)");
        ctxPuvodni.fillStyle = stinovani;
        ctxPuvodni.fillRect(0, 0, sirka, 210);

        // Spodní polovina: čisté základní a sekundární barvy (R, G, B, Y, C, M)
        const barvy = [
            "#ff0000", "#00ff00", "#0000ff",
            "#ffff00", "#00ffff", "#ff00ff"
        ];
        const sirkaPruhu = sirka / barvy.length;
        for (let i = 0; i < barvy.length; i++) {
            ctxPuvodni.fillStyle = barvy[i];
            ctxPuvodni.fillRect(i * sirkaPruhu, 210, sirkaPruhu, 210);
        }
    }

    puvodniData = ctxPuvodni.getImageData(0, 0, sirka, vyska);
    vyslednaData = ctxVysledek.createImageData(sirka, vyska);
    prevedNaSedou();
}

// Přepočet polohy myši v okně na souřadnice uvnitř SVG
function zpracujPohybMysi(udalost) {
    const obdelnik = svg.getBoundingClientRect();
    const sx = ((udalost.clientX - obdelnik.left) / obdelnik.width) * 280;
    const sy = ((udalost.clientY - obdelnik.top) / obdelnik.height) * 250;
    nastavVahy(svgNaVahy(sx, sy), null);
}

// Ovládání tažení bodu v trojúhelníku
svg.addEventListener("pointerdown", function (udalost) {
    tahneSe = true;
    svg.setPointerCapture(udalost.pointerId);
    posuvnyBod.style.cursor = "grabbing";
    zpracujPohybMysi(udalost);
});

svg.addEventListener("pointermove", function (udalost) {
    if (tahneSe) {
        zpracujPohybMysi(udalost);
    }
});

svg.addEventListener("pointerup", function (udalost) {
    tahneSe = false;
    svg.releasePointerCapture(udalost.pointerId);
    posuvnyBod.style.cursor = "grab";
});

// Kliknutí na tlačítka rychlých předvoleb
for (let i = 0; i < tlacitkaPredvoleb.length; i++) {
    tlacitkaPredvoleb[i].addEventListener("click", function () {
        const klic = this.dataset.predvolba;
        const p = PREDVOLBY[klic];
        nastavVahy({ r: p.r, g: p.g, b: p.b }, klic);
    });
}

// Nahrání vlastního obrázku ze zařízení
vstupSoubor.addEventListener("change", function (udalost) {
    const soubor = udalost.target.files[0];
    if (!soubor) return;

    const ctecka = new FileReader();
    ctecka.onload = function (e) {
        const obrazek = new Image();
        obrazek.onload = function () {
            const maxRozmer = 1000;
            let sirka = obrazek.naturalWidth;
            let vyska = obrazek.naturalHeight;

            // Velké obrázky se zmenší, aby přepočet při tažení bodu zůstal plynulý
            if (sirka > maxRozmer || vyska > maxRozmer) {
                const meritko = maxRozmer / Math.max(sirka, vyska);
                sirka = Math.round(sirka * meritko);
                vyska = Math.round(vyska * meritko);
            }

            platnoPuvodni.width = sirka;
            platnoPuvodni.height = vyska;
            platnoVysledek.width = sirka;
            platnoVysledek.height = vyska;

            ctxPuvodni.drawImage(obrazek, 0, 0, sirka, vyska);
            puvodniData = ctxPuvodni.getImageData(0, 0, sirka, vyska);
            vyslednaData = ctxVysledek.createImageData(sirka, vyska);
            prevedNaSedou();
        };
        obrazek.src = e.target.result;
    };
    ctecka.readAsDataURL(soubor);
});

// Přepnutí zkušební předlohy
vyberPredlohy.addEventListener("change", function () {
    vstupSoubor.value = "";
    vykresliPredlohu(vyberPredlohy.value);
});

// Reset aplikace do výchozího stavu
tlacitkoReset.addEventListener("click", function () {
    vstupSoubor.value = "";
    vyberPredlohy.value = "spektrum";
    vykresliPredlohu("spektrum");
    nastavVahy({ r: PREDVOLBY.luma.r, g: PREDVOLBY.luma.g, b: PREDVOLBY.luma.b }, "luma");
});

// Spuštění po načtení stránky
vykresliPredlohu("spektrum");
nastavVahy({ r: PREDVOLBY.luma.r, g: PREDVOLBY.luma.g, b: PREDVOLBY.luma.b }, "luma");