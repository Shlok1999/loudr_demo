const fs = require("fs");
const path = require("path");

const dbDir = path.join(__dirname, "../database");
const dbPath = path.join(dbDir, "users.json");

// Ensure database directory and file exist
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify([], null, 4), "utf8");
}

function readUsers() {
    try {
        const data = fs.readFileSync(dbPath, "utf8");
        return JSON.parse(data);
    } catch (err) {
        console.error("Error reading database:", err);
        return [];
    }
}

function writeUsers(users) {
    try {
        fs.writeFileSync(dbPath, JSON.stringify(users, null, 4), "utf8");
        return true;
    } catch (err) {
        console.error("Error writing database:", err);
        return false;
    }
}

exports.findUserByEmail = (email) => {
    const users = readUsers();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase());
};

exports.findUserByUid = (uid) => {
    const users = readUsers();
    return users.find(u => u.uid === uid);
};

exports.createUser = (userData) => {
    const users = readUsers();
    
    // Check if user already exists
    const existing = users.find(u => u.uid === userData.uid || u.email.toLowerCase() === userData.email.toLowerCase());
    if (existing) {
        return existing;
    }
    
    const newUser = {
        uid: userData.uid,
        email: userData.email.toLowerCase(),
        name: userData.name || "",
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    writeUsers(users);
    return newUser;
};
