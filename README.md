# County rural health clinics

What rural health clinics does your county have? A single-page app for local newsrooms, built on the monthly Nebraska DHHS Rural Health Clinic Roster.

**Use it:** https://nebraska-journalism-ai.github.io/county-rural-health-clinics/

## What it shows

- Rural health clinics and the change since the last roster for every county, including the counties with none
- Each county's clinics with their city and licensee
- Clinics that opened or left the roster
- The licensees that run the most clinics

Everything you see can be downloaded as a CSV.

## How it works

Plain HTML, CSS and JavaScript with no build step. The app reads `data/latest.csv` and `data/previous.csv`, the two newest rosters. A workflow (`.github/workflows/refresh-data.yml`) runs on the 17th of each month, a day after [dhhs-rural-health-clinics](https://github.com/nebraska-journalism-ai/dhhs-rural-health-clinics) collects the new roster, copies the two newest snapshots here, checks them and commits them. You can also run it by hand from the Actions tab.

`app.js` starts with a `CONFIG` block that says how to read this roster (field names, kinds, what to count). The rest is the same engine the Workshop's other county apps use.

## Data

Source: Nebraska Department of Health and Human Services, [Rural Health Clinic Roster](https://dhhs.ne.gov/licensure/Documents/RHC%20Roster.pdf). Parsed monthly by [dhhs-rural-health-clinics](https://github.com/nebraska-journalism-ai/dhhs-rural-health-clinics). Check a surprising number against the state's roster before you publish it.

## License

Code is MIT licensed. Credit: Nebraska Journalism AI Workshop.
