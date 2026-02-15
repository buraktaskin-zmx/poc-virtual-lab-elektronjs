/**
 * Tool Launcher Module - Electron version
 * Manages webview creation and navigation for different tools
 */

var ToolLauncher = {
  currentWebview: null,
  currentTool: null,

  log: function (msg) {
    var panel = document.getElementById("debug-panel");
    var time = new Date().toLocaleTimeString();
    panel.innerHTML += time + " | " + msg + "<br>";
    panel.scrollTop = panel.scrollHeight;
  },

  launch: function (toolKey) {
    var tool = TOOLS_CONFIG[toolKey];
    if (!tool) {
      this.log("ERROR: Tool not found: " + toolKey);
      return;
    }

    this.currentTool = tool;
    this.showToolView(tool);
    this.createWebview(toolKey, tool);
  },

  showToolView: function (tool) {
    document.getElementById("home").classList.add("hidden");
    document.getElementById("tool-view").classList.add("active");
    document.getElementById("toolbar-title").textContent = tool.name;
    document.getElementById("toolbar-domain").textContent = tool.url;
    document.getElementById("debug-panel").innerHTML = "";
  },

  createWebview: function (toolKey, tool) {
    var self = this;
    var container = document.getElementById("browser-container");
    container.innerHTML = "";

    var wv = document.createElement("webview");
    wv.setAttribute("src", tool.url);

    // DEĞIŞIKLIK: 'persist:' önekini kaldırıyoruz
    // Artık partition geçici olacak ve uygulama kapanınca silinecek
    wv.setAttribute("partition", "temp-tool-" + toolKey);

    wv.setAttribute("plugins", "true");

    container.appendChild(wv);

    this.currentWebview = wv;
    self.log("Webview created: " + tool.url);

    wv.addEventListener("did-start-loading", function () {
      self.log("LOADING: " + wv.getURL());
    });

    wv.addEventListener("did-stop-loading", function () {
      var currentUrl = wv.getURL();
      self.log("LOADED: " + currentUrl);

      // Logout URL kontrolü - eğer logout sayfasındaysak ana ekrana dön
      if (self.isLogoutUrl(currentUrl)) {
        self.log("LOGOUT DETECTED: Returning to home screen");
        setTimeout(function () {
          self.goHome();
        }, 1000); // 1 saniye bekle, kullanıcı ne olduğunu görebilsin
        return;
      }

      wv.executeJavaScript(
        `
        (function() {
          var buttons = document.querySelectorAll('button, a');
          var result = [];
          for (var i = 0; i < buttons.length && i < 15; i++) {
            result.push(buttons[i].tagName + ': ' + buttons[i].textContent.trim().substring(0, 40));
          }
          return result.join(' | ');
        })();
      `,
      )
        .then(function (res) {
          if (res) {
            self.log("BUTTONS: " + res);
          }
        })
        .catch(function (err) {
          self.log("ERROR reading buttons: " + err.message);
        });
    });

    wv.addEventListener("did-fail-load", function (e) {
      if (e.errorCode !== -3) {
        self.log(
          "LOAD FAILED: " + e.validatedURL + " (code: " + e.errorCode + ")",
        );
      }
    });

    wv.addEventListener("new-window", function (e) {
      self.log("NEW WINDOW: " + e.url);
      require("electron").shell.openExternal(e.url);
    });

    wv.addEventListener("console-message", function (e) {
      self.log("CONSOLE: " + e.message);
    });

    this.attachNavigationGuard(wv, tool);
    window.LoginInjector.inject(toolKey, wv);
  },

  /**
   * Checks if a URL is a logout/signout page
   * @param {string} url - The URL to check
   * @returns {boolean} True if it's a logout URL
   */
  isLogoutUrl: function (url) {
    if (!url) return false;

    var urlLower = url.toLowerCase();
    var logoutPatterns = [
      "/logout",
      "/signout",
      "/sign-out",
      "/auth/logout",
      "/auth/signout",
      "/account/logout",
      "/user/logout",
      "logout.php",
      "signout.php",
    ];

    return logoutPatterns.some(function (pattern) {
      return urlLower.includes(pattern);
    });
  },

  attachNavigationGuard: function (wv, tool) {
    var self = this;

    wv.addEventListener("will-navigate", function (e) {
      try {
        var url = e.url;

        if (
          url === "about:blank" ||
          url.startsWith("data:") ||
          url.startsWith("blob:")
        ) {
          return;
        }

        var urlObj = new URL(url);
        var isAllowed = tool.allowedDomains.some(function (domain) {
          return urlObj.hostname.includes(domain);
        });

        if (!isAllowed) {
          self.log("BLOCKED: " + urlObj.hostname);
          e.preventDefault();
          wv.loadURL(tool.url);
        } else {
          document.getElementById("toolbar-domain").textContent =
            urlObj.hostname;
        }
      } catch (err) {
        self.log("ERROR: " + err.message);
      }
    });

    wv.addEventListener("did-navigate", function (e) {
      try {
        var url = e.url;

        if (
          url === "about:blank" ||
          url.startsWith("data:") ||
          url.startsWith("blob:")
        ) {
          return;
        }

        var urlObj = new URL(url);
        document.getElementById("toolbar-domain").textContent = urlObj.hostname;

        // Her navigation'da logout kontrolü yap
        if (self.isLogoutUrl(url)) {
          self.log("LOGOUT PAGE: " + url);
        }
      } catch (err) {
        self.log("ERROR updating domain: " + err.message);
      }
    });
  },

  goHome: function () {
    document.getElementById("home").classList.remove("hidden");
    document.getElementById("tool-view").classList.remove("active");

    var container = document.getElementById("browser-container");
    container.innerHTML = "";

    this.currentWebview = null;
    this.currentTool = null;
  },
};
