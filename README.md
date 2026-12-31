# Dashboard

A personal, Whoop-style view of Garmin data: three rings (Sleep, Recovery,
Battery), a page behind each, and a short AI summary of the day.

    Browser (React) -> /api/* on Vercel (keys live here) -> Garmin / Claude

## Setup

1. Create the four values listed in `.env.example`.
2. Local: put them in `.env.local`, then `npm install` and `npm run dev`.
3. Vercel: add them for Preview and Production, then redeploy.

`npm test` runs the server tests on made-up data.

## Sample data

A Vercel preview with no `GARMIN_PERSONAL_API_KEY` shows made-up numbers and
skips the passcode. Production never does, and adding the key turns it off. To
see it locally: `VERCEL_ENV=preview npm run dev`. It lives in `api/_lib/demo.js`.

## Where the numbers come from

| Ring | Garmin value |
|---|---|
| Sleep | Sleep score |
| Recovery | Body Battery at wake-up |
| Battery | Body Battery now, with today's training load underneath |

- Data comes from Garmin's official, read-only Personal API.
- Missing, invalid or implausible values are hidden, never shown as zero.
  Those rules live in `api/_lib/normalize.js`.
- Training load is the plain sum of Garmin's load for each activity. It is not
  Whoop strain. A `+` or "partial" means an activity had no load value.
- Training Readiness, Training Status and recovery time are absent because the
  Personal API does not provide them.
- Garmin results are cached for 5 minutes; the refresh button skips that.

## AI summary

`api/_lib/summarize.js` sends only the metrics shown in the app and recent
averages: no name, location or activity titles. It is written again when sleep,
recovery or activities change. If it fails, the rings still work.

## Upkeep

- The Garmin key expires after up to a year. The app says so when it does.
- Changing `APP_PASSCODE` or `SESSION_SECRET` signs out every device.
