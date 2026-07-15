const router = require("express").Router();
const controller = require("../controllers/instagramController");

// Authentication middleware
const authenticate = (req, res, next) => {
    const serverPassword = process.env.ACCESS_PASSWORD;
    if (!serverPassword) {
        return next();
    }
    const userPassword = req.headers['x-access-token'] || req.query.accesstoken;
    if (userPassword === serverPassword) {
        return next();
    }
    return res.status(401).json({
        error: "Access Denied: Invalid Access Password. Please enter the correct password in the sidebar."
    });
};

// Memory-based Rate Limiter (3 profiles per 10 minutes)
const rateLimitCache = {};

const rateLimiter = (req, res, next) => {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const now = Date.now();
    const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
    const MAX_REQUESTS = 3;

    if (!rateLimitCache[ip]) {
        rateLimitCache[ip] = [];
    }

    // Filter out requests older than the 10-minute window
    rateLimitCache[ip] = rateLimitCache[ip].filter(timestamp => now - timestamp < WINDOW_MS);

    if (rateLimitCache[ip].length >= MAX_REQUESTS) {
        const oldestRequest = rateLimitCache[ip][0];
        const resetTimeMs = WINDOW_MS - (now - oldestRequest);
        const resetMinutes = Math.ceil(resetTimeMs / 60000);
        return res.status(429).json({
            error: `Rate Limit Exceeded: You can only scrape up to 3 profiles every 10 minutes. Please try again in ${resetMinutes} minute(s).`
        });
    }

    rateLimitCache[ip].push(now);
    next();
};

router.get("/proxy/image", controller.proxyImage);
router.get("/:username", authenticate, rateLimiter, controller.profile);
router.get("/:username/posts", authenticate, controller.posts);
router.get("/post/:shortcode/comments", authenticate, controller.comments);
router.post("/summarize", authenticate, controller.summarize);
router.post("/plan-growth", authenticate, controller.planGrowth);
router.post("/verify-auth", authenticate, (req, res) => {
    res.json({ success: true });
});

module.exports = router;