# Leihverwaltung

A TeddyCloud plugin for lending Tonie figures. Pick a figure by its picture, enter who has it and when it is due, and keep track of returns and history.

## What it does

- Shows all Tonie figures known to your TeddyCloud, with their pictures and episode titles.
- Lend a figure: choose the figure, enter the person, due date (optional) and a note (optional).
- Shows current loans with an **Overdue** marker, and a history of returned figures.
- Talks only to your own TeddyCloud (`/api/getTagIndex`); no cloud service or external server is used.

## Install

1. Download `Leihverwaltung-<version>.zip` from the latest release.
2. Unzip it into TeddyCloud's `plugins` folder so that you get `plugins/Leihverwaltung/plugin.json`. In Docker that is `/teddycloud/data/www/plugins`.
3. Reload the TeddyCloud web page. **Leihverwaltung** appears in the **Tonies** menu.

On TeddyCloud versions without the plugin upload API, copy the folder manually as described above. The plugin then shows up immediately; no restart is needed.

## Use

1. Open **Leihverwaltung** in the **Tonies** menu.
2. Click a figure, enter who has it and optionally a due date and note.
3. Click **Verleihen**. The figure appears under **Aktuell verliehen**.
4. When it comes back, click **Zurück** – the entry moves to the history.

## Good to know

- The loan data is stored in the browser (`localStorage`), per device/browser. It is not synced between devices and not shared with other users.
- Figures and pictures come from your own TeddyCloud; a tag without a name ("Unbekannter Tag") is not listed.
- The plugin is self-contained: it needs no external files or API keys.

## Tested with

TeddyCloud 0.7.1 (manual installation).

## Uninstall

Click **Zurück** on open loans first if you want to keep them in the history, then delete `plugins/Leihverwaltung` and clear the browser's site data if desired.
