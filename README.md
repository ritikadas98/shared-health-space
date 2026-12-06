# Shared health space

Concept prototype. Not an OpenAI product.

## What it is

This is a concept prototype of a shared health space in ChatGPT Health. The patient owns the space. Family members help, and the patient chooses what each of them sees.

The story and the data are made up. There is no real patient data. The app makes no network calls. There is no real AI: replies come from fixed data and rules, so the same records always give the same result.

## The 5-minute path for a reviewer

1. Open the app and tap "Take the 3-minute tour". It has six steps and points at one thing to tap at a time.
2. On a laptop, the app sits in a phone frame. The side panel next to it has explain mode, which gives the reason behind each screen. Tap a tag in the panel to read one line of reason. The panel also switches between Clara (the helper) and Stevie (the patient).
3. On a phone there is no side panel. The menu at the top right holds "Why this screen", the switch between Clara and Stevie, and the tour.
4. After the tour, open the other tabs. People has who sees what and the two views. Chats has the follow-up questions, and Records has the way to add a record.

Screenshots of every screen, at 390 px and 1440 px, are in `screenshots/final/`.

## How to run

You need Node 20 or newer.

```
npm ci
npm run dev
```

Unit tests:

```
npm test
```

End-to-end tests. These build the app and run it in Chromium with Playwright. If Playwright has no browser yet, run `npx playwright install chromium` once.

```
npm run e2e -- --trace off
```

## Deploy

The app deploys to GitHub Pages with the included workflow, `.github/workflows/deploy.yml`. It is built for the base path `/shared-health-space/` and the repository `ritikadas98/shared-health-space`.

Push from your own machine:

```
git init
git add .
git commit -m "Shared health space concept prototype"
git branch -M main
git remote add origin https://github.com/ritikadas98/shared-health-space.git
git push -u origin main
```

Then, on GitHub, open Settings > Pages and set Source to GitHub Actions. The workflow runs on every push to `main`.

The live URL will be https://ritikadas98.github.io/shared-health-space/.

## Font credit

Handwriting on the prescription drawing: Caveat, Copyright 2014 The Caveat Project Authors (https://github.com/googlefonts/caveat), licensed under the SIL Open Font License 1.1. The licence is in src/assets/fonts/Caveat-OFL.txt.
