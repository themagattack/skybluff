# Skybluff Theatre • v0.2.0

A screen-anchored, transparent roleplay puppet overlay for Owlbear Rodeo. It does not modify the battlemap, scene tokens, or existing Skybluff map app.

## Install / update

1. Open your Owlbear Rodeo profile and choose Add Extension.
2. Enter `https://themagattack.github.io/skybluff/theatre/manifest.json`.
3. Enable **Skybluff Theatre** in your room.
4. Open its action at the top left. The GM clicks **Start roleplay for everyone**.
5. The puppets remain in the foreground while you use the real Owlbear map. Open the action again to manage them. End roleplay from the action to hide the overlay for all.
6. Existing installations should pick up the code on a room reload. If Owlbear caches the extension, refresh/re-enable it using the same manifest URL.

## What's new in v0.2

The fullscreen visual overlay has no background or controls and sets Owlbear's `disablePointerEvents: true`, `hidePaper: true` and `hideBackdrop: true` modal options. It is intentionally non-interactive so the underlying scene receives input. Puppets remain at screen-relative positions while the map pans and zooms. The action popover contains all editing controls: cast, visibility, flip, highlight, size, horizontal/vertical position and placement presets. Show/hide locally doesn't alter the shared cast. The v1 room metadata namespace and cast schema are retained. The old optional scene background is no longer rendered in the live overlay.

## Standalone demo

Open https://themagattack.github.io/skybluff/theatre/ to try the controls without an Owlbear account. Choose GM demo or Player demo. The preview has a simulated grid scene and movable tokens for testing map pan/zoom and screen-anchored puppets; this is not your live Owlbear scene. Preview data is local, independent of Owlbear and the Skybluff map.

## Controls

Select a puppet, show/hide, position it with the presets or horizontal/vertical sliders, resize, flip or highlight it. GM can add characters using publicly reachable HTTPS image URLs, edit names, and assign PCs to players in the room. Unassigned PCs may be claimed by a player. The sample art is illustrative and not the campaign's final character art. No microphone, chat, or animation rig is used. Puppet art is static and translucent PNG/WebP is recommended for user-supplied art.

Only shared stage data (not art files) is stored in namespaced Owlbear room metadata. The background frame of the GM processes authorized player commands using Owlbear broadcasts. This prototype assumes one GM; players may only control their claimed PC (this is cooperative tabletop software, not a security boundary).

## Development

This directory contains the deployable implementation (including the bundle). The sources live in src. Build using `npm ci`, then `npm run build`. Test with `npm test`. The included visual assets are originally generated demo artwork. SDK version 3.1.0 is bundled locally.

The SDK modal configuration and isolated frontend functionality are covered by local tests. Live pointer passthrough and multi-user behavior inside Owlbear itself should be verified in a test room before a session.
