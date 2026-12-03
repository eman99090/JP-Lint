
// Check logged-in user
const userName = sessionStorage.getItem("jpLintUser");

if (!userName) {
    window.location.href = "index.html";
} else {
    document.getElementById("sidebar-user").textContent = userName;

    document.getElementById("user-avatar").textContent =
        userName.charAt(0).toUpperCase();
}

// Logout
document.getElementById("logout-button").addEventListener("click", function () {
    sessionStorage.removeItem("jpLintUser");
    window.location.href = "index.html";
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

// Populate the report from the latest analysis
const results = JSON.parse(sessionStorage.getItem("jpLintResults") || "null");

function severityColor(severity) {
    const v = (severity || "").toLowerCase();
    if (v === "high") return "text-light-error";
    if (v === "medium") return "text-warning";
    return "text-light-on-surface-variant";
}

function renderSeverityChart(findings) {
    const svg = document.getElementById("severity-chart");
    if (!svg) return;

    const counts = { High: 0, Medium: 0, Low: 0 };
    findings.forEach(f => {
        if (counts[f.severity] !== undefined) counts[f.severity] += 1;
    });

    const maxCount = Math.max(1, counts.High, counts.Medium, counts.Low);
    const maxWidth = 360; // from x=110 to the right edge of the viewBox

    const rows = [
        { label: "High", count: counts.High, y: 20, textY: 34, color: "#BA1A1A" },
        { label: "Medium", count: counts.Medium, y: 65, textY: 79, color: "#004AC6" },
        { label: "Low", count: counts.Low, y: 110, textY: 124, color: "#712AE2" },
    ];

    svg.innerHTML = rows.map(r => {
        const width = r.count === 0
            ? 0
            : Math.max(6, Math.round((r.count / maxCount) * maxWidth));
        return `
            <text x="10" y="${r.textY}" fill="#131B2E" font-size="13">${r.label} (${r.count})</text>
            <rect x="110" y="${r.y}" width="${width}" height="20" rx="4" fill="${r.color}"></rect>
        `;
    }).join("");
}


function renderResolutionDonut(findings, remaining) {
    const progress = document.getElementById("donut-progress");
    const percentText = document.getElementById("donut-percent");
    const resolvedEl = document.getElementById("resolved-count");
    const remainingEl = document.getElementById("remaining-count");

    const total = findings.length;
    const resolved = findings.filter(f => f.status === "Refactored").length;
    const pct = total ? Math.round((resolved / total) * 100) : 0;

    if (resolvedEl) resolvedEl.textContent = resolved;
    if (remainingEl) remainingEl.textContent = remaining;
    if (percentText) percentText.textContent = pct + "%";

    if (progress) {
        const circumference = 2 * Math.PI * 52; // r = 52
        const dash = (pct / 100) * circumference;
        progress.setAttribute(
            "stroke-dasharray",
            `${dash.toFixed(1)} ${(circumference - dash).toFixed(1)}`
        );
    }
}


function renderReport() {
    if (!results || !results.findings) {
        return; // keep the illustrative placeholder values
    }

    const findings = results.findings;
    const summary = results.summary || { automatic: 0, suggestionOnly: 0 };
    const remaining = findings.filter(f => f.status !== "Refactored").length;

    const today = new Date().toLocaleDateString("en-US", {
        year: "numeric", month: "short", day: "numeric"
    });

    const nameEl = document.getElementById("report-project-name");
    if (nameEl) {
        nameEl.textContent =
            `${results.projectName || "Project"} · Generated ${today}`;
    }

    const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    set("kpi-total", findings.length);
    set("kpi-automatic", summary.automatic || 0);
    set("kpi-suggestion", summary.suggestionOnly || 0);
    set("kpi-remaining", remaining);

    renderSeverityChart(findings);
    renderResolutionDonut(findings, remaining);

    const tbody = document.getElementById("report-table");
    if (!tbody) return;

    if (findings.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="px-6 py-8 text-center text-light-on-surface-variant">
                    No code smells detected.
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = "";

    findings.forEach(f => {
        const refactored = f.status === "Refactored";
        const statusClass = refactored
            ? "bg-success-container text-on-success-container"
            : "bg-light-secondary-container text-white";

        const row = document.createElement("tr");
        row.innerHTML = `
            <td class="px-6 py-4 text-sm font-medium">${f.smellName}</td>
            <td class="px-6 py-4 font-code text-xs text-light-on-surface-variant">
                ${f.fileName}:${f.lineNumber}
            </td>
            <td class="px-6 py-4 text-xs ${severityColor(f.severity)}">${f.severity}</td>
            <td class="px-6 py-4 text-xs text-light-secondary">${f.refactoringType}</td>
            <td class="px-6 py-4">
                <span class="px-3 py-1 rounded-full ${statusClass} text-xs font-semibold">
                    ${f.status}
                </span>
            </td>
        `;
        tbody.appendChild(row);
    });
}

renderReport();

// Export Notification
function showExportToast(format) {
    const toast = document.getElementById("export-toast");
    const msg = document.getElementById("export-toast-msg");

    msg.textContent = format + " report export is currently a demo.";
    toast.classList.remove("hidden");
}
