// Load environment variables from .env file if it exists
const fs = require("fs");
const path = require("path");
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
    try {
        const envContent = fs.readFileSync(envPath, "utf-8");
        envContent.split(/\r?\n/).forEach(line => {
            const cleanLine = line.trim();
            if (cleanLine && !cleanLine.startsWith("#")) {
                const parts = cleanLine.split("=");
                if (parts.length >= 2) {
                    const key = parts[0].trim();
                    let val = parts.slice(1).join("=").trim();
                    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                        val = val.slice(1, -1);
                    }
                    process.env[key] = val;
                }
            }
        });
    } catch (e) {
        console.error("Error reading .env file:", e);
    }
}

const express = require("express");
const mongoose = require("mongoose");
const instagramRoutes = require("./routes/instagram");
const authRoutes = require("./routes/auth");
const authMiddleware = require("./middleware/authMiddleware");

// Connect to MongoDB Atlas
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
    console.error("Critical: MONGODB_URI is missing from environment variables!");
    process.exit(1);
}

mongoose.connect(MONGODB_URI)
    .then(() => console.log("Connected to MongoDB Atlas successfully"))
    .catch((err) => {
        console.error("MongoDB Atlas connection failed:", err);
        process.exit(1);
    });

const app = express();

app.use(express.json());

// Enable CORS with authorization header support
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, x-session-id, authorization");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
    
    // Respond to preflight OPTIONS requests immediately
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }
    next();
});

app.use(express.static("public"));

// Config route to securely fetch client-side Firebase credentials
app.get("/config/firebase", (req, res) => {
    res.json({
        apiKey: process.env.FIREBASE_API_KEY || "",
        authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
        projectId: process.env.FIREBASE_PROJECT_ID || "",
        appId: process.env.FIREBASE_APP_ID || ""
    });
});

app.use("/auth", authRoutes);
app.use("/instagram", authMiddleware, instagramRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});