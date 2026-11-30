# Audio, enemy moves, progression and card art

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Address four user-reported gaps in the browser game: music/sound, clear enemy move effects, capped permanent growth and proper card illustrations.

**Architecture:** Keep offline browser delivery and existing saves. Add procedural original music/SFX with persisted volume settings; expose pure enemy move descriptions from rules; add capped meta upgrades and end-of-run currency; integrate23 AI card illustrations without baking text into images. All writes/art/temp/cache stay in D:/Desktop/Tajie.

**Approved progression:** light permanent growth with caps, keeping deck strategy central.

## Work
- [ ] Engine: pure enemy action info and capped talents/currency, save migration, no duplicated rewards; tests first.
- [ ] Audio: pentatonic exploration theme, more rhythmic battle theme and boss theme; card/hit/block/poison/coin/win/loss cues; mute/volume; browser gesture activation; no background playback in hidden tabs.
- [ ] Card art:23 separately generated illustrations matching existing ink/jade/gold style; preserve originals and prompts onD; encode web assets without changing pixels.
- [ ] UI: current move inspection plus other enemy moves, accurate predicted health loss; cultivation menu/currency/results/next-run upgrades; illustrated cards and richer frames.
- [ ] Verify engine migration/cost caps/currency, audio rendered signal and settings, move display, card asset loading, desktop/mobile/full-run/offline file.
- [ ] Refresh browser preview and standalone HTML; document remaining real-device testing.
