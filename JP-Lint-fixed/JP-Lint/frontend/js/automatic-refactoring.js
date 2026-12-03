
// Check logged-in user
const userName = sessionStorage.getItem("jpLintUser");

if (!userName) {
    window.location.href = "index.html";
} else {
    document.getElementById("sidebar-user").textContent = userName;

    document.getElementById("user-avatar").textContent =
        userName.charAt(0).toUpperCase();
}


// Apply Refactoring Button
const applyButton = document.getElementById("apply-btn");
const statusPill = document.getElementById("status-pill");

applyButton.addEventListener("click", function () {

    applyButton.disabled = true;

    applyButton.innerHTML = `
        <span class="material-symbols-outlined">check_circle</span>
        Refactoring Applied
    `;

    applyButton.classList.remove("bg-light-primary", "hover:bg-blue-800");
    applyButton.classList.add("bg-success");

    statusPill.textContent = "Refactored";

    statusPill.classList.remove("bg-blue-100", "text-blue-800");
    statusPill.classList.add("bg-green-100", "text-green-800");

    alert("Refactoring applied successfully!");

});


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
