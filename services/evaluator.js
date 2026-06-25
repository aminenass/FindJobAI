const OpenAI = require("openai");
const { log } = require('./logger');

function createClient(options) {
    if (!options.apiKey) return null;
    return new OpenAI(options);
}

const openrouterClient = createClient({ baseURL: "https://openrouter.ai/api/v1", apiKey: process.env.OPENROUTER_API_KEY });

const SUMMARY_SYSTEM_PROMPT = `You are a job data extraction engine. Your only job is to output a single line summary in this exact format:
"Role|Key Skills|Job Details|Location"
Rules you must never break:
- Max 250 characters total
- No markdown, no bullet points, no line breaks, no extra text
- Output ONLY the formatted line, nothing else`;

const MATCH_SYSTEM_PROMPT = `You are a strict job-candidate compatibility scorer. You output ONLY a single integer between 0 and 100.
Scoring weights:
- Skills Alignment: 70% of score
- Experience Relevance: 20% of score
- Location/Remote Compatibility: 10% of score

Scoring rules you must never break:
- If Skills Alignment is below 15%, the final score MUST be below 15
- If there is zero skill overlap, score 0 to 5 maximum
- Output ONLY the integer number. No "%" symbol, no words, no explanation, nothing else.`;

function generateJobSummaryPrompt(jobData) {
    return `Summarize this job posting in the format "Role|Key Skills|Job Details|Location" (max 250 chars, no markdown):

${JSON.stringify(jobData)}`;
}

function generateJobMatchPrompt(jobData, candidateSummary) {
    return `Score the match between this job and candidate. Reply with a single integer 0-100.

JOB: ${JSON.stringify(jobData)}

CANDIDATE: ${candidateSummary}`;
}

// Extracts the first integer found in a string, clamps it to 0-100
function parseMatchPercentage(raw) {
    const match = raw.match(/\d+/);
    if (!match) return "0";
    const num = Math.min(100, Math.max(0, parseInt(match[0], 10)));
    return String(num);
}

async function evaluateJobMatch(jobData, candidateSummary) {
    const results = {
        jobSummary: "",
        jobMatchPercentage: "",
    };

    const openRouterModel = process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-nano-30b-a3b:free";
    try {
        const summaryResponse = await openrouterClient.chat.completions.create({
            model: openRouterModel,
            messages: [
                { role: "system", content: SUMMARY_SYSTEM_PROMPT },
                { role: "user", content: generateJobSummaryPrompt(jobData) },
            ],
        });
        results.jobSummary = summaryResponse.choices[0]?.message?.content.trim() || "";

        const matchResponse = await openrouterClient.chat.completions.create({
            model: openRouterModel,
            messages: [
                { role: "system", content: MATCH_SYSTEM_PROMPT },
                { role: "user", content: generateJobMatchPrompt(jobData, candidateSummary) },
            ],
        });

        const rawMatch = matchResponse.choices[0]?.message?.content.trim() || "0";
        results.jobMatchPercentage = parseMatchPercentage(rawMatch);

        log("INFO", "OpenRouter Processed Job Match + Job Summary", { jobSummary: results.jobSummary, jobMatchPercentage: results.jobMatchPercentage });

    } catch (error) {
        log("ERROR", "Error processing OpenRouter job match:", error.message);
    }

    return results;
}

module.exports = {
    evaluateJobMatch,
};
