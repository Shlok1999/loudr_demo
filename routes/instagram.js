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

router.get("/proxy/image", controller.proxyImage);
router.get("/:username", authenticate, controller.profile);
router.get("/:username/posts", authenticate, controller.posts);
router.get("/post/:shortcode/comments", authenticate, controller.comments);
router.post("/summarize", authenticate, controller.summarize);
router.post("/plan-growth", authenticate, controller.planGrowth);

module.exports = router;