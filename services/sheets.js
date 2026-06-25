const { google } = require('googleapis');
const sheets = google.sheets('v4');
const credentials = JSON.parse(require('fs').readFileSync('gcp_credentials.json'));
const { log } = require('./logger');

const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});
const SPREADSHEET_ID = process.env.SPREADSHEET_ID;

async function readJobsFromSheet() {
    log('INFO', 'Reading jobs from Google Sheets...');
    const client = await auth.getClient();
    const range = "Feuille 1!A1:N";

    try {
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: SPREADSHEET_ID,
            range,
            auth: client,
        });
        const rows = response.data.values || [];
        log('INFO', `Successfully read ${rows.length} rows from Google Sheets.`);
        return rows;
    } catch (error) {
        log('ERROR', 'Error reading jobs from Google Sheets.', { error: error.message });
        throw error;
    }
}

async function writeJobToSheet(job, jobAiResponses) {
    log('INFO', 'Writing a job to Google Sheets...');
    const client = await auth.getClient();
    const range = "Feuille 1!A2";

    const { jobSummary, jobMatchPercentage } = jobAiResponses
    const values = [
        [
            job.title || "",
            job.companyName || "",
            job.location || "",
            job.postedAt || "",
            job.link || "",
            job.employmentType || "",
            job.jobPosterProfileUrl || "",
            jobMatchPercentage,
            jobSummary
        ],
    ];

    try {
        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range,
            valueInputOption: "USER_ENTERED",
            resource: { values },
            auth: client,
        });
        log('INFO', 'Job successfully written to Google Sheets.');
    } catch (error) {
        log('ERROR', 'Error writing job to Google Sheets.', { error: error.message });
        throw error;
    }
}

module.exports = { readJobsFromSheet, writeJobToSheet };
