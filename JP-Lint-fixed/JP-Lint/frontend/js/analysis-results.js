
// ==========================================
// JP-Lint - Analysis Results
// ==========================================


// Get logged-in user
const userName = sessionStorage.getItem("jpLintUser");


// Login Check
if (!userName) {

    window.location.href = "index.html";

} else {

    const sidebarUser = document.getElementById("sidebar-user");
    const userAvatar = document.getElementById("user-avatar");

    if (sidebarUser) {
        sidebarUser.textContent = userName;
    }

    if (userAvatar) {
        userAvatar.textContent = userName.charAt(0).toUpperCase();
    }

}


// Load analysis results
let results = null;

try {

    results = JSON.parse(
        sessionStorage.getItem("jpLintResults") || "null"
    );

} catch (error) {

    console.error("Error loading analysis results:", error);

}


const tableBody = document.getElementById("results-table");

const filterButtons = document.querySelectorAll(".filter-btn");


// ==========================================
// Escape HTML
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}


// ==========================================
// Severity Class
// ==========================================

function severityClass(severity) {

    const value = String(severity || "").toLowerCase();

    if (value === "high") return "high";

    if (value === "medium") return "medium";

    return "low";

}


// ==========================================
// Get File Path
// ==========================================

function getFindingPath(finding) {

    return (
        finding.filePath ||
        finding.path ||
        finding.fileName ||
        "Unknown"
    );

}


// ==========================================
// Get Programming Language
// ==========================================

function getFindingLanguage(finding) {

    // Use language provided by backend
    if (finding.language) {

        return finding.language;

    }

    // Detect language using extension
    const filePath = getFindingPath(finding);

    const fileName = String(filePath).split(/[\\/]/).pop();

    const extension = fileName.includes(".")
        ? fileName.split(".").pop().toLowerCase()
        : "";

    const languages = {

        py: "Python",
        java: "Java"

    };

    return languages[extension] || "Unknown";

}


// ==========================================
// Build Table Row
// ==========================================

function buildRow(finding) {

    const isAutomatic =
        String(finding.refactoringType || "").toLowerCase() === "automatic";

    const type = isAutomatic ? "automatic" : "suggestion";

    const path = getFindingPath(finding);

    const language = getFindingLanguage(finding);

    const smellName = finding.smellName || "Unknown smell";

    const lineNumber = finding.lineNumber ?? finding.line ?? "N/A";

    const severity = finding.severity || "Low";

    const evidence = finding.evidence || "Not provided";

    const description = finding.description || "No description available.";

    const recommendation =
        finding.recommendation || "No recommendation available.";


    const badgeClass = isAutomatic
        ? "automatic-badge"
        : "suggestion-badge";

    const badgeText = isAutomatic
        ? "Automatic"
        : "Suggestion-Only";


    const actionButton = isAutomatic

        ? '<button type="button" class="action-button">Auto-Refactor</button>'

        : '<button type="button" class="suggestion-button">View Suggestion</button>';


    const row = document.createElement("tr");

    row.className = "smell-row hover:bg-gray-50";

    row.dataset.type = type;


    row.innerHTML = `

        <td class="px-5 py-5 font-semibold">
            ${escapeHTML(smellName)}
        </td>

        <td class="px-5 py-5 text-xs font-mono path-cell">
            ${escapeHTML(path)}
        </td>

        <td class="px-5 py-5 text-sm">
            ${escapeHTML(language)}
        </td>

        <td class="px-5 py-5">
            ${escapeHTML(lineNumber)}
        </td>

        <td class="px-5 py-5">
            <span class="severity ${severityClass(severity)}">
                ${escapeHTML(severity)}
            </span>
        </td>

        <td class="px-5 py-5">
            <span class="${badgeClass}">
                ${badgeText}
            </span>
        </td>

        <td class="px-5 py-5 text-right whitespace-nowrap">

            <button type="button" class="details-button">
                Details
            </button>

            ${actionButton}

        </td>

    `;


    // Details Button
    row.querySelector(".details-button").addEventListener("click", function () {

        alert(

            `${smellName}\n\n` +

            `Path: ${path}\n` +

            `Language: ${language}\n` +

            `Line: ${lineNumber}\n` +

            `Severity: ${severity}\n\n` +

            `Evidence: ${evidence}\n\n` +

            `${description}\n\n` +

            `Recommended refactoring: ${recommendation}`

        );

    });


    // Automatic Refactoring
    const autoButton = row.querySelector(".action-button");

    if (autoButton) {

        autoButton.addEventListener("click", function () {

            sessionStorage.setItem(
                "jpLintSelectedFinding",
                JSON.stringify(finding)
            );

            window.location.href = "automatic-refactoring.html";

        });

    }


    // Suggestion Button
    const suggestionButton = row.querySelector(".suggestion-button");

    if (suggestionButton) {

        suggestionButton.addEventListener("click", function () {

            alert(

                `Suggested refactoring for ${smellName}:\n\n` +

                `${recommendation}\n\n` +

                `${description}`

            );

        });

    }


    return row;

}


// ==========================================
// Render Results
// ==========================================

function renderResults() {

    if (!tableBody) return;


    // No results available
    if (!results || !Array.isArray(results.findings)) {

        tableBody.innerHTML = `

            <tr>

                <td colspan="7"
                    class="px-5 py-8 text-center text-gray-500">

                    No analysis data yet.

                    <a href="new-analysis.html"
                       class="text-blue-700 underline">

                        Start a new analysis

                    </a>.

                </td>

            </tr>

        `;

        return;

    }


    const findings = results.findings;

    const summary = results.summary || {};


    const automaticCount = summary.automatic ??
        findings.filter(item =>
            String(item.refactoringType || "").toLowerCase() === "automatic"
        ).length;


    const suggestionCount = summary.suggestionOnly ??
        (findings.length - automaticCount);


    // Project Information
    const projectEl = document.getElementById("project-name");

    const filesEl = document.getElementById("files-scanned");


    if (projectEl) {

        projectEl.textContent = results.projectName || "Project";

    }


    if (filesEl) {

        filesEl.textContent = results.filesScanned ?? 0;

    }


    // Summary Cards
    const totalEl = document.getElementById("total-smells");

    const autoEl = document.getElementById("automatic-count");

    const suggEl = document.getElementById("suggestion-count");


    if (totalEl) totalEl.textContent = findings.length;

    if (autoEl) autoEl.textContent = automaticCount;

    if (suggEl) suggEl.textContent = suggestionCount;


    // Filter Button Counts
    filterButtons.forEach(button => {

        const filter = button.dataset.filter;

        if (filter === "all") {

            button.textContent = `All (${findings.length})`;

        }

        if (filter === "automatic") {

            button.textContent = `Automatic (${automaticCount})`;

        }

        if (filter === "suggestion") {

            button.textContent = `Suggestion-Only (${suggestionCount})`;

        }

    });


    // Clear Existing Rows
    tableBody.innerHTML = "";


    // No smells detected
    if (findings.length === 0) {

        tableBody.innerHTML = `

            <tr>

                <td colspan="7"
                    class="px-5 py-8 text-center text-gray-500">

                    No code smells detected. Clean code!

                </td>

            </tr>

        `;

        return;

    }


    // Add Findings
    findings.forEach(finding => {

        tableBody.appendChild(buildRow(finding));

    });

}


// Run Render
renderResults();


// ==========================================
// Filter Results
// ==========================================

filterButtons.forEach(button => {

    button.addEventListener("click", function () {

        const filter = this.dataset.filter;


        filterButtons.forEach(btn => {

            btn.classList.remove("active-filter");

        });


        this.classList.add("active-filter");


        document.querySelectorAll(".smell-row").forEach(row => {

            if (filter === "all" || row.dataset.type === filter) {

                row.style.display = "";

            } else {

                row.style.display = "none";

            }

        });

    });

});


// ==========================================
// Mobile Sidebar
// ==========================================

const menuButton = document.getElementById("menu-button");

const sidebar = document.getElementById("app-sidebar");


if (menuButton && sidebar) {

    menuButton.addEventListener("click", function () {

        sidebar.classList.toggle("hidden");

        sidebar.classList.toggle("flex");

    });

}


// ==========================================
// Logout
// ==========================================

const logoutButton = document.getElementById("logout-button");


if (logoutButton) {

    logoutButton.addEventListener("click", function () {

        sessionStorage.removeItem("jpLintUser");

        sessionStorage.removeItem("jpLintEmail");

        window.location.href = "index.html";

    });

}


// ==========================================
// View Analysis Report
// ==========================================

const viewReportButton = document.getElementById("view-report");


if (viewReportButton) {

    viewReportButton.addEventListener("click", function () {

        window.location.href = "analysis-report.html";

    });

}
