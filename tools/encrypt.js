/**
 * Credentials Encryption Tool - Electron version
 * Usage: node tools/encrypt.js [command] [args]
 *
 * Commands:
 *   node tools/encrypt.js              - Interactive mode to add credentials
 *   node tools/encrypt.js list         - List all stored credentials (passwords hidden)
 *   node tools/encrypt.js add <tool> <email> <password>  - Add credential directly
 */

var crypto = require("crypto");
var fs = require("fs");
var path = require("path");
var readline = require("readline");

var APP_DIR = path.join(__dirname, "..");
var KEY_FILE = path.join(APP_DIR, ".secret-key");
var CRED_FILE = path.join(APP_DIR, "credentials.enc");

/**
 * Creates a new encryption key or retrieves existing one
 * @returns {string} Encryption key in hexadecimal format
 */
function getOrCreateKey() {
  if (fs.existsSync(KEY_FILE)) {
    return fs.readFileSync(KEY_FILE, "utf8").trim();
  }
  var key = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(KEY_FILE, key);
  console.log("✓ New encryption key created.");
  return key;
}

/**
 * Encrypts text using AES-256-GCM
 * @param {string} text - Text to encrypt
 * @param {string} keyHex - Encryption key in hexadecimal
 * @returns {string} Encrypted data in format: iv:tag:encrypted
 */
function encrypt(text, keyHex) {
  var key = Buffer.from(keyHex, "hex");
  var iv = crypto.randomBytes(12);
  var cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  var encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  var tag = cipher.getAuthTag();
  return iv.toString("hex") + ":" + tag.toString("hex") + ":" + encrypted;
}

/**
 * Decrypts encrypted text
 * @param {string} encryptedText - Encrypted data in format: iv:tag:encrypted
 * @param {string} keyHex - Encryption key in hexadecimal
 * @returns {string} Decrypted text
 */
function decrypt(encryptedText, keyHex) {
  var key = Buffer.from(keyHex, "hex");
  var parts = encryptedText.split(":");
  var iv = Buffer.from(parts[0], "hex");
  var tag = Buffer.from(parts[1], "hex");
  var encrypted = parts[2];

  var decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  var decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

/**
 * Loads existing credentials from file
 * @param {string} keyHex - Encryption key
 * @returns {Object} Credentials object
 */
function loadExistingCredentials(keyHex) {
  if (!fs.existsSync(CRED_FILE)) {
    return {};
  }
  try {
    var encData = fs.readFileSync(CRED_FILE, "utf8").trim();
    return JSON.parse(decrypt(encData, keyHex));
  } catch (err) {
    console.log("⚠ Could not read existing credentials, creating new file.");
    return {};
  }
}

/**
 * Saves credentials to encrypted file
 * @param {Object} credentials - Credentials object to save
 * @param {string} keyHex - Encryption key
 */
function saveCredentials(credentials, keyHex) {
  var encryptedData = encrypt(JSON.stringify(credentials), keyHex);
  fs.writeFileSync(CRED_FILE, encryptedData);
}

/**
 * Interactive mode for adding credentials
 */
function promptCredentials() {
  var rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  var keyHex = getOrCreateKey();
  var credentials = loadExistingCredentials(keyHex);

  console.log("\n=== Credential Storage Tool ===\n");
  console.log("Existing tools:", Object.keys(credentials).join(", ") || "None");
  console.log(
    "\nSupported tools: chatgpt, claude, gemini, figma, canva, midjourney\n",
  );

  rl.question("Tool name (e.g., chatgpt): ", function (toolKey) {
    toolKey = toolKey.trim().toLowerCase();

    if (!toolKey) {
      console.log("❌ Tool name cannot be empty!");
      rl.close();
      return;
    }

    rl.question("Email/Username: ", function (username) {
      rl.question("Password: ", function (password) {
        credentials[toolKey] = {
          username: username.trim(),
          password: password.trim(),
        };

        saveCredentials(credentials, keyHex);

        console.log("\n✓ Credentials saved successfully!");
        console.log("  Tool:", toolKey);
        console.log("  Email:", username.trim());
        console.log("  File:", CRED_FILE);

        rl.question("\nAdd another tool? (y/n): ", function (answer) {
          if (answer.toLowerCase() === "y") {
            rl.close();
            promptCredentials();
          } else {
            console.log("\n✓ Done!");
            rl.close();
          }
        });
      });
    });
  });
}

/**
 * Lists all stored credentials (passwords hidden)
 */
function listCredentials() {
  var keyHex = getOrCreateKey();
  var credentials = loadExistingCredentials(keyHex);

  console.log("\n=== Stored Credentials ===\n");

  if (Object.keys(credentials).length === 0) {
    console.log("No credentials stored yet.");
    console.log('Run "node tools/encrypt.js" to add credentials.\n');
    return;
  }

  Object.keys(credentials).forEach(function (tool) {
    console.log("Tool:", tool);
    console.log("  Email:", credentials[tool].username);
    console.log("  Password:", "********");
    console.log("");
  });
}

/**
 * Adds a credential directly from command line
 * @param {string} toolKey - Tool identifier
 * @param {string} username - Email or username
 * @param {string} password - Password
 */
function addCredential(toolKey, username, password) {
  var keyHex = getOrCreateKey();
  var credentials = loadExistingCredentials(keyHex);

  credentials[toolKey] = {
    username: username,
    password: password,
  };

  saveCredentials(credentials, keyHex);

  console.log("✓ Credential added:", toolKey);
  console.log("  Email:", username);
}

/**
 * Removes a credential
 * @param {string} toolKey - Tool identifier to remove
 */
function removeCredential(toolKey) {
  var keyHex = getOrCreateKey();
  var credentials = loadExistingCredentials(keyHex);

  if (!credentials[toolKey]) {
    console.log("❌ No credential found for:", toolKey);
    return;
  }

  delete credentials[toolKey];
  saveCredentials(credentials, keyHex);

  console.log("✓ Credential removed:", toolKey);
}

// Command line interface
var args = process.argv.slice(2);

if (args[0] === "list") {
  listCredentials();
} else if (args[0] === "add" && args[1] && args[2] && args[3]) {
  // Direct addition: node tools/encrypt.js add chatgpt email@gmail.com password123
  addCredential(args[1], args[2], args[3]);
} else if (args[0] === "remove" && args[1]) {
  // Remove credential: node tools/encrypt.js remove chatgpt
  removeCredential(args[1]);
} else if (args[0] === "help" || args[0] === "--help" || args[0] === "-h") {
  console.log("\nCredentials Encryption Tool\n");
  console.log("Usage:");
  console.log(
    "  node tools/encrypt.js                      - Interactive mode",
  );
  console.log(
    "  node tools/encrypt.js list                 - List all credentials",
  );
  console.log(
    "  node tools/encrypt.js add <tool> <email> <password>  - Add credential",
  );
  console.log(
    "  node tools/encrypt.js remove <tool>        - Remove credential",
  );
  console.log(
    "  node tools/encrypt.js help                 - Show this help\n",
  );
} else {
  promptCredentials();
}
