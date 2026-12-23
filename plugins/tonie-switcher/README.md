# Tonie Switcher

A TeddyCloud plugin for choosing what a Tonie or custom tag plays, and putting it back again. It's made for phones and also works on a computer. It's available in English and German, and follows TeddyCloud's language setting.

[Deutsche Anleitung](#deutsch)

![The Tonie Switcher list](preview.png)

## What it does

- Shows every Tonie and custom tag TeddyCloud knows, with a search box.
- Sets a tag to any TAF file in your TeddyCloud library.
- Puts a tag back to what it played before, from any phone or computer.
- Optionally offers the official stories you already have saved, so one of your Tonies can play another one's story. This is off until you turn it on under **Options**.

It contains no audio, and it only talks to your own TeddyCloud.

## Install

1. Copy the `tonie-switcher` folder into TeddyCloud's `plugins` folder, so that you have `plugins/tonie-switcher/plugin.json`. In Docker that is `/teddycloud/data/www/plugins`.
2. Reload the TeddyCloud web page. **Tonie Switcher** appears in the **Tonies** menu.

The page also works on its own, which gives more room on a phone: `http://<your TeddyCloud>/plugins/tonie-switcher/index.html`

## Use

1. Tap a Tonie, choose what it should play and tap **Switch**.
2. Take any Tonie off the box and hold one ear for about 3 seconds, until you hear a sound. Wait for the second sound.
3. Put the Tonie on and leave it until the light is solid green.

To undo it, choose **Official story** (or **Original audio** for a custom tag), tap **Put it back**, and do steps 2 and 3 again.

## What it changes in TeddyCloud

- **When you switch a tag:** its `source`, and `nocloud`, which is turned on so the Tonies cloud can't replace the audio.
- **When you put it back:** both go back to what they were.
- **To remember what was there:** it keeps a small file, `custom_img/tonie-switcher.json`, on your TeddyCloud. It holds the tag IDs you've switched and what they played before. If that file can't be written, only the device you used remembers, and the page tells you so.

It doesn't change or delete any audio files.

## Good to know

- Putting an official story back may download it again from the Tonies cloud, even if a copy is in your library. That needs a working cloud connection for that Tonie.
- To keep official stories in your library, leave **Cache content** and **Cache to library** on in TeddyCloud's settings. The page warns you if they're off.
- Files that look damaged (no track times) are left out of the lists.
- If your boxes use different content folders, a **Toniebox** menu appears at the top.
- If you use the TeddyCloud login, log in there first.
- Inside TeddyCloud, the page follows TeddyCloud's light or dark theme. On its own, it follows your device.
- Streams and TAP playlists that are already set are shown and can be restored, but can't be picked from the list.

## Tested with

TeddyCloud 0.7.1, with and without its login, and with two boxes using different content folders (simulated). The way it switches audio has been tried on one real Toniebox. Reports about other versions and boxes are welcome.

## Uninstall

Put your switched tags back first (use the **Switched** filter), then delete `plugins/tonie-switcher` and `custom_img/tonie-switcher.json`.

## Another language

All the wording is in `text.js`. Copy the `en` block, change the language code and translate the values.

---

<a id="deutsch"></a>

# Tonie Switcher (Deutsch)

Ein TeddyCloud-Plugin, mit dem du auswählst, was ein Tonie oder eigener Tag abspielt, und ihn wieder zurückstellst. Es ist für Handys gemacht und läuft auch am Computer. Die Sprache richtet sich nach der Einstellung in TeddyCloud.

## Installation

1. Kopiere den Ordner `tonie-switcher` in den Ordner `plugins` von TeddyCloud, sodass `plugins/tonie-switcher/plugin.json` vorhanden ist. In Docker ist das `/teddycloud/data/www/plugins`.
2. Lade die TeddyCloud-Seite neu. **Tonie Switcher** erscheint im Menü **Tonies**.

Die Seite funktioniert auch direkt: `http://<deine TeddyCloud>/plugins/tonie-switcher/index.html`

## Benutzung

1. Tippe auf einen Tonie, wähle den Inhalt aus und tippe auf **Umstellen**.
2. Nimm den Tonie von der Box und halte ein Ohr etwa 3 Sekunden lang gedrückt, bis ein Ton kommt. Warte auf den zweiten Ton.
3. Stelle den Tonie auf die Box und warte, bis das Licht dauerhaft grün leuchtet.

Zum Rückgängigmachen wählst du **Offizielle Geschichte** (bei eigenen Tags **Ursprünglicher Inhalt**), tippst auf **Zurückstellen** und wiederholst die Schritte 2 und 3.

## Was in TeddyCloud geändert wird

- **Beim Umstellen:** `source` und `nocloud`. `nocloud` wird eingeschaltet, damit die Tonies-Cloud den Inhalt nicht ersetzt.
- **Beim Zurückstellen:** Beide Werte werden wiederhergestellt.
- **Als Gedächtnis:** Die kleine Datei `custom_img/tonie-switcher.json` enthält die IDs der umgestellten Tags und ihren vorherigen Inhalt.

Audiodateien werden weder geändert noch gelöscht.

## Gut zu wissen

- Beim Zurückstellen lädt TeddyCloud die offizielle Geschichte eventuell neu aus der Tonies-Cloud, auch wenn eine Kopie in der Bibliothek liegt.
- Geschichten anderer Tonies werden erst angeboten, wenn du das unter **Optionen** einschaltest.
- Wenn du die TeddyCloud-Anmeldung nutzt, melde dich zuerst dort an.
- Getestet mit TeddyCloud 0.7.1. Das Umstellen selbst wurde an einer echten Toniebox ausprobiert.

---

Not affiliated with Boxine GmbH or tonies®. MIT License.
