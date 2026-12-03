
document.addEventListener("DOMContentLoaded", function () {

    // Get logged-in user
    const userName = sessionStorage.getItem("jpLintUser") || "User";
    const userEmail = sessionStorage.getItem("jpLintEmail") || "Email not available";

    // Profile elements
    const profileName = document.getElementById("profile-name");
    const sidebarName = document.getElementById("sidebar-name");
    const profileEmail = document.getElementById("profile-email");
    const profileAvatar = document.getElementById("profile-avatar");
    const sidebarAvatar = document.getElementById("sidebar-avatar");

    if (profileName) profileName.textContent = userName;
    if (sidebarName) sidebarName.textContent = userName;
    if (profileEmail) profileEmail.textContent = userEmail;

    const initials = userName
        .split(" ")
        .map(word => word.charAt(0))
        .join("")
        .substring(0, 2)
        .toUpperCase();

    if (profileAvatar) profileAvatar.textContent = initials;
    if (sidebarAvatar) sidebarAvatar.textContent = initials;

    // Settings elements
    const language = document.getElementById("default-language");
    const threshold = document.getElementById("long-method-threshold");
    const autoRefactoring = document.getElementById("auto-refactoring");
    const saveToast = document.getElementById("save-toast");
    const settingsForm = document.getElementById("settings-form");

    // Load saved preferences
    const savedSettings = JSON.parse(
        localStorage.getItem("jpLintPreferences") || "{}"
    );

    if (language) {
        language.value = savedSettings.language || "Both";
    }

    if (threshold) {
        threshold.value = savedSettings.threshold ?? 45;
    }

    if (autoRefactoring) {
        autoRefactoring.checked = savedSettings.autoRefactoring ?? true;
    }

    // Save preferences
    settingsForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const preferences = {
            language: language.value,
            threshold: Number(threshold.value),
            autoRefactoring: autoRefactoring.checked
        };

        if (preferences.threshold < 1) {
            alert("Threshold must be at least 1 line.");
            return;
        }

        localStorage.setItem(
            "jpLintPreferences",
            JSON.stringify(preferences)
        );

        saveToast.textContent = "Preferences saved successfully!";
        saveToast.classList.remove("hidden");
    });

    // Sign out
    const logoutButton = document.getElementById("logout-button");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            sessionStorage.clear();
            window.location.href = "index.html";
        });
    }

});
