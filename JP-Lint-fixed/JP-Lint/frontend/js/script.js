
const API_URL = "http://127.0.0.1:5001";

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const message = document.getElementById("message");
const heading = document.getElementById("brand-heading");

// Show Signup
document.getElementById("show-signup").addEventListener("click", (e) => {
    e.preventDefault();

    loginForm.classList.add("hidden");
    signupForm.classList.remove("hidden");

    heading.innerHTML = "Start cleaner Java &<br>Python codebases.";
    message.textContent = "";
});

// Show Login
document.getElementById("show-login").addEventListener("click", (e) => {
    e.preventDefault();

    signupForm.classList.add("hidden");
    loginForm.classList.remove("hidden");

    heading.innerHTML = "Detect code smells.<br>Refactor with precision.";
    message.textContent = "";
});

// SIGNUP
document.getElementById("signup").addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    if (password !== confirmPassword) {
        message.textContent = "Passwords do not match!";
        return;
    }

    message.textContent = "Creating your account...";

    try {
        const response = await fetch(`${API_URL}/signup`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        message.textContent = data.message;

        if (response.ok) {
            document.getElementById("signup").reset();

            setTimeout(() => {
                signupForm.classList.add("hidden");
                loginForm.classList.remove("hidden");

                heading.innerHTML = "Detect code smells.<br>Refactor with precision.";
                message.textContent = "Now sign in with your new account.";
            }, 1200);
        }

    } catch (error) {
        message.textContent = "Backend connection failed. Check Flask server.";
        console.error(error);
    }
});

// LOGIN
document.getElementById("login").addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    message.textContent = "Signing in...";

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        message.textContent = data.message;

        if (response.ok) {

            // Save logged-in user's information
            sessionStorage.setItem("jpLintUser", data.name);
            sessionStorage.setItem("jpLintUserId", data.userId);
            sessionStorage.setItem("jpLintEmail", data.email);

            // Redirect to Dashboard
            window.location.href = "dashboard.html";
        }

    } catch (error) {
        message.textContent = "Backend connection failed. Check Flask server.";
        console.error(error);
    }
});

// Forgot Password
document.getElementById("forgot-password").addEventListener("click", (e) => {
    e.preventDefault();
    message.textContent = "Password recovery will be added later.";
});
