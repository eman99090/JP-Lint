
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
