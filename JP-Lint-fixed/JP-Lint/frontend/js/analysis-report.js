
// ==========================================
// JP-Lint - Analysis Report
// ==========================================

// Check logged-in user
const userName = sessionStorage.getItem("jpLintUser");

if (!userName) {
    window.location.href = "index.html";
} else {
    const sidebarUser = document.getElementById("sidebar-user");
    const userAvatar = document.getElementById("user-avatar");

    if (sidebarUser) sidebarUser.textContent = userName;
    if (userAvatar) userAvatar.textContent = userName.charAt(0).toUpperCase();
}

// Logout
const logoutButton = document.getElementById("logout-button");

if (logoutButton) {
    logoutButton.addEventListener("click", function () {
        sessionStorage.removeItem("jpLintUser");
        sessionStorage.removeItem("jpLintEmail");
        window.location.href = "index.html";
    });
}

// Mobile Sidebar
const menuButton = document.getElementById("menu-button");
const sidebar = document.getElementById("app-sidebar");

if (menuButton && sidebar) {
    menuButton.addEventListener("click", function () {
        sidebar.classList.toggle("hidden");
        sidebar.classList.toggle("flex");
    });
}

// ==========================================
// Get Latest Analysis
// ==========================================

let results = null;

try {
    results = JSON.parse(sessionStorage.getItem("jpLintResults") || "null");
} catch (error) {
    console.error("Could not read analysis results:", error);
}

const findings = Array.isArray(results?.findings) ? results.findings : [];

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };
        return entities[char];
    });
}

function getFindingPath(finding) {
    return finding.filePath ||
        finding.path ||
        finding.fileName ||
        "Unknown path";
}

function getFindingLanguage(finding) {
    if (finding.language) return finding.language;

    const path = getFindingPath(finding).toLowerCase();

    if (path.endsWith(".py")) return "Python";
    if (path.endsWith(".java")) return "Java";

    return "Unknown";
}

function getLineNumber(finding) {
    return finding.lineNumber ?? finding.line ?? "N/A";
}

function severityColor(severity) {
    const value = String(severity || "").toLowerCase();

    if (value === "high") return "text-light-error";
    if (value === "medium") return "text-warning";

    return "text-light-on-surface-variant";
}

// ==========================================
// Severity Chart
// ==========================================

function renderSeverityChart(items) {
    const svg = document.getElementById("severity-chart");
    if (!svg) return;

    const counts = { High: 0, Medium: 0, Low: 0 };

    items.forEach(function (finding) {
        const severity = String(finding.severity || "").toLowerCase();

        if (severity === "high") counts.High++;
        else if (severity === "medium") counts.Medium++;
        else if (severity === "low") counts.Low++;
    });

    const maxCount = Math.max(1, counts.High, counts.Medium, counts.Low);
    const maxWidth = 360;

    const rows = [
        { label: "High", count: counts.High, y: 20, textY: 34, color: "#BA1A1A" },
        { label: "Medium", count: counts.Medium, y: 65, textY: 79, color: "#004AC6" },
        { label: "Low", count: counts.Low, y: 110, textY: 124, color: "#712AE2" }
    ];

    svg.innerHTML = rows.map(function (row) {
        const width = row.count === 0
            ? 0
            : Math.max(6, Math.round((row.count / maxCount) * maxWidth));

        return `
            <text x="10" y="${row.textY}" fill="#131B2E" font-size="13">
                ${row.label} (${row.count})
            </text>
            <rect x="110" y="${row.y}" width="${width}" height="20"
                rx="4" fill="${row.color}"></rect>
        `;
    }).join("");
}

// ==========================================
// Resolution Donut Chart
// ==========================================

function renderResolutionDonut(items, remaining) {
    const progress = document.getElementById("donut-progress");
    const percentText = document.getElementById("donut-percent");
    const resolvedEl = document.getElementById("resolved-count");
    const remainingEl = document.getElementById("remaining-count");

    const total = items.length;
    const resolved = items.filter(function (finding) {
        return finding.status === "Refactored";
    }).length;

    const percentage = total
        ? Math.round((resolved / total) * 100)
        : 0;

    if (resolvedEl) resolvedEl.textContent = resolved;
    if (remainingEl) remainingEl.textContent = remaining;
    if (percentText) percentText.textContent = percentage + "%";

    if (progress) {
        const circumference = 2 * Math.PI * 52;
        const dash = (percentage / 100) * circumference;

        progress.setAttribute(
            "stroke-dasharray",
            `${dash.toFixed(1)} ${(circumference - dash).toFixed(1)}`
        );
    }
}

// ==========================================
// Render Detailed Audit Table
// ==========================================

function renderAuditTable(items) {
    const tbody = document.getElementById("report-table");
    if (!tbody) return;

    if (items.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="px-6 py-8 text-center text-light-on-surface-variant">
                    No code smells detected.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = "";

    items.forEach(function (finding) {
        const refactored = finding.status === "Refactored";

        const statusClass = refactored
            ? "bg-success-container text-on-success-container"
            : "bg-light-secondary-container text-white";

        const statusText = finding.status || "Remaining";
        const path = getFindingPath(finding);
        const language = getFindingLanguage(finding);
        const lineNumber = getLineNumber(finding);

        const row = document.createElement("tr");

        row.innerHTML = `
            <td class="px-6 py-4 text-sm font-medium">
                ${escapeHTML(finding.smellName || "Unknown Smell")}
            </td>

            <td class="px-6 py-4 font-code text-xs text-light-on-surface-variant break-all">
                ${escapeHTML(path)}
            </td>

            <td class="px-6 py-4 font-code text-xs text-light-on-surface-variant">
                ${escapeHTML(lineNumber)}
            </td>

            <td class="px-6 py-4 text-xs text-light-on-surface-variant">
                ${escapeHTML(language)}
            </td>

            <td class="px-6 py-4 text-xs ${severityColor(finding.severity)}">
                ${escapeHTML(finding.severity || "Unknown")}
            </td>

            <td class="px-6 py-4 text-xs text-light-primary">
                ${escapeHTML(finding.refactoringType || "N/A")}
            </td>

            <td class="px-6 py-4">
                <span class="px-3 py-1 rounded-full ${statusClass} text-xs font-semibold">
                    ${escapeHTML(statusText)}
                </span>
            </td>
        `;

        tbody.appendChild(row);
    });
}

// ==========================================
// Render Complete Report
// ==========================================

function renderReport() {
    if (!results || !Array.isArray(results.findings)) {
        renderSeverityChart([]);
        renderResolutionDonut([], 0);
        renderAuditTable([]);
        return;
    }

    const items = results.findings;
    const summary = results.summary || {
        automatic: 0,
        suggestionOnly: 0
    };

    const remaining = items.filter(function (finding) {
        return finding.status !== "Refactored";
    }).length;

    const today = new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });

    const projectName = document.getElementById("report-project-name");

    if (projectName) {
        projectName.textContent =
            `${results.projectName || "Project"} · Generated ${today}`;
    }

    function setValue(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    setValue("kpi-total", items.length);
    setValue("kpi-automatic", summary.automatic || 0);
    setValue("kpi-suggestion", summary.suggestionOnly || 0);
    setValue("kpi-remaining", remaining);

    renderSeverityChart(items);
    renderResolutionDonut(items, remaining);
    renderAuditTable(items);
}

renderReport();

// ==========================================
// Prepare Export Data
// ==========================================

function getExportRows() {
    return findings.map(function (finding) {
        return {
            "Smell Name": finding.smellName || "Unknown Smell",
            "Path": getFindingPath(finding),
            "Line No.": getLineNumber(finding),
            "Language": getFindingLanguage(finding),
            "Severity": finding.severity || "Unknown",
            "Refactoring Type": finding.refactoringType || "N/A",
            "Status": finding.status || "Remaining"
        };
    });
}

function getProjectName() {
    return results?.projectName || "JP-Lint Analysis";
}

// ==========================================
// Excel Export (.xlsx)
// Requires SheetJS library in HTML
// ==========================================

function exportExcel() {
    if (typeof XLSX === "undefined") {
        alert("Excel library load nahi hui. Internet connection check karein.");
        return;
    }

    const rows = getExportRows();

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
        { wch: 28 },
        { wch: 45 },
        { wch: 12 },
        { wch: 15 },
        { wch: 14 },
        { wch: 22 },
        { wch: 16 }
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Detailed Audit"
    );

    const fileName = getProjectName()
        .replace(/[^a-z0-9-_]/gi, "_");

    XLSX.writeFile(workbook, `${fileName}_Analysis_Report.xlsx`);

    showExportToast("Excel (.xlsx)");
}

// ==========================================
// PDF Export
// Requires jsPDF and AutoTable libraries
// ==========================================

function exportPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("PDF library load nahi hui. Internet connection check karein.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF("landscape");

    const project = getProjectName();
    const rows = getExportRows();

    pdf.setFontSize(18);
    pdf.text("JP-Lint Analysis Report", 14, 18);

    pdf.setFontSize(11);
    pdf.text(`Project: ${project}`, 14, 27);
    pdf.text(`Total Code Smells: ${findings.length}`, 14, 34);

    const columns = [
        "Smell Name",
        "Path",
        "Line No.",
        "Language",
        "Severity",
        "Refactoring Type",
        "Status"
    ];

    const body = rows.map(function (row) {
        return columns.map(function (column) {
            return String(row[column] ?? "");
        });
    });

    if (typeof pdf.autoTable === "function") {
        pdf.autoTable({
            head: [columns],
            body: body,
            startY: 42,
            styles: {
                fontSize: 7,
                cellPadding: 2,
                overflow: "linebreak"
            },
            headStyles: {
                fillColor: [11, 19, 38]
            },
            columnStyles: {
                1: { cellWidth: 55 }
            }
        });
    } else {
        alert("PDF table library load nahi hui. Internet connection check karein.");
        return;
    }

    const fileName = project.replace(/[^a-z0-9-_]/gi, "_");
    pdf.save(`${fileName}_Analysis_Report.pdf`);

    showExportToast("PDF");
}

// ==========================================
// Export Notification
// ==========================================

function showExportToast(format) {
    const toast = document.getElementById("export-toast");
    const message = document.getElementById("export-toast-msg");

    if (toast && message) {
        message.textContent = `${format} report downloaded successfully.`;
        toast.classList.remove("hidden");
    }
}

// Make functions available to HTML onclick
window.exportExcel = exportExcel;
window.exportPDF = exportPDF;
window.showExportToast = showExportToast;
