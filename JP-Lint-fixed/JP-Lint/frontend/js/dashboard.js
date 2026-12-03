
const userName = sessionStorage.getItem("jpLintUser");

if (!userName) {
    window.location.href = "index.html";
} else {
    document.getElementById("user-name").textContent = userName;
    document.getElementById("welcome-name").textContent = userName;
    document.getElementById("user-avatar").textContent =
        userName.charAt(0).toUpperCase();
}

// New Analysis
function openNewAnalysis() {
    window.location.href = "new-analysis.html";
}

document.getElementById("new-analysis-button")
    .addEventListener("click", openNewAnalysis);

document.getElementById("new-analysis-link")
    .addEventListener("click", function(e) {
        e.preventDefault();
        openNewAnalysis();
    });

// View All projects -> Analysis History
document.getElementById("view-projects").addEventListener("click", function() {
    window.location.href = "analysis-history.html";
});

// Logout
document.getElementById("logout-button").addEventListener("click", function(e) {
    e.preventDefault();

    sessionStorage.removeItem("jpLintUser");
    window.location.href = "index.html";
});
