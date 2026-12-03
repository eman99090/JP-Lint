
// Get logged-in user
const userName = sessionStorage.getItem("jpLintUser");

// Login Check
if (!userName) {
    window.location.href = "index.html";
} else {
    document.getElementById("sidebar-user").textContent = userName;

    document.getElementById("user-avatar").textContent =
        userName.charAt(0).toUpperCase();
}

// Load the analysis produced by the backend (New Analysis screen)
const results = JSON.parse(sessionStorage.getItem("jpLintResults") || "null");

const tableBody = document.getElementById("results-table");
const filterButtons = document.querySelectorAll(".filter-btn");


function severityClass(severity) {
    const value = (severity || "").toLowerCase();
    if (value === "high") return "high";
    if (value === "medium") return "medium";
    return "low";
}


function buildRow(finding) {
    const isAutomatic = finding.refactoringType === "Automatic";
    const type = isAutomatic ? "automatic" : "suggestion";

    const row = document.createElement("tr");
    row.className = "smell-row hover:bg-gray-50";
    row.dataset.type = type;

    const badgeClass = isAutomatic ? "automatic-badge" : "suggestion-badge";
    const badgeText = isAutomatic ? "Automatic" : "Suggestion-Only";

    const actionButton = isAutomatic
        ? '<button class="action-button">Auto-Refactor</button>'
        : '<button class="suggestion-button">View Suggestion</button>';

    row.innerHTML = `
        <td class="px-5 py-5 font-semibold">${finding.smellName}</td>
        <td class="px-5 py-5 text-xs font-mono">${finding.fileName}</td>
        <td class="px-5 py-5">${finding.lineNumber}</td>
        <td class="px-5 py-5">
            <span class="severity ${severityClass(finding.severity)}">${finding.severity}</span>
        </td>
        <td class="px-5 py-5"><span class="${badgeClass}">${badgeText}</span></td>
        <td class="px-5 py-5 text-right">
            <button class="details-button">Details</button>
            ${actionButton}
        </td>
    `;

    // Details -> show explanation, evidence and recommendation
    row.querySelector(".details-button").addEventListener("click", function () {
        alert(
            `${finding.smellName}\n\n` +
            `File: ${finding.fileName} (line ${finding.lineNumber})\n` +
            `Evidence: ${finding.evidence}\n\n` +
            `${finding.description}\n\n` +
            `Recommended refactoring: ${finding.recommendation}`
        );
    });

    const auto = row.querySelector(".action-button");
    if (auto) {
        auto.addEventListener("click", function () {
            window.location.href = "automatic-refactoring.html";
        });
    }

    const suggestion = row.querySelector(".suggestion-button");
    if (suggestion) {
        suggestion.addEventListener("click", function () {
            alert(
                `Suggested refactoring for ${finding.smellName}:\n\n` +
                `${finding.recommendation}\n\n${finding.description}`
            );
        });
    }

    return row;
}


function renderResults() {

    // No data yet -> guide the user back to New Analysis
    if (!results || !results.findings) {
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="px-5 py-8 text-center text-gray-500">
                        No analysis data yet.
                        <a href="new-analysis.html" class="text-blue-700 underline">
                            Start a new analysis
                        </a>.
                    </td>
                </tr>`;
        }
        return;
    }

    const findings = results.findings;
    const summary = results.summary || { automatic: 0, suggestionOnly: 0 };

    // Header
    const projectEl = document.getElementById("project-name");
    const filesEl = document.getElementById("files-scanned");
    if (projectEl) projectEl.textContent = results.projectName || "Project";
    if (filesEl) filesEl.textContent = results.filesScanned ?? 0;

    // Summary cards
    const totalEl = document.getElementById("total-smells");
    const autoEl = document.getElementById("automatic-count");
    const suggEl = document.getElementById("suggestion-count");
    if (totalEl) totalEl.textContent = findings.length;
    if (autoEl) autoEl.textContent = summary.automatic || 0;
    if (suggEl) suggEl.textContent = summary.suggestionOnly || 0;

    // Filter button counts
    filterButtons.forEach(btn => {
        const filter = btn.dataset.filter;
        if (filter === "all") btn.textContent = `All (${findings.length})`;
        if (filter === "automatic") btn.textContent = `Automatic (${summary.automatic || 0})`;
        if (filter === "suggestion") btn.textContent = `Suggestion-Only (${summary.suggestionOnly || 0})`;
    });

    // Table rows
    tableBody.innerHTML = "";

    if (findings.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="px-5 py-8 text-center text-gray-500">
                    No code smells detected. Clean code!
                </td>
            </tr>`;
        return;
    }

    findings.forEach(finding => {
        tableBody.appendChild(buildRow(finding));
    });
}


renderResults();


// Filter Results (query rows AFTER they are rendered)
filterButtons.forEach(button => {
    button.addEventListener("click", function () {

        const filter = this.dataset.filter;

        filterButtons.forEach(btn => btn.classList.remove("active-filter"));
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


// Mobile Sidebar
const menuButton = document.getElementById("menu-button");
const sidebar = document.getElementById("app-sidebar");

if (menuButton && sidebar) {
    menuButton.addEventListener("click", function () {
        sidebar.classList.toggle("hidden");
        sidebar.classList.toggle("flex");
    });
}


// Logout
document.getElementById("logout-button").addEventListener("click", function () {
    sessionStorage.removeItem("jpLintUser");
    window.location.href = "index.html";
});


// View Analysis Report
document.getElementById("view-report").addEventListener("click", function () {
    window.location.href = "analysis-report.html";
});
