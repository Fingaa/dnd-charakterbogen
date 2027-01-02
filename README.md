\# D\&D 5e (2024) Charakterbogen – Deutsch



Deutschsprachiger D\&D-5e-(2024)-Charakterbogen als Web-App (PWA) für PC und Handy. Du kannst ihn direkt im Browser nutzen und bei Bedarf über den Browser als App/Verknüpfung ablegen.



> \*\*Hinweis:\*\* Dies ist ein privates Fan-/Spielzeug-Projekt für den Spieltisch und ersetzt keine offiziellen Regelbücher.



\## Funktionen im Überblick

\* \*\*Multi-Charakter \& Stammdaten:\*\* Mehrere Charaktere anlegen, wechseln, duplizieren und löschen. \*\*Fixit „Flick“ Glitchnibbler\*\* ist als Standardcharakter hinterlegt. Die Stammdaten auf dem Bogen sind schreibgeschützt (`readonly`/`disabled`), damit man sie nicht versehentlich verstellt – Änderungen laufen gezielt über den Bearbeiten-Dialog.

\* \*\*Rettungswürfe \& Fertigkeiten:\*\* Rettungswürfe (inkl. Todesrettungswürfen und Zauberplätze-Kurzübersicht) und Fertigkeiten sind in einer Karte zusammengefasst. Über die Suchleiste (z. B. \*Wahrnehmung\*) siehst du sofort das passende Attribut und den Bonus. Mit `✎` / `Auto` lassen sich einzelne Werte manuell überschreiben oder zurücksetzen.

\* \*\*Sitzungs-Logbuch:\*\* Eigener Tab pro Charakter für Sessions, Orte, NPCs, offene Quests und Zusammenfassungen – inklusive Suche und neuem Eintrag per Klick.

\* \*\*Zauber-Datenbank \& Eigene Zauber:\*\* Durchsuchbare Datenbank mit Zaubertricks bis Grad 9 (inkl. \*Strahl der Übelkeit\*). In der Datenbank wird nicht direkt gewirkt; du übernimmst Zauber auf den Charakterbogen und nutzt dort Zauberplätze sowie die Detailansicht. Fehlende Zauber lassen sich über das Formular ergänzen.

\* \*\*Waffen (38) \& Regeln:\*\* Alle 38 Standardwaffen (2024) inklusive Meisterschaften und eine klickbare Regelübersicht für den Spieltisch.

\* \*\*Sync \& Fixit:\*\* Teilen-Link für den schnellen Wechsel zwischen Geräten, JSON-Export/-Import als Backup sowie Reparatur- und Cache-Werkzeuge.



\## Einrichtung mit GitHub Pages

1\. Entpacke die ZIP-Datei, sodass `index.html`, `style.css`, `data-de.js`, `app.js`, `manifest.json`, `sw.js` und `README.md` direkt im Hauptverzeichnis des Repositories liegen.

2\. Öffne im Repository \*\*Settings → Pages\*\*.

3\. Wähle unter \*\*Build and deployment\*\* den Branch `main` und den Ordner `/ (root)` und speichere.

4\. Nach dem Build ist die Seite unter `https://<dein-name>.github.io/<repo-name>/` erreichbar.



\## Datenspeicherung \& Tipps

\* \*\*Lokaler Speicher:\*\* Alle Änderungen (Charaktere, Zauberplätze, Logbuch, eigene Zauber) landen im `localStorage` des jeweiligen Browsers – es gibt keinen automatischen Cloud-Sync ohne dein Zutun.

\* \*\*Gerätewechsel / Backup:\*\* Nutze im Tab \*\*Sync\*\* den JSON-Export vor größeren Pausen oder den Teilen-Link für einen einzelnen Charakter.

\* \*\*Alte Stände / Cache:\*\* Wenn nach einem Update noch alte Daten oder Ansichten auftauchen, hilft unter \*\*Sync\*\* der Cache-Reset bzw. das Zurücksetzen.

\* \*\*Kein Geheimnis-Speicher:\*\* Da ein öffentliches GitHub-Repository für alle sichtbar ist, gehören keine sensiblen Daten in Notizen oder Logbücher.



## Version 1.0.0

* Lange Rast, Trefferwürfel und Zustände nach Regeln 2024; Hilfen bei 0 TP und Konzentration.
* Bedienbar mit Touch, Maus und Tastatur; Rückgängig-Knopf und „?“-Erklärungen.
* Alle Dateien hochladen, auch `hilfen.js` und die Icons.
