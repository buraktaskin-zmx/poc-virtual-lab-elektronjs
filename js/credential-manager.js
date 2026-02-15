/**
 * Credential Manager - Electron version
 * Handles encrypted credential storage and retrieval
 */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

// Get the application directory
// In Electron, we use app.getPath() or __dirname
const APP_DIR = __dirname;

const KEY_FILE = path.join(APP_DIR, ".secret-key");
const CRED_FILE = path.join(APP_DIR, "credentials.enc");

/**
 * Decrypts encrypted text using AES-256-GCM
 * @param {string} encryptedText - The encrypted data in format: iv:tag:encrypted
 * @param {string} keyHex - The encryption key in hexadecimal format
 * @returns {string} Decrypted text
 */
function decrypt(encryptedText, keyHex) {
  const key = Buffer.from(keyHex, "hex");
  const parts = encryptedText.split(":");
  const iv = Buffer.from(parts[0], "hex");
  const tag = Buffer.from(parts[1], "hex");
  const encrypted = parts[2];

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

/**
 * Retrieves credentials for a specific tool
 * @param {string} toolKey - The identifier for the tool (e.g., 'chatgpt', 'claude')
 * @returns {Object|null} Credentials object with username and password, or null if not found
 */
function getCredential(toolKey) {
  try {
    // Check if both key and credential files exist
    if (!fs.existsSync(KEY_FILE) || !fs.existsSync(CRED_FILE)) {
      console.log("[CredentialManager] Credential files not found");
      return null;
    }

    // Read the encryption key
    const keyHex = fs.readFileSync(KEY_FILE, "utf8").trim();

    // Read and decrypt the credential data
    const encData = fs.readFileSync(CRED_FILE, "utf8").trim();
    const allCredentials = JSON.parse(decrypt(encData, keyHex));

    // Return the specific tool's credentials
    return allCredentials[toolKey] || null;
  } catch (err) {
    console.error("[CredentialManager] Error reading credentials:", err);
    return null;
  }
}

/**
 * Returns the application directory path
 * @returns {string} Application directory path
 */
function getAppDir() {
  return APP_DIR;
}

// Export functions for use in other modules
// In Electron with nodeIntegration, we can use either module.exports or window
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getCredential,
    getAppDir,
  };
}

// Also attach to window for compatibility with browser-side code
if (typeof window !== "undefined") {
  window.CredentialManager = {
    getCredential,
    getAppDir,
  };
}
