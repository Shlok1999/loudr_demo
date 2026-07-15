const User = require("../models/User");

exports.findUserByEmail = async (email) => {
    return await User.findOne({ email: email.toLowerCase() });
};

exports.findUserByUid = async (uid) => {
    return await User.findOne({ uid });
};

exports.createUser = async (userData) => {
    try {
        // Check if user already exists
        const existing = await User.findOne({ 
            $or: [
                { uid: userData.uid }, 
                { email: userData.email.toLowerCase() }
            ] 
        });
        if (existing) {
            return existing;
        }

        const newUser = new User({
            uid: userData.uid,
            email: userData.email.toLowerCase(),
            name: userData.name || ""
        });

        return await newUser.save();
    } catch (err) {
        console.error("Error creating user in MongoDB:", err);
        throw err;
    }
};
