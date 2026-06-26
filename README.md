# FindJobAi

Automated LinkedIn job scraper that evaluates job listings against your profile using AI, then writes ranked results to Google Sheets daily.

![Workflow Overview](./FindJobAi-Flow.png "Automated Job Search Workflow")

## How it works

```
LinkedIn (via Apify) → Deduplicate against Sheet → AI Evaluation (OpenRouter) → Google Sheets
```

1. Scrapes LinkedIn jobs using an Apify actor based on your `apify_input.json` search config
2. Reads your Google Sheet to filter out already-processed jobs
3. Sends each new job through OpenRouter (Nvidia by default) to generate a summary and a match % against your profile in `resume.txt`
4. Appends results to Google Sheets with: title, company, location, posted date, link, employment type, match %, summary

## Prerequisites

- Node.js v16+
- An [Apify](https://apify.com) account with API key
- An [OpenRouter](https://openrouter.ai) account with API key
- A Google Cloud Service Account with access to Google Sheets

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/aminenass/FindJobAi.git
cd FindJobAi
```

### 2. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your keys:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `APIFY_API_KEY` | Yes | Your Apify account API key |
| `OPENROUTER_API_KEY` | Yes | Your OpenRouter account API key |
| `OPENROUTER_MODEL` | No | Model to use (default: `nvidia/nemotron-3-nano-30b-a3b:free`) |
| `SPREADSHEET_ID` | Yes | Google Sheet ID from its URL |
| `RATE_LIMIT_DELAY_MS` | No | Delay between AI calls in ms (default: `2000`) |
| `DEBUG_MODE` | No | Set to `true` to skip scraping and load a local JSON file instead |

### 3. Google Service Account

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project (or select an existing one)
3. Enable the **Google Sheets API**
4. Go to **IAM & Admin → Service Accounts** → Create a service account
5. Under **Keys**, click **Add Key → Create new key → JSON** — this downloads a credentials file
6. Rename the downloaded file to `gcp_credentials.json` and place it at the project root
7. Open your Google Sheet → Share it with the service account email (looks like `name@project.iam.gserviceaccount.com`) with **Editor** access

Your sheet must have a header row in **row 1** — data is appended starting from **row 2**.

### 4. Apify input

Create `apify_input.json` at the root to configure your LinkedIn job search (keywords, location, filters). You can build the input from the [Apify actor page](https://console.apify.com/actors/hKByXkMQaC5Qt9UMN/input), then copy the JSON here.

### 5. Candidate profile

Edit `resume.txt` with your skills and experience. The AI uses this file to calculate the match percentage for each job.

## Running manually

```bash
node main.js
# or
npm start
```

Output is printed to the console.

### Debug mode

To test without scraping, set `DEBUG_MODE=true` in your `.env`. The app will skip Apify and load jobs from `sample_jobs.json` instead — a mock file included in the repo with realistic job data. This lets you test the full AI evaluation and Google Sheets pipeline without spending Apify credits.

```bash
# .env
DEBUG_MODE=true
```

## Automating with Task Scheduler (Windows)

`run_daily.bat` is a batch script that runs the app and appends all output to `logs.txt`:

```bat
@echo off
cd /d "C:\path\to\FindJobAi"
node main.js >> logs.txt 2>&1
```

### Setting up Task Scheduler

1. Open **Task Scheduler** (search it in the Start menu)
2. Click **Create Basic Task**
3. Give it a name, e.g. `FindJob Daily`
4. Set the trigger to **Daily** at your preferred time (e.g. 8:00 AM)
5. Set the action to **Start a program**
6. In **Program/script**, browse to and select `run_daily.bat`
7. In **Start in**, paste the full project folder path:
   ```
   C:\path\to\FindJobAi
   ```
8. Finish and verify the task shows as **Enabled**

The script will now run automatically every day, scrape fresh LinkedIn jobs, evaluate them against your profile, and update your Google Sheet — with no manual action needed. Check `logs.txt` anytime to review past runs.

## Dependencies

- [apify-client](https://www.npmjs.com/package/apify-client) — LinkedIn job scraping via Apify
- [openai](https://www.npmjs.com/package/openai) — OpenAI-compatible SDK used to call OpenRouter
- [googleapis](https://www.npmjs.com/package/googleapis) — Google Sheets read/write
- [dotenv](https://www.npmjs.com/package/dotenv) — environment variable management
