require('dotenv').config();
const { scrapeJobs } = require('./services/scraper');
const { saveJobsToFile, readJobsFromFile } = require('./services/fileService');
const { readJobsFromSheet, writeJobToSheet } = require('./services/sheets');
const { filterUniqueJobs } = require('./services/utils');
const { log } = require('./services/logger');
const { evaluateJobMatch } = require('./services/evaluator');
const candidateSummary = require('fs').readFileSync('./resume.txt', 'utf8');

const useDebugMode = process.env.DEBUG_MODE === "true";

async function main() {
    log('INFO', 'Starting Job Scraper Workflow...');
    try {
        let jobs;
        if (useDebugMode) {
            jobs = readJobsFromFile("sample_jobs.json")
        } else {
            // Step 1: Scrape jobs
            jobs = await scrapeJobs();

            // Step 2: Save jobs to a JSON file
            if (jobs.length > 0) {
                saveJobsToFile(jobs);
            } else {
                log("WARN", "No jobs found. Skipping file saving step.");
            }
        }

        // Step 3: Filter out duplicates
        const sheetData = await readJobsFromSheet();
        const existingJobs = sheetData.slice(1);
        const uniqueJobs = filterUniqueJobs(existingJobs, jobs);

        // Step 4: Write unique jobs to Google Sheets one by one
        const delayMs = parseInt(process.env.RATE_LIMIT_DELAY_MS) || 2000;
        let writtenCount = 0;
        for (const job of uniqueJobs) {
            const jobAiResponses = await evaluateJobMatch(job, candidateSummary);
            await writeJobToSheet(job, jobAiResponses);
            writtenCount++;
            if (writtenCount < uniqueJobs.length) {
                log("INFO", `Waiting ${delayMs}ms before next job (rate limit)...`);
                await new Promise(resolve => setTimeout(resolve, delayMs));
            }
        }
        log("INFO", `${writtenCount} unique jobs successfully written to Google Sheets.`);

    } catch (error) {
        log('ERROR', 'Workflow failed.', { error: error.message });
    }
}

main();
