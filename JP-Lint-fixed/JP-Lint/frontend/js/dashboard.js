
const API_URL = "http://127.0.0.1:5001";

// ------------------------------------------------------------------
// Check logged-in user
// ------------------------------------------------------------------

const userName = sessionStorage.getItem("jpLintUser");
const userId = sessionStorage.getItem("jpLintUserId");

if (!userName || !userId) {
    alert("Please log in again.");
    window.location.href = "index.html";
} else {
    document.getElementById("user-name").textContent = userName;
    document.getElementById("welcome-name").textContent = userName;
    document.getElementById("user-avatar").textContent =
        userName.charAt(0).toUpperCase();
}

// ------------------------------------------------------------------
// Navigation
// ------------------------------------------------------------------

function openNewAnalysis() {
    window.location.href = "new-analysis.html";
}

document.getElementById("new-analysis-button")
    .addEventListener("click", openNewAnalysis);

document.getElementById("new-analysis-link")
    .addEventListener("click", function (e) {
        e.preventDefault();
        openNewAnalysis();
    });

document.getElementById("view-projects")
    .addEventListener("click", function () {
        window.location.href = "analysis-history.html";
    });

// ------------------------------------------------------------------
// Format date
// ------------------------------------------------------------------

function formatDate(dateString) {
    if (!dateString) return "—";

    const date = new Date(dateString);

    if (isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// ------------------------------------------------------------------
// Display dashboard statistics
// ------------------------------------------------------------------

async function loadDashboard() {

    const totalProjectsElement =
        document.getElementById("total-projects");

    const totalSmellsElement =
        document.getElementById("total-smells");

    const totalRefactoredElement =
        document.getElementById("total-refactored");

    const eligibilityElement =
        document.getElementById("eligibility");

    const projectsTable =
        document.getElementById("projects-table");

    try {

        const response = await fetch(
            `${API_URL}/dashboard/stats?userId=${encodeURIComponent(userId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load dashboard data.");
        }

        // Get statistics
        const totalProjects = Number(data.totalProjects) || 0;
        const totalSmells = Number(data.codeSmellsDetected) || 0;
        const totalRefactored = Number(data.automaticallyRefactored) || 0;

        // Calculate automatic refactoring percentage
        const automaticPercentage = totalSmells > 0
            ? Math.round((totalRefactored / totalSmells) * 100)
            : 0;

        const remainingPercentage = 100 - automaticPercentage;

        // Update statistic cards
        totalProjectsElement.textContent = totalProjects;
        totalSmellsElement.textContent = totalSmells;
        totalRefactoredElement.textContent = totalRefactored;
        eligibilityElement.textContent = automaticPercentage + "%";

        // Update eligibility card description
        const eligibilityDescription =
            eligibilityElement.parentElement.querySelector("small");

        if (eligibilityDescription) {
            eligibilityDescription.textContent =
                "Percentage of detected smells already auto-refactored";
        }

        // Update charts
        updateCharts(
            totalSmells,
            totalRefactored,
            automaticPercentage,
            remainingPercentage
        );

        // Update recent projects
        displayRecentProjects(data.recentProjects || []);

    } catch (error) {

        console.error("Dashboard loading error:", error);

        projectsTable.innerHTML = `
            <tr>
                <td colspan="5" class="empty-row">
                    Unable to load dashboard data.
                    Please check your backend connection.
                </td>
            </tr>
        `;
    }
}

// ------------------------------------------------------------------
// Update charts
// ------------------------------------------------------------------

function updateCharts(
    totalSmells,
    totalRefactored,
    automaticPercentage,
    remainingPercentage
) {

    // Donut chart
    const donutChart = document.querySelector(".donut-chart");

    if (donutChart) {

        if (totalSmells === 0) {
            donutChart.style.background =
                "conic-gradient(#e5e7eb 0% 100%)";
        } else {
            donutChart.style.background = `
                conic-gradient(
                    #22c55e 0% ${automaticPercentage}%,
                    #f59e0b ${automaticPercentage}% 100%
                )
            `;
        }
    }

    // Donut chart message
    const chartPlaceholder =
        document.querySelector(".chart-placeholder p");

    if (chartPlaceholder) {
        chartPlaceholder.textContent = totalSmells === 0
            ? "No analysis data available yet"
            : `${totalSmells} total code smells detected`;
    }

    // Automatic refactoring bar
    const chartBars = document.querySelectorAll(".chart-bar");

    if (chartBars.length >= 2) {

        const automaticLabel =
            chartBars[0].querySelector(".bar-label strong");

        const automaticFill =
            chartBars[0].querySelector(".bar-fill");

        const suggestionLabel =
            chartBars[1].querySelector(".bar-label strong");

        const suggestionFill =
            chartBars[1].querySelector(".bar-fill");

        if (automaticLabel) {
            automaticLabel.textContent = automaticPercentage + "%";
        }

        if (automaticFill) {
            automaticFill.style.width = automaticPercentage + "%";
        }

        if (suggestionLabel) {
            suggestionLabel.textContent = remainingPercentage + "%";
        }

        if (suggestionFill) {
            suggestionFill.style.width = remainingPercentage + "%";
        }

        // Update chart labels
        const firstLabel = chartBars[0].querySelector(".bar-label span");
        const secondLabel = chartBars[1].querySelector(".bar-label span");

        if (firstLabel) {
            firstLabel.textContent = "Automatically Refactored";
        }

        if (secondLabel) {
            secondLabel.textContent = "Not Auto-Refactored";
        }
    }
}

// ------------------------------------------------------------------
// Display recent projects
// ------------------------------------------------------------------

function displayRecentProjects(projects) {

    const projectsTable =
        document.getElementById("projects-table");

    projectsTable.innerHTML = "";

    if (!projects || projects.length === 0) {

        projectsTable.innerHTML = `
            <tr>
                <td colspan="5" class="empty-row">
                    No projects analyzed yet.
                    Start your first analysis!
                </td>
            </tr>
        `;

        return;
    }

    projects.forEach(project => {

        const row = document.createElement("tr");

        const projectName = document.createElement("td");
        projectName.textContent = project.project_name || "Untitled Project";

        const language = document.createElement("td");
        language.textContent = project.language || "—";

        const smells = document.createElement("td");
        smells.textContent = project.total_smells ?? 0;

        const date = document.createElement("td");
        date.textContent = formatDate(project.last_analysis);

        const status = document.createElement("td");

        const statusBadge = document.createElement("span");
        statusBadge.textContent = project.total_analyses > 0
            ? "Analyzed"
            : "Not Analyzed";

        statusBadge.className = project.total_analyses > 0
            ? "status-badge completed"
            : "status-badge";

        status.appendChild(statusBadge);

        row.appendChild(projectName);
        row.appendChild(language);
        row.appendChild(smells);
        row.appendChild(date);
        row.appendChild(status);

        projectsTable.appendChild(row);
    });
}

// ------------------------------------------------------------------
// Logout
// ------------------------------------------------------------------

document.getElementById("logout-button")
    .addEventListener("click", function (e) {

        e.preventDefault();

        sessionStorage.removeItem("jpLintUser");
        sessionStorage.removeItem("jpLintEmail");
        sessionStorage.removeItem("jpLintUserId");
        sessionStorage.removeItem("jpLintResults");
        sessionStorage.removeItem("jpLintAnalysisId");
        sessionStorage.removeItem("jpLintProjectId");

        window.location.href = "index.html";
    });

// ------------------------------------------------------------------
// Load dashboard when page opens
// ------------------------------------------------------------------

loadDashboard();
