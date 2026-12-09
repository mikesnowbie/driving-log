---
title: GitHub Pages deploy fails with "No artifacts named github-pages"
date: 2026-12-07
tags: [github-actions, github-pages, ci]
---

# GitHub Pages deploy fails with "No artifacts named github-pages"

## Symptom

Push deploys failed three times in a row at `actions/deploy-pages` with "No artifacts named github-pages were found", even though `actions/upload-pages-artifact` had just succeeded in the same job.

## Cause

`deploy-pages` finds the artifact by name through the ListArtifacts API, and it does not retry. Right after an upload in the same job, that list can still be empty. Upgrading from v4 to v5 did not change this.

## Fix

Split the work into a `build` job that uploads and a `deploy` job that `needs: build`, the same shape as GitHub's own Pages starter workflow. By the time the second job starts, the artifact is listed. See `.github/workflows/deploy.yml`.

## Also learned along the way

- **The `github-pages` environment only accepts `main`.** A deploy change can't be tested from a branch. Test it after merge, or with `gh workflow run deploy.yml --ref main`.
- **Push runs can start late.** One push run started 8 minutes after the merge. Check the run list before dispatching a manual run, or expect two runs; with `concurrency: pages` and `cancel-in-progress: false` they queue safely.
