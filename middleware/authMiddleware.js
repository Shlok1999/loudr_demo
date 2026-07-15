const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "loudr_auth_secret_key";

module.exports = (req, res, next) => {
    // Bypass authentication checks for preflight OPTIONS requests
    if (req.method === "OPTIONS") {
        return next();
    }

    // Allow bypassing authentication specifically for the image proxy route
    if (req.path.startsWith("/proxy/image")) {
        return next();
    }

    const authHeader = req.headers["authorization"];
    if (!authHeader) {
        return res.status(401).json({ error: "Access token is missing" });
    }

    console.log(`[authMiddleware] Header: ${authHeader}`);
    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0] !== "Bearer") {
        console.error(`[authMiddleware] Invalid token format: ${authHeader}`);
        return res.status(401).json({ error: "Token format must be Bearer <token>" });
    }

    const token = parts[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        console.error(`[authMiddleware] JWT verification failed for token "${token}":`, err.message);
        return res.status(401).json({ error: "Invalid or expired session token" });
    }
};
