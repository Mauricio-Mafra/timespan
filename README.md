# timespan

timespan is a static web app that turns phases, tasks and milestones into a calendar and a Gantt view, which you can export as PNG or PDF. Everything runs in the browser and is saved to localStorage.

**Live:** https://mauricio-mafra.github.io/timespan/

Pushes to `main` deploy to GitHub Pages (`.github/workflows/deploy.yml`). To smoke-test the live site:

```sh
BASE_URL=https://mauricio-mafra.github.io/timespan/ npx playwright test smoke
```

```sh
npm i
npm run dev
npm test
npm run e2e
```
