const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "loudr_auth_secret_key";

module.exports = (req, res, next) => {
    // Allow bypassing authentication specifically for the image proxy route
    if (req.path === "/proxy/image") {
        return next();
    }

    const authHeader = req.headers["authorization"];
    if (!authHeader) {
        return res.status(401).json({ error: "Access token is missing" });
    }

    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0] !== "Bearer") {
        return res.status(401).json({ error: "Token format must be Bearer <token>" });
    }

    const token = parts[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired session token" });
    }
};
