
/* =========================================
   NEXUS - RESUME INTELLIGENCE
   VERSION 2.0
   ========================================= */


/* =========================================
   1. DOM ELEMENTS
   ========================================= */

const analysisForm = document.getElementById("analysisForm");

const resumeFile = document.getElementById("resumeFile");
const fileInfo = document.getElementById("fileInfo");

const companyInput = document.getElementById("company");
const jobDescription = document.getElementById("jobDescription");

const characterCount = document.getElementById("characterCount");

const analyzeButton = document.getElementById("analyzeButton");

const loadingSection = document.getElementById("loadingSection");
const resultsSection = document.getElementById("resultsSection");

const matchScore = document.getElementById("matchScore");
const scoreCircle = document.getElementById("scoreCircle");

const missingKeywords = document.getElementById("missingKeywords");
const missingCount = document.getElementById("missingCount");

const resultCompany = document.getElementById("resultCompany");

const newAnalysisButton = document.getElementById("newAnalysisButton");

const themeToggle = document.getElementById("themeToggle");

const historyTableBody = document.getElementById("historyTableBody");
const refreshHistory = document.getElementById("refreshHistory");


/* =========================================
   2. APPLICATION STATE
   ========================================= */

let selectedFile = null;


/* =========================================
   3. FILE UPLOAD
   ========================================= */

resumeFile.addEventListener("change", function () {

    const file = this.files[0];

    handleFile(file);

});


function handleFile(file) {

    if (!file) {
        selectedFile = null;
        fileInfo.textContent = "No file selected";
        return;
    }

    // Validate PDF extension
    if (!file.name.toLowerCase().endsWith(".pdf")) {

        alert("Please select a PDF file.");

        resumeFile.value = "";
        selectedFile = null;

        fileInfo.textContent = "Invalid file format";

        return;
    }

    // Validate file size (10 MB)
    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {

        alert("File size must not exceed 10 MB.");

        resumeFile.value = "";
        selectedFile = null;

        fileInfo.textContent = "File too large";

        return;
    }

    selectedFile = file;

    fileInfo.textContent =
        `✓ ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;

}


/* =========================================
   4. DRAG AND DROP
   ========================================= */

const uploadArea = document.querySelector(".upload-area");


["dragenter", "dragover"].forEach(eventName => {

    uploadArea.addEventListener(eventName, event => {

        event.preventDefault();

        uploadArea.classList.add("drag-over");

    });

});


["dragleave", "drop"].forEach(eventName => {

    uploadArea.addEventListener(eventName, event => {

        event.preventDefault();

        uploadArea.classList.remove("drag-over");

    });

});


uploadArea.addEventListener("drop", event => {

    const file = event.dataTransfer.files[0];

    if (!file) return;

    // Update the actual input so FormData can submit it.
    const transfer = new DataTransfer();

    transfer.items.add(file);

    resumeFile.files = transfer.files;

    handleFile(file);

});


/* =========================================
   5. CHARACTER COUNTER
   ========================================= */

jobDescription.addEventListener("input", function () {

    const count = this.value.length;

    characterCount.textContent =
        `${count} characters`;

});


/* =========================================
   6. THEME SWITCHING
   ========================================= */

themeToggle.addEventListener("click", function () {

    document.body.classList.toggle("light-theme");

    const isLight =
        document.body.classList.contains("light-theme");

    localStorage.setItem(
        "nexus-theme",
        isLight ? "light" : "dark"
    );

});


function loadTheme() {

    const savedTheme = localStorage.getItem("nexus-theme");

    if (savedTheme === "light") {

        document.body.classList.add("light-theme");

    }

}


loadTheme();


/* =========================================
   7. SMOOTH NAVIGATION
   ========================================= */

const navigationLinks = document.querySelectorAll(".nav-link");

navigationLinks.forEach(link => {

    link.addEventListener("click", function () {

        if (!this.hasAttribute("href")) return;

        navigationLinks.forEach(item => {

            item.classList.remove("active");

        });

        this.classList.add("active");

    });

});


/* =========================================
   8. ANALYSIS FORM SUBMISSION
   ========================================= */

analysisForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    // Validate resume
    if (!selectedFile) {

        alert("Please upload your resume first.");

        return;

    }

    // Validate company
    const company = companyInput.value.trim();

    if (!company) {

        alert("Please enter a company name.");

        return;

    }

    // Validate job description
    const job = jobDescription.value.trim();

    if (!job) {

        alert("Please enter a job description.");

        return;

    }

    // Prepare data
    const formData = new FormData();

    formData.append("resume", selectedFile);
    formData.append("company", company);
    formData.append("job_description", job);

    // Show loading state
    showLoading(true);

    try {

        const response = await fetch("/api/analyze", {

            method: "POST",

            body: formData

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.error || "Analysis failed.");

        }

        displayResults(data);

        await loadHistory();

        await loadDashboardStats();

    }

    catch (error) {

        console.error("Analysis error:", error);

        alert(error.message || "Something went wrong.");

    }

    finally {

        showLoading(false);

    }

});


/* =========================================
   9. LOADING STATE
   ========================================= */

function showLoading(isLoading) {

    if (isLoading) {

        loadingSection.hidden = false;

        resultsSection.hidden = true;

        analyzeButton.disabled = true;

        analyzeButton.querySelector("span").textContent =
            "Analyzing...";

        loadingSection.scrollIntoView({

            behavior: "smooth",

            block: "center"

        });

    }

    else {

        loadingSection.hidden = true;

        analyzeButton.disabled = false;

        analyzeButton.querySelector("span").textContent =
            "Analyze Resume";

    }

}


/* =========================================
   10. DISPLAY ANALYSIS RESULTS
   ========================================= */

function displayResults(data) {

    const score = Number(data.score);

    if (!Number.isFinite(score) || score < 0 || score > 100) {

        throw new Error("Invalid score received from server.");

    }

    const keywords = Array.isArray(data.missing)
        ? data.missing
        : [];

    // Display company
    resultCompany.textContent =
        `Analysis for ${companyInput.value.trim()}`;

    // Display score
    matchScore.textContent =
        `${score.toFixed(1)}%`;

    // Update circular score
    const degrees = score * 3.6;

    scoreCircle.style.background = `
        conic-gradient(
            var(--accent) 0deg,
            #4F9DFF ${degrees}deg,
            #222941 ${degrees}deg,
            #222941 360deg
        )
    `;

    // Display missing keyword count
    missingCount.textContent =
        keywords.length;

    // Clear previous keywords
    missingKeywords.innerHTML = "";

    if (keywords.length === 0) {

        const message = document.createElement("p");

        message.textContent = "No missing keywords detected.";

        missingKeywords.appendChild(message);

    }

    else {

        keywords.forEach(keyword => {

            const element = document.createElement("span");

            element.className = "keyword";

            // textContent prevents HTML injection
            element.textContent = keyword;

            missingKeywords.appendChild(element);

        });

    }

    // Show result section
    resultsSection.hidden = false;

    resultsSection.scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

}


/* =========================================
   11. NEW ANALYSIS
   ========================================= */

newAnalysisButton.addEventListener("click", function () {

    resultsSection.hidden = true;

    analysisForm.reset();

    selectedFile = null;

    fileInfo.textContent = "No file selected";

    characterCount.textContent = "0 characters";

    document.getElementById("analyzer").scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

});


/* =========================================
   12. LOAD ANALYSIS HISTORY
   ========================================= */

async function loadHistory() {

    try {

        const response = await fetch("/api/history");

        if (!response.ok) {

            throw new Error("Could not load history.");

        }

        const data = await response.json();

        historyTableBody.innerHTML = "";

        if (!Array.isArray(data) || data.length === 0) {

            const row = document.createElement("tr");

            const cell = document.createElement("td");

            cell.colSpan = 3;

            cell.textContent = "No analysis history available.";

            row.appendChild(cell);

            historyTableBody.appendChild(row);

            return;

        }

        data.forEach(item => {

            const row = document.createElement("tr");

            const dateCell = document.createElement("td");

            const companyCell = document.createElement("td");

            const scoreCell = document.createElement("td");

            dateCell.textContent = item.day;

            companyCell.textContent = item.company;

            scoreCell.textContent =
                `${Number(item.score).toFixed(1)}%`;

            row.append(
                dateCell,
                companyCell,
                scoreCell
            );

            historyTableBody.appendChild(row);

        });

    }

    catch (error) {

        console.error("History error:", error);

    }

}


/* =========================================
   13. DASHBOARD STATISTICS
   ========================================= */

async function loadDashboardStats() {

    try {

        const response = await fetch("/api/stats");

        if (!response.ok) return;

        const stats = await response.json();

        document.getElementById("totalAnalyses").textContent =
            stats.total ?? 0;

        document.getElementById("averageScore").textContent =
            `${Number(stats.average ?? 0).toFixed(1)}%`;

        document.getElementById("latestScore").textContent =
            `${Number(stats.latest ?? 0).toFixed(1)}%`;

    }

    catch (error) {

        console.error("Statistics error:", error);

    }

}


/* =========================================
   14. REFRESH HISTORY
   ========================================= */

refreshHistory.addEventListener("click", async function () {

    this.disabled = true;

    try {

        await loadHistory();

        await loadDashboardStats();

    }

    finally {

        this.disabled = false;

    }

});


/* =========================================
   15. INITIALIZE APPLICATION
   ========================================= */

document.addEventListener("DOMContentLoaded", function () {

    loadHistory();

    loadDashboardStats();

});

