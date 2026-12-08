# Regelungstechnik-Labor

Interaktive Begleitung zur Vorlesung Regelungstechnik: 16 Kapitel, 35 Versuche. Alles läuft im Browser, ohne Server und ohne Internet.

```
npm install
npm run dev      # Entwicklung, http://localhost:5180
npm run build    # erzeugt dist/index.html
```

`dist/index.html` ist eine einzige Datei. Sie läuft per Doppelklick, in ILIAS oder auf jedem Webserver. Einzelne Versuche lassen sich verlinken, etwa `index.html#schwingversuch`.

## Aufbau

- `src/kapitel/kNN.ts`: ein Kapitel mit seinen Versuchen. Ein Versuch besteht aus Text, Aufgaben und `bau(b)`.
- `src/buehne.ts`: Regler, Messwerte und Ablauf eines Versuchs
- `src/plot.ts`: Diagramme mit Ablesecursor und ziehbaren Griffen
- Die Simulation selbst steckt im Paket `@klaus-liebler/control-sim` (`c:\repos\npm-packages`).

## Veröffentlichen

Im Hochschulnetz oder über VPN:

```powershell
.\deploy\deploy.ps1              # prüfen, bauen, ausrollen
.\deploy\deploy.ps1 -NurPruefen  # ändert nichts
.\deploy\deploy.ps1 -Zurueck     # vorige Version wieder einspielen
```

Ziel ist https://liebler.iui.hs-osnabrueck.de/rtlab/. Das Skript ändert auf dem Server nur `/var/www/rtlab` und `/etc/nginx/liebler.d/rtlab.conf`. Scheitert ein Schritt, kommt der vorige Stand zurück.

Abschalten: `ssh liebler "sudo rm /etc/nginx/liebler.d/rtlab.conf && sudo systemctl reload nginx"`
