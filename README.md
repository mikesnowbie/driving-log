# Driving log

A shared log for a new driver's supervised practice hours. Two parents start and stop drives from their own phones, and every minute counts as day or night based on the actual sunset.

**[Try the demo](https://mikesnowbie.github.io/driving-log/)** · **[Build your own](docs/setup.md)**

<p>
  <img src="docs/images/demo-home.png" alt="Home screen: 18 hours logged, 12.7 day and 5.3 night, progress bars, a Start drive button, and a list of drives" width="32%">
  <img src="docs/images/demo-stop.png" alt="Stopping a drive: end time, road conditions, and an optional note" width="32%">
  <img src="docs/images/demo-dark.png" alt="The same home screen in dark mode" width="32%">
</p>

*Every drive shown here is invented.*

## Three copies of one app

- **My family's copy is private.** We use it for real drives. It runs at a different address, only our accounts can open it, and this repository holds none of our drives.
- **The demo is for you.** It is the same app on its own database with invented drives, and needs no sign-in. Start a drive, stop it, edit or delete anything. You get your own copy of the data, and it resets every night.
- **Your copy would be yours.** I don't offer accounts on mine. If the demo looks useful, the [setup guide](docs/setup.md) walks you through running your own with your own Firebase project.

## Why I built it

Ohio asks teens to log 50 hours of supervised driving, at least 10 of them at night, before they can get a license. Two of us share the supervising. I wanted one tap to start and stop a drive from either phone, one total we both see, and night minutes that follow the real sunset instead of a fixed clock time. (The app keeps the log. Ohio still wants its own [signed fifty-hour affidavit](https://www.bmv.ohio.gov/dl-gdl.aspx) at the driving test.)

## What it does

- Starts and stops a live drive, or adds a past one with exact times or just a date and length
- Rescues a drive that someone forgot to stop
- Splits each drive into day and night minutes from sunrise and sunset at your home location
- Shows progress toward 50 hours total and 10 at night, and when the permit expires
- Records the supervisor, road conditions, and notes, all editable later
- Exports to CSV and prints a summary
- Syncs live between phones and installs to the home screen

## How it works

```mermaid
flowchart LR
  subgraph private["Private copy"]
    phones["Family phones"] --> live["Firebase Hosting"]
    live --> livedb[("Live Firestore<br/>allowed accounts only")]
  end
  subgraph public["Public demo"]
    visitors["Visitors"] --> pages["GitHub Pages"]
    pages --> demodb[("Demo Firestore<br/>one copy per visitor")]
    reset["Nightly reset"] --> demodb
  end
```

It is plain HTML, CSS, and JavaScript, with no framework and no build step. `app.js` is the app, `sun.js` works out sunrise and sunset, and every Firebase call goes through one small module. The demo is the same app with a different version of that module. When a change is merged, GitHub Actions runs the tests and then publishes both copies.

## How it was built

I built this with AI coding agents: Claude Code wrote the code, and Codex reviewed the pull requests. I set the goals, made the product and security calls, and judged the results by using the app on our phones, by tests, and by reading the diffs.

The reviews earned their place. Some of what they caught:

- **Script injection.** Notes and names went into the page unescaped. It was one of 20 findings when I had an agent audit the first working version, all fixed in [PR #2](https://github.com/mikesnowbie/driving-log/pull/2).
- **Half-saved drives.** Ending a drive took two separate writes, so a dropped connection could leave it both finished and still running. Now both are saved together or not at all.
- **Lost settings.** Codex found a save that could wipe the supervisor list, in [PR #3](https://github.com/mikesnowbie/driving-log/pull/3).
- **A demo that didn't always reset.** Codex noticed that a page left open overnight kept old data if the nightly job didn't run, in [PR #21](https://github.com/mikesnowbie/driving-log/pull/21).

I also keep [notes on what went wrong and why](docs/solutions/), so the next session, human or agent, doesn't repeat it.

## Privacy and security

- **Only listed people get in.** The database rules check a verified Google email against a private list. The list isn't in this repository, and the app itself can't read it.
- **Everything else is denied by default**, and tests run the rules against a local database on every pull request.
- **The demo can't reach the real log.** It has its own Firebase project, and both the publish step and the tests refuse a demo that contains anything from the live project's settings.
- **Demo visitors can't see or spoil each other's data.** The rules keep each visitor to their own copy.
- **Only named files are published**, the private copy is served with a strict content security policy, and GitHub Actions are pinned to exact versions.
- **The Firebase keys in the code are meant to be public.** They identify a project and don't grant access; the rules do that.

[SECURITY.md](SECURITY.md) covers dependencies and known advisories.

## Documentation

- [Set up your own copy](docs/setup.md), including local development and the data model
- [How the demo works](docs/demo.md)
- [Lessons learned](docs/solutions/)

## License

[MIT](LICENSE). Take it, change it, and safe driving.
