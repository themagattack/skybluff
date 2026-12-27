# Skybluff Theatre • v0.1.0

A standalone, installable Owlbear Rodeo visual-novel-style roleplay overlay. This directory does not modify the battlemap, scene tokens or existing Skybluff map app.

## Install

1. Open your Owlbear Rodeo profile and choose Add Extension.
2. Enter `https://themagattack.github.io/skybluff/theatre/manifest.json`.
3. Enable **Skybluff Theatre** in your room.
4. Open its action at the top left. The GM clicks **Start roleplay for everyone**. End roleplay from the overlay to restore the map for all.
5. If an overlay was dismissed on a particular device, reopen it with **Open theatre**.

## Standalone demo

Open https://themagattack.github.io/skybluff/theatre/ to try the controls without an Owlbear account. Choose GM demo or Player demo. Preview data is local, independent of Owlbear and the Skybluff map.

## Controls

Choose a background (tavern, darkened tavern, or current battlemap), select a puppet, show/hide, drag, scale, flip, or highlight it. GM can add characters using publicly reachable HTTPS image URLs, edit names, and assign PCs to players in the room. Unassigned PCs may be claimed by a player. Hide controls to focus on the scene. The sample art is illustrative and not the campaign's final character art. No microphone, chat, or animation rig is used. Puppet art is static and translucent PNG/WebP is recommended for user-supplied art.

Only shared stage data (not art files) is stored in namespaced Owlbear room metadata. The background frame of the GM processes authorized player commands using Owlbear broadcasts. This prototype assumes one GM; players may only control their claimed PC (this is cooperative tabletop software, not a security boundary).

## Development

This directory contains the deployable implementation (including the bundle). The sources live in src. Build using `npm ci`, then `npm run build`. The included visual assets are originally generated demo artwork. SDK version 3.1.0 is bundled locally.

Live multi-user Owlbear compatibility should be verified in a test room before a session.
