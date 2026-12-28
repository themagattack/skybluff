# Skybluff Theatre • v0.3.1

A native, temporary puppet presentation layer over the existing Owlbear Rodeo scene. It does not modify the scene's saved map or tokens.

## Install / update

1. Open your Owlbear Rodeo profile and choose Add Extension.
2. Enter `https://themagattack.github.io/skybluff/theatre/manifest.json`.
3. Enable **Skybluff Theatre** in your room.
4. Open its action at the top left. The GM clicks **Start roleplay for everyone**.
5. The puppets remain in the foreground while you use the real Owlbear map. Open the action again to manage them. End roleplay from the action to hide the puppets for all.
6. Reload your room for an update. If the previous version is stuck, leave the room and disable/re-enable the extension using the same manifest URL.

## What's new in v0.3.1

Flazzle and Suska now use transparent cutouts based on their supplied Skybluff character illustrations. Existing cast positions and custom image URLs are retained. The generic adventurer remains a sample.

## What's new in v0.3

The previous fullscreen browser overlay is removed because it could obscure the scene and block Owlbear controls. On startup, the extension closes the legacy modal. Each connected client now creates temporary, locked, hit-disabled images using Owlbear's local scene API. The artwork is on the foreground pointer layer and compensates for that user's camera position and zoom, without changing the map camera. Position and scale update periodically, so very fast pan/zoom may cause a small tracking lag. The extension removes its own temporary images when roleplay ends or the user hides them locally; it never deletes saved scene items. The room metadata namespace and cast schema are retained. The toolbar popover contains all editing controls.

## Standalone demo

Open https://themagattack.github.io/skybluff/theatre/ to try the controls without an Owlbear account. Choose GM demo or Player demo. The preview has a simulated grid scene and movable tokens for testing map pan/zoom and screen-anchored puppets; this is not your live Owlbear scene. Preview data is local, independent of Owlbear and the Skybluff map.

## Controls

Select a puppet, show/hide, position it with the presets or horizontal/vertical sliders, resize, flip or highlight its label. GM can add characters using publicly reachable HTTPS image URLs with CORS enabled, edit names, and assign PCs to players in the room. Unassigned PCs may be claimed by a player. The default NPC images are based on the original campaign artwork; the generic adventurer is illustrative. No microphone, chat, or animation rig is used. Puppet art is static and translucent PNG/WebP is recommended for user-supplied art.

Only shared stage data (not art files) is stored in namespaced Owlbear room metadata. The background frame of the GM processes authorized player commands using Owlbear broadcasts. This prototype assumes one GM; players may only control their claimed PC (this is cooperative tabletop software, not a security boundary).

## Development

This directory contains the deployable implementation (including the bundle). The sources live in src. Build using `npm ci`, then `npm run build`. Test with `npm test`. The included assets include the two campaign NPC cutouts and originally generated demo artwork. SDK version 3.1.0 is bundled locally.

The SDK scene calls and camera compensation are covered by mocked SDK tests. Live Owlbear compatibility should be verified before a session.
