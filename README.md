# Giardino delle Abitudini

App web in italiano per coltivare le abitudini come un giardino: ogni giorno rispettato fa crescere una foglia e la pianta passa da seme a germoglio, foglie, fiore e frutto.

Fatta per Matthias Dantone — Istituto Tecnico Buonarroti, Trento.

## Funzioni

- **Una pianta per abitudine**: scrivi il nome, scegli il colore del fiore e premi *Pianta*.
- **Crescita vera in SVG**: la pianta è disegnata con codice SVG (vaso, fusto, foglie, petali, frutti), nessuna immagine presa dal web. Le foglie disegnate seguono i giorni fatti.
- **Segna oggi**: un tocco su *Segna oggi come fatto* aggiunge una foglia; tocca di nuovo per correggere.
- **Serie di giorni di fila**: serie attuale e record per ogni pianta; la serie non si azzera finché il giorno non è finito.
- **Resoconto del mese**: calendario con intensità per giorno, giorni attivi, giorni completi, attività segnate, serie più lunga del mese e una riga per ogni abitudine. Puoi cambiare mese con le frecce.
- **Dati sul dispositivo**: tutto è salvato in `localStorage` con la chiave `giardino-abitudini-v1`. Nessun account, nessun server, nessuna chiave o segreto nel codice.
- **Telefono e computer**: layout responsivo, pulsanti grandi, testi leggibili.

## Struttura

```
index.html      pagina unica
css/styles.css  stili
js/app.js       logica, disegno SVG, salvataggio
```

## Avvio in locale

Apri `index.html` nel browser, oppure servi la cartella:

```bash
python3 -m http.server 3000
```

e vai su `http://localhost:3000`.

## Pubblicazione

Il sito è pubblicato con GitHub Pages dal ramo `main`, cartella principale:

https://matthiasdantone-3ds.github.io/GiardinoAbitudini/
