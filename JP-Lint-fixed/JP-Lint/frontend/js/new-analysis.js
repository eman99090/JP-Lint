
// Check logged-in user
const userName = sessionStorage.getItem("jpLintUser");
const userId = sessionStorage.getItem("jpLintUserId");

if (!userName || !userId) {
    alert("Please log in again to continue.");
    window.location.href = "index.html";
} else {
    document.getElementById("user-name").textContent = userName;
}

// Backend API base URL
const API_URL = "http://127.0.0.1:5001";

// HTML Elements
const languageSelect = document.getElementById("language");
const fileInput = document.getElementById("code-files");
const fileList = document.getElementById("file-list");
const analysisForm = document.getElementById("analysis-form");
const message = document.getElementById("analysis-message");
const startButton = document.getElementById("start-analysis");

let selectedFiles = [];


// ---------------------------------------------------------------------------
// Update allowed file types
// ---------------------------------------------------------------------------

languageSelect.addEventListener("change", function () {

    selectedFiles = [];
    fileInput.value = "";

    displayFiles();
    message.textContent = "";

    if (this.value === "Java") {
        fileInput.accept = ".java,.zip";
    }
    else if (this.value === "Python") {
        fileInput.accept = ".py,.zip";
    }
    else if (this.value === "Both") {
        fileInput.accept = ".java,.py,.zip";
    }
});


// ---------------------------------------------------------------------------
// Select Files
// ---------------------------------------------------------------------------

fileInput.addEventListener("change", function () {

    const language = languageSelect.value;

    if (!language) {
        alert("Please select a programming language first.");
        fileInput.value = "";
        return;
    }

    const newFiles = Array.from(fileInput.files);

    newFiles.forEach(file => {

        const extension = file.name.split(".").pop().toLowerCase();

        let validFile = false;

        if (extension === "zip") {
            validFile = true;
        }
        else if (language === "Java" && extension === "java") {
            validFile = true;
        }
        else if (language === "Python" && extension === "py") {
            validFile = true;
        }
        else if (
            language === "Both" &&
            (extension === "java" || extension === "py")
        ) {
            validFile = true;
        }

        if (validFile) {

            const alreadyExists = selectedFiles.some(
                existingFile =>
                    existingFile.name === file.name &&
                    existingFile.size === file.size
            );

            if (!alreadyExists) {
                selectedFiles.push(file);
            }

        } else {
            alert(`Invalid file: ${file.name}`);
        }
    });

    fileInput.value = "";
    displayFiles();
});


// ---------------------------------------------------------------------------
// Display Uploaded Files
// ---------------------------------------------------------------------------

function displayFiles() {

    fileList.innerHTML = "";

    if (selectedFiles.length === 0) {
        fileList.innerHTML =
            '<p class="empty-message">No files selected yet.</p>';
        return;
    }

    selectedFiles.forEach((file, index) => {

        const fileItem = document.createElement("div");
        fileItem.className = "file-item";

        const fileName = document.createElement("span");
        fileName.textContent = "📄 " + file.name;

        const removeButton = document.createElement("button");
        removeButton.className = "remove-file";
        removeButton.type = "button";
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", function () {
            selectedFiles.splice(index, 1);
            displayFiles();
        });

        fileItem.appendChild(fileName);
        fileItem.appendChild(removeButton);

        fileList.appendChild(fileItem);
    });
}


// ---------------------------------------------------------------------------
// Start Analysis
// ---------------------------------------------------------------------------

analysisForm.addEventListener("submit", async function (e) {

    e.preventDefault();

    const projectName =
        document.getElementById("project-name").value.trim();

    const language = languageSelect.value;

    if (!projectName || !language) {
        message.textContent = "Please complete all project details.";
        return;
    }

    if (selectedFiles.length === 0) {
        message.textContent = "Please upload source code files.";
        return;
    }

    if (!userId) {
        message.textContent = "Your login session has expired. Please log in again.";
        return;
    }

    // Build upload payload
    const formData = new FormData();

    formData.append("projectName", projectName);
    formData.append("language", language);
    formData.append("userId", userId);

    selectedFiles.forEach(file => {
        formData.append("files", file);
    });

    // Disable button and show progress
    startButton.disabled = true;

    const originalLabel = startButton.textContent;

    startButton.textContent = "Analyzing...";
    message.textContent = "Analyzing your code. Please wait...";

    try {

        const response = await fetch(`${API_URL}/analyze`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {

            message.textContent =
                data.message || "Analysis failed. Please try again.";

            return;
        }

        // Save analysis response for Results and Report screens
        sessionStorage.setItem(
            "jpLintResults",
            JSON.stringify(data)
        );

        // Save latest analysis ID
        sessionStorage.setItem(
            "jpLintAnalysisId",
            data.analysisId
        );

        // Save latest project ID
        sessionStorage.setItem(
            "jpLintProjectId",
            data.projectId
        );

        // Navigate to Analysis Results
        window.location.href = "analysis-results.html";

    } catch (error) {

        console.error("Analysis error:", error);

        message.textContent =
            "Backend connection failed. Make sure the Flask server is running.";

    } finally {

        startButton.disabled = false;
        startButton.textContent = originalLabel;
    }
});


// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

document.getElementById("logout-button").addEventListener("click", function (e) {

    e.preventDefault();

    sessionStorage.removeItem("jpLintUser");
    sessionStorage.removeItem("jpLintEmail");
    sessionStorage.removeItem("jpLintUserId");
    sessionStorage.removeItem("jpLintResults");
    sessionStorage.removeItem("jpLintAnalysisId");
    sessionStorage.removeItem("jpLintProjectId");

    window.location.href = "index.html";
});
