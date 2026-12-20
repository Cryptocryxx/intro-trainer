# Intro-Trainer

Hör die ersten Sekunden eines Songs aus deiner Spotify-Playlist, stell das Erscheinungsjahr auf der Skala ein, deck auf und bewerte dich bei Titel und Interpret selbst. Songs, die nicht sitzen, kommen öfter dran.

Ausprobieren ohne Spotify: App starten und `?demo` an die Adresse hängen (ohne Ton).

## Was du brauchst

- Spotify Premium (ohne Premium spielt Spotify nichts ab)
- Node.js 20 oder neuer
- Eine eigene Playlist. Spotify-eigene Playlists wie „Today’s Top Hits“ oder „Daily Mix“ lassen sich nicht laden; kopier die Songs dann in eine eigene Playlist.

## 1. Spotify-App anlegen (5 Minuten)

1. <https://developer.spotify.com/dashboard> öffnen, einloggen, **Create app**.
2. Name und Beschreibung frei wählen.
3. Bei **Redirect URIs** genau das eintragen, mit Schrägstrich am Ende:
   - `http://127.0.0.1:5173/` (zum Testen am Computer)
   - später zusätzlich deine GitHub-Pages-Adresse, z. B. `https://DEINNAME.github.io/intro-trainer/`
4. Bei den APIs **Web API** und **Web Playback SDK** anhaken, speichern.
5. Die **Client ID** kopieren. Ein Client Secret brauchst du nicht.

Die App läuft im Personal-Tier: höchstens 5 Spotify-Konten können sich anmelden. Willst du Freunde dazunehmen, trag ihre Spotify-E-Mail im Dashboard bei deiner App unter **User Management** (bzw. **Users and Access**) ein.

## 2. Am Computer starten

```bash
npm install
npm run dev
```

Die Client ID der App „Intro-Trainer“ steht schon in `.env`. Nimmst du eine eigene Spotify-App, trag deren ID in `.env.local` ein (siehe `.env.example`).

Öffne **http://127.0.0.1:5173/**. Nicht `localhost`, das akzeptiert Spotify nicht als Weiterleitung.

## 3. Aufs Handy (GitHub Pages)

Der Handy-Browser braucht eine HTTPS-Adresse. Am einfachsten über GitHub Pages:

1. Neues GitHub-Repo anlegen (z. B. `intro-trainer`) und den Code auf `main` pushen.
2. Im Repo: **Settings › Pages › Source: GitHub Actions**.
3. Nach dem Push baut der Workflow die App. Die Adresse steht danach unter **Actions** bzw. **Settings › Pages**.
4. Diese Adresse (mit `/` am Ende) muss im Spotify-Dashboard als Redirect URI stehen. Für `https://cryptocryxx.github.io/intro-trainer/` ist das schon erledigt.

Tipp fürs iPhone: Erst im normalen Safari-Tab benutzen. Als Web-App auf dem Home-Bildschirm hat iOS einen eigenen Speicher, dort musst du dich noch mal anmelden.

## Wenn im Browser nichts abspielt

Das Spotify Web Playback SDK läuft offiziell auch in Handy-Browsern, macht aber manchmal Probleme (vor allem auf dem iPhone). Dann:

**Einstellungen › Abspielen über › Gerät wählen** und z. B. die Spotify-App auf dem Handy nehmen. Die App muss offen sein und kurz etwas abgespielt haben, damit sie in der Liste auftaucht. Achtung: Die Spotify-App zeigt den laufenden Song an.

## Spielen

- Der Song startet bei 0:00 und läuft, bis du pausierst oder aufdeckst. Kein Zeitlimit.
- **Jahr:** auf der Skala einstellen (wischen oder +/−).
- **Spracheingabe:** aufs Mikro tippen und z. B. „Africa von Toto, 1982“ sagen. Die App pausiert dabei die Musik, damit das Mikro den Song nicht mithört, stellt das Jahr ein und setzt Titel und Interpret auf Ja oder Nein. Liegt sie falsch, tippst du beim Aufdecken um. Geht in Chrome, Edge und Safari (iPhone: Siri muss an sein), nicht in Firefox. Bei englischen Titeln hilft oft Einstellungen › Spracheingabe versteht › Englisch.
- **Antwortzeit:** gemessen ab dem Moment, in dem der Song wirklich läuft, bis „Aufdecken“ oder bis zum Tippen aufs Mikro. Steht beim Aufdecken, am Rundenende (Schnitt und schnellster Song) und auf der Startseite.

## Regeln

- **Punkte pro Song:** Jahr genau 3, bis 2 Jahre daneben 2, bis 5 daneben 1. Titel gewusst 1, Interpret gewusst 1. Maximal 5.
- **Lernsystem:** Jahr höchstens 2 daneben und Titel und Interpret gewusst: Der Song steigt auf (fast sicher, dann sicher) und kommt erst nach Tagen wieder. Sonst wird er „wackelig“ und kommt in der nächsten Runde wieder.
- **Runden:** 10 Songs. Zuerst wackelige, dann neue, dann fällige. Jahrzehnte, in denen du schlecht bist, kommen öfter.

## Erscheinungsjahre

Spotify liefert das Datum des Albums, bei Best-ofs und Remastern also oft das falsche Jahr. Die App fragt deshalb im Hintergrund MusicBrainz nach dem frühesten Erscheinungsjahr derselben Aufnahme (über die ISRC) bzw. desselben Songs vom selben Interpreten. Das dauert etwa eine Sekunde pro Song. Ist das MusicBrainz-Jahr früher, gilt es; alle angepassten Songs siehst du unter **Playlist wechseln** und kannst sie dort ändern. Beim Aufdecken geht das über **Jahr falsch? Korrigieren**.

MusicBrainz liegt nicht immer richtig. Wenn ein Jahr komisch wirkt: korrigieren.

## Gut zu wissen

- Lernstand, Playlist und korrigierte Jahre liegen nur im Browser (localStorage). Anderer Browser oder anderes Gerät heißt: neuer Lernstand.
- Spotify meldet dich nach 6 Monaten ab; dann einfach neu anmelden.
- Spotifys Developer Policy verbietet Spiele und Quiz-Apps („Do not create a game, including trivia quizzes“). Für ein privates Lernwerkzeug ist das Risiko gering, schlimmstenfalls sperrt Spotify die Client ID. Veröffentlichen oder verkaufen solltest du die App so nicht.

## Entwicklung

```bash
npm test         # Logik-Tests (Punkte, Lernsystem, Titel-Bereinigung, MusicBrainz-Auswahl)
npm run build    # Typprüfung und Build nach dist/
```

Aufbau: `src/spotify/` (Anmeldung mit PKCE, Web API, Player), `src/lib/` (Spiellogik, MusicBrainz, Text), `src/ui/` (Bildschirme), `src/App.tsx` (Zustand und Ablauf).
