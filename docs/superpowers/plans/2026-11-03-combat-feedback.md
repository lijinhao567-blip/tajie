# Combat Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add readable combat feedback and clear targeting/resource/power hints to the browser game approved by the user.

**Architecture:** Keep the existing immutable dispatch and save schema. Add resolveAction(state,action), returning the same final state plus an ordered, ephemeral event list containing isolated render snapshots. Commit/save the final state before playing short feedback frames; block duplicate inputs while presenting frames. Never persist transient animation frames.

**Tech Stack:** Existing classic JavaScript, CSS, Node test runner and Playwright. All project writes stay in D:/Desktop/Tajie.

## Task 1: Accurate combat events

- [x] Add tests first for per-hit HP loss/block absorption, poison action order, power gain, invalid actions and snapshot isolation.
- [x] Extend engine.js with resolveAction returning {state,events}; preserve dispatch outputs and existing save compatibility.
- [x] Run new and existing rule tests.

## Task 2: Player-facing feedback

- [x] Add browser regression scenarios for insufficient energy, targeting/cancel, floating damage/block/poison, persistent powers and reload while animating.
- [x] Update ui.js with canonical-save-before-animation, input locking, short ordered event playback, action cues and popups.
- [x] Add feedback.css and include it in the page. Respect reduced motion; prevent text effects from intercepting clicks.
- [x] Keep all cards and art assets as currently approved.

## Task 3: Verify and deliver

- [x] Verify desktop/mobile layout, existing full legal-click run, independent offline HTML and all combat tests.
- [x] Refresh outputs/塔界-美术试玩.html and save browser-visible screenshots.
- [x] Document completion and report the existing browser preview link; no APK changes in this phase.

