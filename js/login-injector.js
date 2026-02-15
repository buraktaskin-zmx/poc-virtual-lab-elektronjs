/**
 * Login Injector - Electron version
 * Automatically fills in credentials on Google OAuth pages
 * Note: In Electron, webview API works differently than NW.js
 */

(function () {
  "use strict";

  var LoginInjector = {
    _credentials: null,
    _phase: "idle", // idle | watching | email-done | password-done

    /**
     * Starts the login injection process for a given tool
     * @param {string} toolKey - The tool identifier
     * @param {HTMLElement} webview - The Electron webview element
     */
    inject: function (toolKey, webview) {
      var creds = window.CredentialManager.getCredential(toolKey);
      if (!creds) {
        console.log("[LoginInjector] No credentials found for:", toolKey);
        return;
      }

      this._credentials = creds;
      this._phase = "watching";

      var self = this;

      // In Electron, webview uses 'did-stop-loading' instead of 'loadstop'
      webview.addEventListener("did-stop-loading", function () {
        var url = webview.getURL();

        // Only intervene on Google account pages
        if (!url.includes("accounts.google.com")) {
          return;
        }

        console.log("[LoginInjector] Google page detected:", url);

        // Email page
        if (
          self._phase === "watching" &&
          (url.includes("identifier") || url.includes("ServiceLogin"))
        ) {
          self._fillEmail(webview);
          return;
        }

        // Password page
        if (
          self._phase === "email-done" &&
          (url.includes("challenge") || url.includes("pwd"))
        ) {
          self._fillPassword(webview);
          return;
        }
      });
    },

    /**
     * Fills in the email field on Google login page
     * @param {HTMLElement} webview - The Electron webview element
     */
    _fillEmail: function (webview) {
      var self = this;
      var email = this._credentials.username;

      var script =
        "(function() {" +
        'var input = document.querySelector("input[type=email]") || document.querySelector("#identifierId");' +
        'if (!input) return "no-input";' +
        "input.focus();" +
        "input.value = " +
        JSON.stringify(email) +
        ";" +
        'input.dispatchEvent(new Event("input", { bubbles: true }));' +
        'input.dispatchEvent(new Event("change", { bubbles: true }));' +
        "setTimeout(function() {" +
        '  var btn = document.querySelector("#identifierNext") || document.querySelector("button[type=submit]");' +
        "  if (btn) btn.click();" +
        "}, 600);" +
        'return "ok";' +
        "})();";

      setTimeout(function () {
        // In Electron, executeJavaScript is used instead of executeScript
        webview
          .executeJavaScript(script)
          .then(function (result) {
            console.log("[LoginInjector] Email fill result:", result);
            if (result === "ok") {
              self._phase = "email-done";
            }
          })
          .catch(function (err) {
            console.error("[LoginInjector] Email fill error:", err);
          });
      }, 1500);
    },

    /**
     * Fills in the password field on Google login page
     * @param {HTMLElement} webview - The Electron webview element
     */
    _fillPassword: function (webview) {
      var self = this;
      var password = this._credentials.password;

      var script =
        "(function() {" +
        'var input = document.querySelector("input[type=password]") || document.querySelector("input[name=Passwd]");' +
        'if (!input) return "no-input";' +
        "input.focus();" +
        "input.value = " +
        JSON.stringify(password) +
        ";" +
        'input.dispatchEvent(new Event("input", { bubbles: true }));' +
        'input.dispatchEvent(new Event("change", { bubbles: true }));' +
        "setTimeout(function() {" +
        '  var btn = document.querySelector("#passwordNext") || document.querySelector("button[type=submit]");' +
        "  if (btn) btn.click();" +
        "}, 600);" +
        'return "ok";' +
        "})();";

      setTimeout(function () {
        webview
          .executeJavaScript(script)
          .then(function (result) {
            console.log("[LoginInjector] Password fill result:", result);
            if (result === "ok") {
              self._phase = "password-done";
            }
          })
          .catch(function (err) {
            console.error("[LoginInjector] Password fill error:", err);
          });
      }, 1500);
    },
  };

  // Expose to global scope
  window.LoginInjector = LoginInjector;
})();
