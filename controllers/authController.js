const jwt = require("jsonwebtoken");
const dbService = require("../services/databaseService");

const JWT_SECRET = process.env.JWT_SECRET || "loudr_auth_secret_key";
const JWT_EXPIRES_IN = "7d";

exports.signup = async (req, res) => {
    try {
        const { uid, email, name } = req.body;
        if (!uid || !email) {
            return res.status(400).json({ error: "Missing required fields: uid, email" });
        }

        const user = await dbService.createUser({ uid, email, name });
        const token = jwt.sign({ uid: user.uid, email: user.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

        res.json({ token, user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { uid, email, name } = req.body;
        if (!uid || !email) {
            return res.status(400).json({ error: "Missing required fields: uid, email" });
        }

        let user = await dbService.findUserByUid(uid);
        if (!user) {
            // Auto-sync/register if the user registered on Firebase but local database record is missing
            user = await dbService.createUser({ uid, email, name });
        }

        const token = jwt.sign({ uid: user.uid, email: user.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

        res.json({ token, user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
