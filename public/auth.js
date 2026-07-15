import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Global auth state variables
let firebaseAuth = null;
let useMock = false;
let currentMode = "login"; // "login" or "signup"

const API_BASE_URL = window.location.origin;

// Set up UI Switch Tab global functions
window.switchTab = (mode) => {
    currentMode = mode;
    const tabLogin = document.getElementById("tab-login");
    const tabSignup = document.getElementById("tab-signup");
    const groupName = document.getElementById("group-name");
    const submitText = document.getElementById("auth-submit-text");
    const switchPrompt = document.getElementById("switch-prompt");
    const nameInput = document.getElementById("name-input");
    const errorBanner = document.getElementById("auth-error");

    errorBanner.classList.add("hidden");

    if (mode === "login") {
        tabLogin.classList.add("active");
        tabSignup.classList.remove("active");
        groupName.classList.add("hidden");
        nameInput.required = false;
        submitText.textContent = "Log In";
        switchPrompt.innerHTML = `Don't have an account? <span class="auth-switch-link" onclick="switchTab('signup')">Register</span>`;
    } else {
        tabLogin.classList.remove("active");
        tabSignup.classList.add("active");
        groupName.classList.remove("hidden");
        nameInput.required = true;
        submitText.textContent = "Sign Up";
        switchPrompt.innerHTML = `Already have an account? <span class="auth-switch-link" onclick="switchTab('login')">Log In</span>`;
    }
};

// Handle Authentication Form Submit
window.handleSubmit = async (event) => {
    event.preventDefault();
    const email = document.getElementById("email-input").value.trim();
    const password = document.getElementById("password-input").value.trim();
    const name = document.getElementById("name-input").value.trim();
    const errorBanner = document.getElementById("auth-error");
    const errMsg = document.getElementById("auth-error-msg");
    const submitBtn = document.getElementById("auth-submit-btn");

    errorBanner.classList.add("hidden");
    submitBtn.disabled = true;

    try {
        let authResult = null;

        if (useMock) {
            // Mock authentication flow
            if (currentMode === "signup") {
                const mockUid = "mock_uid_" + Math.random().toString(36).substring(2, 11);
                authResult = { uid: mockUid, email, displayName: name };

                // Sync registration request with local Express backend
                const syncResponse = await fetch(`${API_BASE_URL}/auth/signup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ uid: mockUid, email, name })
                });
                const syncData = await syncResponse.json();
                if (syncData.error) throw new Error(syncData.error);

                // Save token in localStorage
                localStorage.setItem("loudr_token", syncData.token);
                localStorage.setItem("loudr_user", JSON.stringify(syncData.user));
            } else {
                // Mock login flow
                const mockUid = "mock_uid_" + email.split("@")[0];
                const syncResponse = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ uid: mockUid, email, name: email.split("@")[0] })
                });
                const syncData = await syncResponse.json();
                if (syncData.error) throw new Error(syncData.error);

                // Save token in localStorage
                localStorage.setItem("loudr_token", syncData.token);
                localStorage.setItem("loudr_user", JSON.stringify(syncData.user));
            }
        } else {
            // Real Firebase authentication SDK calls
            if (currentMode === "signup") {
                const userCredential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
                const user = userCredential.user;

                const syncResponse = await fetch(`${API_BASE_URL}/auth/signup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ uid: user.uid, email: user.email, name })
                });
                const syncData = await syncResponse.json();
                if (syncData.error) throw new Error(syncData.error);

                localStorage.setItem("loudr_token", syncData.token);
                localStorage.setItem("loudr_user", JSON.stringify(syncData.user));
            } else {
                const userCredential = await signInWithEmailAndPassword(firebaseAuth, email, password);
                const user = userCredential.user;

                const syncResponse = await fetch(`${API_BASE_URL}/auth/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ uid: user.uid, email: user.email, name: user.displayName || "" })
                });
                const syncData = await syncResponse.json();
                if (syncData.error) throw new Error(syncData.error);

                localStorage.setItem("loudr_token", syncData.token);
                localStorage.setItem("loudr_user", JSON.stringify(syncData.user));
            }
        }

        // Navigate to scraper dashboard
        window.location.href = "index.html";
    } catch (err) {
        console.error("Authentication failed:", err);
        errMsg.textContent = err.message || "Authentication failed. Please verify credentials.";
        errorBanner.classList.remove("hidden");
        submitBtn.disabled = false;
    }
};

// Initial Config Fetch & Setup
(async () => {
    try {
        const configResponse = await fetch(`${API_BASE_URL}/config/firebase`);
        const firebaseConfig = await configResponse.json();

        if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId) {
            console.warn("Firebase credentials missing from .env. Running in Mock Sandbox mode.");
            useMock = true;
            document.getElementById("mock-warning").classList.remove("hidden");
        } else {
            const app = initializeApp(firebaseConfig);
            firebaseAuth = getAuth(app);
        }
    } catch (err) {
        console.error("Config fetch error, falling back to mock authentication:", err);
        useMock = true;
        document.getElementById("mock-warning").classList.remove("hidden");
    }
})();
