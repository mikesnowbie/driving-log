---
title: Rewrite git history only after the tip is already clean
date: 2026-12-08
tags: [git, git-filter-repo, deploy, privacy]
---

# Rewrite git history only after the tip is already clean

## Problem

Old commits held personal data: real email addresses in the allowlist, first names as supervisor labels, coordinates near home, and a local hostname as the author email. The fix is a history rewrite with `git filter-repo`, which ends in a force push.

## The trap

A force push to `main` runs the deploy workflow, and that workflow deploys `firestore.rules`. If the rewrite runs while the tip still has the real allowlist, `--replace-text` swaps the real addresses for placeholders in the current rules too. The deploy then pushes rules that lock every real user out of a live app.

## What worked

1. Remove the data from the tip first, through normal pull requests (here, moving the allowlist into a Firestore collection). Merge, deploy, and test on real devices.
2. Close every open pull request, so nothing gets rebased onto old history.
3. Rewrite in a fresh clone outside any cloud-synced folder: `--sensitive-data-removal` with `--replace-text` for file contents, `--replace-message` for commit messages and trailers (`--replace-text` doesn't touch messages), and `--mailmap` for author and committer emails.
4. Prove the rewrite changes no files at the tip: compare `git rev-parse <old>^{tree}` with the new tip's tree. If you also drop a file with `--invert-paths`, diff `git ls-tree -r` of both and expect exactly that file.
5. Search every rewritten commit and message for the old strings, and run gitleaks.
6. Force push with `--force-with-lease` against the old tip SHA, and delete merged branches that still point at old commits.
7. Confirm the deploy, check the live site files and rules against the new tip, then retire the old local clone and re-clone, so it can't push the old history back.

## Limits

GitHub keeps `refs/pull/*` and the diffs on old pull request pages. Only a GitHub Support request removes those.
