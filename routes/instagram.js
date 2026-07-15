const router = require("express").Router();
const controller = require("../controllers/instagramController");

router.get("/proxy/image", controller.proxyImage);
router.get("/:username", controller.profile);
router.get("/:username/posts", controller.posts);
router.get("/post/:shortcode/comments", controller.comments);
router.post("/summarize", controller.summarize);
router.post("/plan-growth", controller.planGrowth);

module.exports = router;