// ==UserScript==
// @name         Meiro Improvements
// @version      1.9.0
// @description  Meiro Better Workflow - fixed sort button functionality
// @author       Vojta Florian
// @match        *.meiro.io/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=meiro.io
// @downloadURL  https://raw.githubusercontent.com/vojtaflorian/Meiro-Improvements/main/meiro-improvements.user.js?v=@version
// @updateURL    https://raw.githubusercontent.com/vojtaflorian/Meiro-Improvements/main/meiro-improvements.user.js?v=@version
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  //===================================================================================
  // CONFIGURATION
  //===================================================================================

  /**
   * Central configuration object containing all script settings and constants
   */
  const CONFIG = {
    // Logging configuration
    logging: {
      enabled: false,
      level: "INFO", // DEBUG, INFO, WARN, ERROR
      prefix: "🔧 Meiro Better WF",
      includeTimestamp: true,
      includeStackTrace: true,
    },

    // Sort functionality configuration
    sort: {
      maxAttempts: 20,
      retryInterval: 500, // milliseconds
      initialDelay: 1000,
      clickDelay: 300,
      searchTerms: ["modified", "upraveno", "změněno", "modified at"],
    },

    // Form filling configuration
    form: {
      campaignUrlPattern: "meiro.io/channels/emails/campaigns",
      profileId: "00059461-1b48-f552-3d8c-9f0422f5aef8",
      maxFillAttempts: 30,
      fillInterval: 1000,
      menuOpenDelay: 500,
      selectDelay: 500,
      selectors: {
        userMenu: "[data-testid='user-menu']",
        email: ".clYaW",
        emailSelect: "[data-testid='send-test-emails-select']",
        emailInput: ".react-select-redux-field__input input",
        dropdownMenu: ".react-select-redux-field__menu",
        selectOption: "[data-testid='select-field-option']",
        profileInput: "input[data-testid='send-test-emails-profile-id']",
        multiValue: ".react-select-redux-field__multi-value",
      },
    },

    // Size monitor configuration
    sizeMonitor: {
      urlPattern: "meiro.io/channels/emails/campaigns",
      monitorInterval: 3000,
      selector: "textarea.ace_text-input",
      displayId: "size-display",
      position: {
        bottom: "10px",
        right: "10px",
      },
    },

    // Delete button focus configuration
    deleteButton: {
      selector: '[data-testid="confirm-modal-delete-button"]',
      focusInterval: 50,
      timeout: 2000,
    },

    // Autosave configuration
    autosave: {
      urlPattern: /\/channels\/emails\/campaigns/,
      interval: 90, // seconds
      saveButtonSelector: 'button[data-testid="submit-button"]',
      storageKey: "meiro-autosave-enabled",
    },

    // Editor layout configuration
    editorLayout: {
      urlPatterns: [
        /\/channels\/emails\/campaigns/,
        /\/channels\/emails\/templates/,
      ],
      resizeInterval: 1000,
      iframeId: "easy-email-pro-iframe",
      heightReserve: 150,
      minHeight: 800,
    },

    // Export destination filter configuration (Custom segments list)
    exportFilter: {
      urlPattern: /^\/segments\/custom\/?$/,
      tokenKey: "auth_token",
      resultStorageKey: "meiro-bulk-delete-result",
      buttonLabel: "Export to",
      pageSize: 100,
      maxPages: 50,
      parallelPages: 4, // pages requested at once
      syncDelay: 100, // milliseconds, debounce for DOM mutations
      reloadDelay: 300, // milliseconds, debounce for native filter changes
      runsCheckBatch: 6, // segments whose export runs are requested at once
      runsLimit: 50, // newest export runs fetched per segment
    },

    // Resource management
    resources: {
      cleanupOnUnload: true,
      maxIntervals: 50,
    },
  };

  //===================================================================================
  // LOGGING SYSTEM
  //===================================================================================

  /**
   * Centralized logging manager with multiple log levels and formatting
   * Provides consistent logging interface across the entire application
   */
  class Logger {
    constructor(config) {
      this.config = config;
      this.levels = {
        DEBUG: 0,
        INFO: 1,
        WARN: 2,
        ERROR: 3,
      };
      this.currentLevel = this.levels[config.level] || this.levels.INFO;
    }

    /**
     * Get formatted timestamp for log entries
     * @returns {string} Formatted timestamp
     */
    getTimestamp() {
      const now = new Date();
      return now.toISOString();
    }

    /**
     * Format log message with prefix, timestamp, and module information
     * @param {string} level - Log level
     * @param {string} module - Module name
     * @param {string} message - Log message
     * @returns {string} Formatted log message
     */
    formatMessage(level, module, message) {
      let formatted = `${this.config.prefix} [${level}]`;

      if (this.config.includeTimestamp) {
        formatted += ` [${this.getTimestamp()}]`;
      }

      formatted += ` [${module}]: ${message}`;
      return formatted;
    }

    /**
     * Check if message should be logged based on current log level
     * @param {string} level - Log level to check
     * @returns {boolean} True if message should be logged
     */
    shouldLog(level) {
      return this.config.enabled && this.levels[level] >= this.currentLevel;
    }

    /**
     * Log debug message
     * @param {string} module - Module name
     * @param {string} message - Log message
     * @param {*} data - Optional data to log
     */
    debug(module, message, data = null) {
      if (!this.shouldLog("DEBUG")) return;

      console.log(this.formatMessage("DEBUG", module, message));
      if (data) console.log(data);
    }

    /**
     * Log info message
     * @param {string} module - Module name
     * @param {string} message - Log message
     * @param {*} data - Optional data to log
     */
    info(module, message, data = null) {
      if (!this.shouldLog("INFO")) return;

      console.log(this.formatMessage("INFO", module, message));
      if (data) console.log(data);
    }

    /**
     * Log warning message
     * @param {string} module - Module name
     * @param {string} message - Log message
     * @param {*} data - Optional data to log
     */
    warn(module, message, data = null) {
      if (!this.shouldLog("WARN")) return;

      console.warn(this.formatMessage("WARN", module, message));
      if (data) console.warn(data);
    }

    /**
     * Log error message with optional stack trace
     * @param {string} module - Module name
     * @param {string} message - Error message
     * @param {Error} error - Error object
     */
    error(module, message, error = null) {
      if (!this.shouldLog("ERROR")) return;

      console.error(this.formatMessage("ERROR", module, message));

      if (error) {
        console.error("Error details:", error);
        if (this.config.includeStackTrace && error.stack) {
          console.error("Stack trace:", error.stack);
        }
      }
    }

    /**
     * Log performance metrics
     * @param {string} module - Module name
     * @param {string} operation - Operation name
     * @param {number} duration - Duration in milliseconds
     */
    performance(module, operation, duration) {
      if (!this.shouldLog("INFO")) return;

      console.log(
        this.formatMessage(
          "PERF",
          module,
          `Operation "${operation}" completed in ${duration}ms`,
        ),
      );
    }
  }

  //===================================================================================
  // RESOURCE MANAGER
  //===================================================================================

  /**
   * Centralized resource manager for intervals, timeouts, and observers
   * Ensures proper cleanup and prevents memory leaks
   */
  class ResourceManager {
    constructor(logger) {
      this.logger = logger;
      this.intervals = new Map();
      this.timeouts = new Map();
      this.observers = new Map();
      this.nextId = 0;

      this.logger.info("ResourceManager", "Resource manager initialized");

      // Register cleanup on page unload
      if (CONFIG.resources.cleanupOnUnload) {
        window.addEventListener("beforeunload", () => this.cleanupAll());
      }
    }

    /**
     * Generate unique ID for resource tracking
     * @returns {string} Unique resource ID
     */
    generateId() {
      return `resource_${this.nextId++}`;
    }

    /**
     * Register and start an interval
     * @param {Function} callback - Callback function
     * @param {number} delay - Delay in milliseconds
     * @param {string} description - Description for logging
     * @returns {string} Resource ID
     */
    registerInterval(callback, delay, description = "unnamed") {
      try {
        const id = this.generateId();
        const intervalId = setInterval(() => {
          try {
            callback();
          } catch (error) {
            this.logger.error(
              "ResourceManager",
              `Error in interval callback: ${description}`,
              error,
            );
          }
        }, delay);

        this.intervals.set(id, {
          intervalId,
          description,
          startTime: Date.now(),
        });

        this.logger.debug(
          "ResourceManager",
          `Registered interval: ${description} (ID: ${id})`,
        );

        if (this.intervals.size > CONFIG.resources.maxIntervals) {
          this.logger.warn(
            "ResourceManager",
            `High number of active intervals: ${this.intervals.size}`,
          );
        }

        return id;
      } catch (error) {
        this.logger.error(
          "ResourceManager",
          "Failed to register interval",
          error,
        );
        return null;
      }
    }

    /**
     * Register and start a timeout
     * @param {Function} callback - Callback function
     * @param {number} delay - Delay in milliseconds
     * @param {string} description - Description for logging
     * @returns {string} Resource ID
     */
    registerTimeout(callback, delay, description = "unnamed") {
      try {
        const id = this.generateId();
        const timeoutId = setTimeout(() => {
          try {
            callback();
            this.timeouts.delete(id); // Auto-cleanup after execution
          } catch (error) {
            this.logger.error(
              "ResourceManager",
              `Error in timeout callback: ${description}`,
              error,
            );
          }
        }, delay);

        this.timeouts.set(id, {
          timeoutId,
          description,
          startTime: Date.now(),
        });

        this.logger.debug(
          "ResourceManager",
          `Registered timeout: ${description} (ID: ${id})`,
        );

        return id;
      } catch (error) {
        this.logger.error(
          "ResourceManager",
          "Failed to register timeout",
          error,
        );
        return null;
      }
    }

    /**
     * Register a MutationObserver
     * @param {MutationObserver} observer - Observer instance
     * @param {string} description - Description for logging
     * @returns {string} Resource ID
     */
    registerObserver(observer, description = "unnamed") {
      try {
        const id = this.generateId();
        this.observers.set(id, {
          observer,
          description,
          startTime: Date.now(),
        });

        this.logger.debug(
          "ResourceManager",
          `Registered observer: ${description} (ID: ${id})`,
        );

        return id;
      } catch (error) {
        this.logger.error(
          "ResourceManager",
          "Failed to register observer",
          error,
        );
        return null;
      }
    }

    /**
     * Clear specific interval by ID
     * @param {string} id - Resource ID
     * @returns {boolean} Success status
     */
    clearInterval(id) {
      try {
        const resource = this.intervals.get(id);
        if (resource) {
          clearInterval(resource.intervalId);
          this.intervals.delete(id);

          const duration = Date.now() - resource.startTime;
          this.logger.debug(
            "ResourceManager",
            `Cleared interval: ${resource.description} (ran for ${duration}ms)`,
          );
          return true;
        }
        return false;
      } catch (error) {
        this.logger.error("ResourceManager", "Failed to clear interval", error);
        return false;
      }
    }

    /**
     * Clear specific timeout by ID
     * @param {string} id - Resource ID
     * @returns {boolean} Success status
     */
    clearTimeout(id) {
      try {
        const resource = this.timeouts.get(id);
        if (resource) {
          clearTimeout(resource.timeoutId);
          this.timeouts.delete(id);

          this.logger.debug(
            "ResourceManager",
            `Cleared timeout: ${resource.description}`,
          );
          return true;
        }
        return false;
      } catch (error) {
        this.logger.error("ResourceManager", "Failed to clear timeout", error);
        return false;
      }
    }

    /**
     * Disconnect specific observer by ID
     * @param {string} id - Resource ID
     * @returns {boolean} Success status
     */
    disconnectObserver(id) {
      try {
        const resource = this.observers.get(id);
        if (resource) {
          resource.observer.disconnect();
          this.observers.delete(id);

          const duration = Date.now() - resource.startTime;
          this.logger.debug(
            "ResourceManager",
            `Disconnected observer: ${resource.description} (ran for ${duration}ms)`,
          );
          return true;
        }
        return false;
      } catch (error) {
        this.logger.error(
          "ResourceManager",
          "Failed to disconnect observer",
          error,
        );
        return false;
      }
    }

    /**
     * Clean up all registered resources
     */
    cleanupAll() {
      this.logger.info("ResourceManager", "Starting cleanup of all resources");

      let cleanedCount = 0;

      try {
        // Clear all intervals
        for (const [id, resource] of this.intervals) {
          clearInterval(resource.intervalId);
          cleanedCount++;
        }
        this.intervals.clear();

        // Clear all timeouts
        for (const [id, resource] of this.timeouts) {
          clearTimeout(resource.timeoutId);
          cleanedCount++;
        }
        this.timeouts.clear();

        // Disconnect all observers
        for (const [id, resource] of this.observers) {
          resource.observer.disconnect();
          cleanedCount++;
        }
        this.observers.clear();

        this.logger.info(
          "ResourceManager",
          `Cleanup completed. Cleaned ${cleanedCount} resources`,
        );
      } catch (error) {
        this.logger.error("ResourceManager", "Error during cleanup", error);
      }
    }

    /**
     * Get current resource statistics
     * @returns {Object} Resource statistics
     */
    getStats() {
      return {
        intervals: this.intervals.size,
        timeouts: this.timeouts.size,
        observers: this.observers.size,
        total: this.intervals.size + this.timeouts.size + this.observers.size,
      };
    }
  }

  //===================================================================================
  // SORT MANAGER
  //===================================================================================

  /**
   * Manages automatic sorting functionality on list pages
   * Searches for and clicks the "Modified" sort button to sort by newest first
   */
  class SortManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.sort;
      this.attempts = 0;
      this.intervalId = null;
      this.isRunning = false;

      this.logger.info("SortManager", "Sort manager initialized");
    }

    /**
     * Find the sort button in the DOM
     * @returns {HTMLElement|null} Sort button element or null
     */
    findSortButton() {
      try {
        this.logger.debug("SortManager", "Searching for sort button");

        const allButtons = document.querySelectorAll("button");

        if (!allButtons || allButtons.length === 0) {
          this.logger.warn("SortManager", "No buttons found on page");
          return null;
        }

        this.logger.debug(
          "SortManager",
          `Found ${allButtons.length} buttons, searching for sort button`,
        );

        for (const button of allButtons) {
          if (!button || !button.textContent) continue;

          const text = button.textContent.trim().toLowerCase();

          if (this.config.searchTerms.some((term) => text.includes(term))) {
            this.logger.info(
              "SortManager",
              `Found sort button with text: "${button.textContent.trim()}"`,
            );
            return button;
          }
        }

        this.logger.debug(
          "SortManager",
          "Sort button not found in current DOM state",
        );
        return null;
      } catch (error) {
        this.logger.error(
          "SortManager",
          "Error while searching for sort button",
          error,
        );
        return null;
      }
    }

    /**
     * Click the sort button twice to sort by newest first
     * @param {HTMLElement} button - Button element to click
     * @returns {Promise<boolean>} Success status
     */
    async clickSortButton(button) {
      try {
        if (!button) {
          this.logger.warn("SortManager", "Cannot click null button");
          return false;
        }

        this.logger.info("SortManager", "Executing sort button clicks");

        // First click to activate sort
        button.click();
        this.logger.debug("SortManager", "First click executed");

        // Wait for UI to update
        await this.sleep(this.config.clickDelay);

        // Second click to reverse order (newest first)
        button.click();
        this.logger.debug("SortManager", "Second click executed");

        this.logger.info(
          "SortManager",
          "Sort button clicked successfully - sorting by newest",
        );

        return true;
      } catch (error) {
        this.logger.error(
          "SortManager",
          "Error while clicking sort button",
          error,
        );
        return false;
      }
    }

    /**
     * Helper function for async sleep
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise}
     */
    sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /**
     * Search for sort button with retry logic
     */
    async searchForSortButton() {
      try {
        this.attempts++;
        this.logger.debug(
          "SortManager",
          `Sort button search attempt ${this.attempts}/${this.config.maxAttempts}`,
        );

        const button = this.findSortButton();

        if (button) {
          const success = await this.clickSortButton(button);

          if (success) {
            this.stopSearch();
            this.logger.info(
              "SortManager",
              "Sort functionality completed successfully",
            );
            return;
          }
        }

        if (this.attempts >= this.config.maxAttempts) {
          this.logger.warn(
            "SortManager",
            `Maximum attempts (${this.config.maxAttempts}) reached, stopping search`,
          );
          this.stopSearch();
        }
      } catch (error) {
        this.logger.error(
          "SortManager",
          "Error during sort button search",
          error,
        );
      }
    }

    /**
     * Stop the search interval
     */
    stopSearch() {
      try {
        if (this.intervalId) {
          this.resourceManager.clearInterval(this.intervalId);
          this.intervalId = null;
          this.isRunning = false;
          this.logger.info("SortManager", "Search stopped");
        }
      } catch (error) {
        this.logger.error("SortManager", "Error while stopping search", error);
      }
    }

    /**
     * Initialize and start the sort manager
     */
    initialize() {
      try {
        if (this.isRunning) {
          this.logger.warn("SortManager", "Sort manager already running");
          return;
        }

        this.logger.info("SortManager", "Starting sort manager initialization");

        this.isRunning = true;
        this.attempts = 0;

        // Start search after initial delay
        this.resourceManager.registerTimeout(
          () => {
            // First immediate attempt
            this.searchForSortButton();

            // Then regular interval attempts
            this.intervalId = this.resourceManager.registerInterval(
              () => this.searchForSortButton(),
              this.config.retryInterval,
              "Sort button search",
            );
          },
          this.config.initialDelay,
          "Sort manager initial delay",
        );
      } catch (error) {
        this.logger.error("SortManager", "Error during initialization", error);
        this.isRunning = false;
      }
    }
  }

  //===================================================================================
  // FORM AUTO-FILLER
  //===================================================================================

  /**
   * Automatically fills "Send to" email and Profile ID fields in campaign forms
   * Retrieves user email from menu and pre-fills form fields
   */
  class FormAutoFiller {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.form;
      this.userEmail = null;
      this.fillAttempts = 0;
      this.fillIntervalId = null;
      this.isInitialized = false;

      this.logger.info("FormAutoFiller", "Form auto-filler initialized");
    }

    /**
     * Check if current page is a campaign page
     * @returns {boolean} True if on campaign page
     */
    isCampaignPage() {
      const isCampaign = window.location.href.includes(
        this.config.campaignUrlPattern,
      );

      this.logger.debug("FormAutoFiller", `Campaign page check: ${isCampaign}`);

      return isCampaign;
    }

    /**
     * Safely query selector with error handling
     * @param {string} selector - CSS selector
     * @param {Element} parent - Parent element (optional)
     * @returns {Element|null} Found element or null
     */
    safeQuerySelector(selector, parent = document) {
      try {
        if (!selector) {
          this.logger.warn("FormAutoFiller", "Empty selector provided");
          return null;
        }

        return parent.querySelector(selector);
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          `Error querying selector: ${selector}`,
          error,
        );
        return null;
      }
    }

    /**
     * Retrieve user email from user menu
     * @returns {Promise<string|null>} User email or null
     */
    async getUserEmail() {
      try {
        this.logger.info("FormAutoFiller", "Starting user email retrieval");

        const userMenu = this.safeQuerySelector(this.config.selectors.userMenu);

        if (!userMenu) {
          this.logger.warn("FormAutoFiller", "User menu not found");
          return null;
        }

        this.logger.debug("FormAutoFiller", "User menu found, opening menu");

        userMenu.click();

        // Wait for menu to open
        await this.sleep(this.config.menuOpenDelay);

        const emailElement = this.safeQuerySelector(
          this.config.selectors.email,
        );

        if (!emailElement || !emailElement.textContent) {
          this.logger.warn(
            "FormAutoFiller",
            "Email element not found or empty",
          );
          return null;
        }

        const email = emailElement.textContent.trim();
        this.logger.info("FormAutoFiller", `User email retrieved: ${email}`);

        // Close menu by clicking outside or on menu again
        try {
          userMenu.click();
        } catch (e) {
          // Ignore errors when closing menu
        }

        return email;
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error retrieving user email",
          error,
        );
        return null;
      }
    }

    /**
     * Helper function for async sleep
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise}
     */
    sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /**
     * Simulate React input change event
     * Required for React-controlled components
     * @param {HTMLInputElement} input - Input element
     * @param {string} value - Value to set
     */
    simulateReactInput(input, value) {
      try {
        if (!input) {
          this.logger.warn(
            "FormAutoFiller",
            "Cannot simulate input on null element",
          );
          return;
        }

        this.logger.debug(
          "FormAutoFiller",
          `Simulating React input with value: ${value}`,
        );

        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set;

        nativeInputValueSetter.call(input, value);

        // Dispatch events in correct order for React
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));

        this.logger.debug("FormAutoFiller", "React input simulation completed");
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error simulating React input",
          error,
        );
      }
    }

    /**
     * Fill email field in the form
     * @returns {Promise<boolean>} Success status
     */
    async fillEmailField() {
      try {
        if (!this.userEmail) {
          this.logger.warn(
            "FormAutoFiller",
            "Cannot fill email field - user email not available",
          );
          return false;
        }

        this.logger.info("FormAutoFiller", "Filling email field");

        const emailContainer = this.safeQuerySelector(
          this.config.selectors.emailSelect,
        );

        if (!emailContainer) {
          this.logger.debug("FormAutoFiller", "Email container not found");
          return false;
        }

        const emailInput = this.safeQuerySelector(
          this.config.selectors.emailInput,
          emailContainer,
        );

        if (!emailInput) {
          this.logger.debug("FormAutoFiller", "Email input not found");
          return false;
        }

        // Check if already filled
        if (emailInput.value !== "") {
          this.logger.info("FormAutoFiller", "Email field already filled");
          return true;
        }

        // Focus and fill input
        emailInput.focus();
        this.simulateReactInput(emailInput, this.userEmail);

        // Wait for dropdown to appear
        await this.sleep(this.config.selectDelay);

        const dropdownMenu = this.safeQuerySelector(
          this.config.selectors.dropdownMenu,
        );

        if (!dropdownMenu) {
          this.logger.warn("FormAutoFiller", "Dropdown menu did not appear");
          return false;
        }

        const addEmailOption = this.safeQuerySelector(
          this.config.selectors.selectOption,
          dropdownMenu,
        );

        if (!addEmailOption) {
          this.logger.warn(
            "FormAutoFiller",
            "Add email option not found in dropdown",
          );
          return false;
        }

        if (addEmailOption.textContent.includes(this.userEmail)) {
          this.logger.info(
            "FormAutoFiller",
            `Clicking on email option: ${this.userEmail}`,
          );
          addEmailOption.click();
          return true;
        }

        return false;
      } catch (error) {
        this.logger.error("FormAutoFiller", "Error filling email field", error);
        return false;
      }
    }

    /**
     * Fill Profile ID field in the form
     * @returns {boolean} Success status
     */
    fillProfileIdField() {
      try {
        this.logger.info("FormAutoFiller", "Filling Profile ID field");

        const profileInput = this.safeQuerySelector(
          this.config.selectors.profileInput,
        );

        if (!profileInput) {
          this.logger.debug("FormAutoFiller", "Profile ID input not found");
          return false;
        }

        // Check if already filled correctly
        if (profileInput.value === this.config.profileId) {
          this.logger.info(
            "FormAutoFiller",
            "Profile ID already filled correctly",
          );
          return true;
        }

        this.simulateReactInput(profileInput, this.config.profileId);
        this.logger.info("FormAutoFiller", "Profile ID filled successfully");

        return true;
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error filling Profile ID field",
          error,
        );
        return false;
      }
    }

    /**
     * Check if form is completely filled
     * @returns {boolean} True if form is filled
     */
    isFormFilled() {
      try {
        const multiValue = this.safeQuerySelector(
          this.config.selectors.multiValue,
        );

        const profileInput = this.safeQuerySelector(
          this.config.selectors.profileInput,
        );

        const emailFilled = multiValue !== null;
        const profileFilled =
          profileInput && profileInput.value === this.config.profileId;

        return emailFilled && profileFilled;
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error checking form fill status",
          error,
        );
        return false;
      }
    }

    /**
     * Attempt to fill the form
     */
    async attemptFillForm() {
      try {
        this.fillAttempts++;

        this.logger.debug(
          "FormAutoFiller",
          `Form fill attempt ${this.fillAttempts}/${this.config.maxFillAttempts}`,
        );

        // Check if form is already filled
        if (this.isFormFilled()) {
          this.logger.info(
            "FormAutoFiller",
            "Form already filled, stopping fill attempts",
          );
          this.stopFilling();
          return;
        }

        // Fill email field if user email is available
        if (this.userEmail) {
          await this.fillEmailField();
        }

        // Fill Profile ID field
        this.fillProfileIdField();

        // Check if reached max attempts
        if (this.fillAttempts >= this.config.maxFillAttempts) {
          this.logger.warn(
            "FormAutoFiller",
            `Maximum fill attempts (${this.config.maxFillAttempts}) reached`,
          );
          this.stopFilling();
        }
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error during form fill attempt",
          error,
        );
      }
    }

    /**
     * Stop the fill interval
     */
    stopFilling() {
      try {
        if (this.fillIntervalId) {
          this.resourceManager.clearInterval(this.fillIntervalId);
          this.fillIntervalId = null;
          this.logger.info("FormAutoFiller", "Form filling stopped");
        }
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error stopping form filling",
          error,
        );
      }
    }

    /**
     * Initialize form auto-filler
     */
    async initialize() {
      try {
        if (!this.isCampaignPage()) {
          this.logger.info(
            "FormAutoFiller",
            "Not on campaign page, skipping initialization",
          );
          return;
        }

        if (this.isInitialized) {
          this.logger.warn(
            "FormAutoFiller",
            "Form auto-filler already initialized",
          );
          return;
        }

        this.logger.info(
          "FormAutoFiller",
          "Starting form auto-filler initialization",
        );

        this.isInitialized = true;

        // Get user email first
        this.resourceManager.registerTimeout(
          async () => {
            this.userEmail = await this.getUserEmail();

            if (this.userEmail) {
              this.logger.info(
                "FormAutoFiller",
                "User email retrieved, starting form filling",
              );
            } else {
              this.logger.warn(
                "FormAutoFiller",
                "Failed to retrieve user email",
              );
            }

            // Start fill interval
            this.fillIntervalId = this.resourceManager.registerInterval(
              () => this.attemptFillForm(),
              this.config.fillInterval,
              "Form filling",
            );
          },
          1000,
          "Form auto-filler initial delay",
        );
      } catch (error) {
        this.logger.error(
          "FormAutoFiller",
          "Error during initialization",
          error,
        );
        this.isInitialized = false;
      }
    }
  }

  //===================================================================================
  // CONTENT SIZE MONITOR
  //===================================================================================

  /**
   * Monitors and displays the size of content in Ace Editor
   * Shows a floating display with content size in KB
   */
  class ContentSizeMonitor {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.sizeMonitor;
      this.displayElement = null;
      this.monitorIntervalId = null;
      this.isInitialized = false;

      this.logger.info(
        "ContentSizeMonitor",
        "Content size monitor initialized",
      );
    }

    /**
     * Check if current page matches the monitor URL pattern
     * @returns {boolean} True if on target page
     */
    shouldMonitor() {
      const shouldMonitor = window.location.href.includes(
        this.config.urlPattern,
      );

      this.logger.debug(
        "ContentSizeMonitor",
        `Monitor check: ${shouldMonitor}`,
      );

      return shouldMonitor;
    }

    /**
     * Create or get the display element
     * @returns {HTMLElement} Display element
     */
    getOrCreateDisplayElement() {
      try {
        let element = document.getElementById(this.config.displayId);

        if (!element) {
          this.logger.debug("ContentSizeMonitor", "Creating display element");

          element = document.createElement("div");
          element.id = this.config.displayId;
          element.style.position = "fixed";
          element.style.bottom = this.config.position.bottom;
          element.style.right = this.config.position.right;
          element.style.padding = "10px";
          element.style.backgroundColor = "rgba(0, 0, 0, 0.7)";
          element.style.color = "white";
          element.style.borderRadius = "5px";
          element.style.fontSize = "14px";
          element.style.zIndex = "10000";
          element.style.display = "none";

          document.body.appendChild(element);

          this.logger.info("ContentSizeMonitor", "Display element created");
        }

        return element;
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error creating display element",
          error,
        );
        return null;
      }
    }

    /**
     * Calculate content size in bytes using UTF-8 encoding
     * @param {string} content - Content to measure
     * @returns {number} Size in bytes
     */
    calculateContentSize(content) {
      try {
        if (!content || content.length === 0) {
          return 0;
        }

        // Use TextEncoder for accurate UTF-8 byte count
        const encoder = new TextEncoder();
        const bytes = encoder.encode(content).length;

        this.logger.debug(
          "ContentSizeMonitor",
          `Calculated content size: ${bytes} bytes`,
        );

        return bytes;
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error calculating content size",
          error,
        );

        // Fallback to character count * 2 (UTF-8 approximation)
        return content.length * 2;
      }
    }

    /**
     * Get content from Ace Editor or textarea
     * @returns {string} Content text
     */
    getEditorContent() {
      try {
        const textarea = document.querySelector(this.config.selector);

        if (!textarea) {
          this.logger.debug("ContentSizeMonitor", "Textarea not found");
          return "";
        }

        // Try to get Ace Editor instance
        const aceEditor = textarea.closest(".ace_editor");

        if (aceEditor && window.ace) {
          try {
            const editor = window.ace.edit(aceEditor);
            const content = editor.getValue();

            this.logger.debug(
              "ContentSizeMonitor",
              "Content retrieved from Ace Editor",
            );

            return content;
          } catch (error) {
            this.logger.warn(
              "ContentSizeMonitor",
              "Failed to access Ace Editor, falling back to textarea",
              error,
            );
          }
        }

        // Fallback to textarea value
        this.logger.debug(
          "ContentSizeMonitor",
          "Content retrieved from textarea",
        );
        return textarea.value || "";
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error getting editor content",
          error,
        );
        return "";
      }
    }

    /**
     * Update the display with current content size
     */
    updateDisplay() {
      try {
        const content = this.getEditorContent();
        const sizeInBytes = this.calculateContentSize(content);
        const sizeInKB = (sizeInBytes / 1024).toFixed(2);

        const displayElement = this.getOrCreateDisplayElement();

        if (!displayElement) {
          this.logger.warn(
            "ContentSizeMonitor",
            "Display element not available",
          );
          return;
        }

        if (sizeInBytes > 0) {
          displayElement.style.display = "block";
          displayElement.innerHTML = `Velikost obsahu: ${sizeInKB} KB`;

          this.logger.debug(
            "ContentSizeMonitor",
            `Display updated: ${sizeInKB} KB`,
          );
        } else {
          displayElement.style.display = "none";

          this.logger.debug(
            "ContentSizeMonitor",
            "Content empty, hiding display",
          );
        }
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error updating display",
          error,
        );
      }
    }

    /**
     * Initialize content size monitor
     */
    initialize() {
      try {
        if (!this.shouldMonitor()) {
          this.logger.info(
            "ContentSizeMonitor",
            "Not on target page, skipping initialization",
          );
          return;
        }

        if (this.isInitialized) {
          this.logger.warn(
            "ContentSizeMonitor",
            "Content size monitor already initialized",
          );
          return;
        }

        this.logger.info("ContentSizeMonitor", "Starting content size monitor");

        this.isInitialized = true;

        // Start monitoring interval
        this.monitorIntervalId = this.resourceManager.registerInterval(
          () => this.updateDisplay(),
          this.config.monitorInterval,
          "Content size monitoring",
        );

        this.logger.info(
          "ContentSizeMonitor",
          "Content size monitor started successfully",
        );
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error during initialization",
          error,
        );
        this.isInitialized = false;
      }
    }

    /**
     * Stop monitoring
     */
    stop() {
      try {
        if (this.monitorIntervalId) {
          this.resourceManager.clearInterval(this.monitorIntervalId);
          this.monitorIntervalId = null;
          this.isInitialized = false;

          // Hide display element
          if (this.displayElement) {
            this.displayElement.style.display = "none";
          }

          this.logger.info(
            "ContentSizeMonitor",
            "Content size monitor stopped",
          );
        }
      } catch (error) {
        this.logger.error(
          "ContentSizeMonitor",
          "Error stopping monitor",
          error,
        );
      }
    }
  }

  //===================================================================================
  // STYLE MANAGER
  //===================================================================================

  /**
   * Manages custom CSS styles and dynamic class application
   * Improves layout and responsiveness of Meiro interface
   */
  class StyleManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.styleElement = null;
      this.observerId = null;
      this.isInitialized = false;

      // Define class mappings for dynamic application
      this.classMap = {
        "content-wrap": ["width-fill-content"],
        sm6GI: ["width-fill-content"],
        _9rPmH: ["width-fill-content"],
        ENn0I: ["width-fill-content"],
        _748bX: ["width-fill-content"],
        yHmIT: ["width-fill-content"],
        //,'box-border': ['width-auto']
      };

      this.logger.info("StyleManager", "Style manager initialized");
    }

    /**
     * Add custom CSS styles to the page
     * @returns {boolean} Success status
     */
    addStyles() {
      try {
        this.logger.info("StyleManager", "Adding custom styles");

        if (this.styleElement) {
          this.logger.warn("StyleManager", "Styles already added, skipping");
          return true;
        }

        this.styleElement = document.createElement("style");
        this.styleElement.type = "text/css";
        this.styleElement.innerHTML = `
                    /* Responsive width adjustments */
                    @media (max-width: 1250px) {
                        .dyn_width_small div div section {
                            max-width: 90% !important;
                            width: 90% !important;
                        }
                    }

                    @media (min-width: 1320px) {
                        .dyn_width_large div div section {
                            min-width: 95% !important;
                        }
                    }

                    /* Width utilities */
                    .max-width-92 { 
                        min-width: 92% !important; 
                    }
                    
                    .max-width-89 { 
                        min-width: 89% !important; 
                    }

                    /* Flex utilities */
                    .flex-730 { 
                        flex: 0 0 730px; 
                    }
                    
                    .flex-500 { 
                        flex: 0 0 500px; 
                    }
                    
                    .flex-auto { 
                        flex: auto !important; 
                    }

                    /* Text input adjustments */
                    .TextInput_wrapper__6i7yo .TextInput_row__J20k3 .TextInput_warningWrapper__20GtL {
                        min-width: 450px !important;
                    }

                    /* Dynamic width classes */
                    .width-auto-content { 
                        width: -webkit-fill-available; 
                        max-width: -webkit-fill-available; 
                    }
                    
                    .width-fill-content { 
                        width: -webkit-fill-available !important; 
                        max-width: -webkit-fill-available !important; 
                        flex: auto !important;
                    }
                    
                    .width-auto { 
                        width: auto !important;
                    }

                    /* Email editor adjustments */
                    .EmailEditor_emailEditor__18vqj { 
                        width: auto !important; 
                    }

                    /* Wrapper adjustments */
                    .wrapper { 
                        max-width: 1600px !important; 
                    }

                    /* Files content height */
                    .files .scrollable.files-content {
                        max-height: 350px !important;
                    }
                    /* Journey blocks */
                   ._8MLCv {
                       white-space: normal !important;
                       overflow: visible !important;
                       text-overflow: unset !important;
                       word-wrap: break-word;
                       height: auto;
                       }
                `;

        document.head.appendChild(this.styleElement);

        this.logger.info("StyleManager", "Custom styles added successfully");

        return true;
      } catch (error) {
        this.logger.error("StyleManager", "Error adding styles", error);
        return false;
      }
    }

    /**
     * Apply classes to matching elements
     * @returns {number} Number of elements updated
     */
    applyClasses() {
      try {
        let elementsUpdated = 0;

        this.logger.debug(
          "StyleManager",
          "Applying dynamic classes to elements",
        );

        for (const [targetClass, newClasses] of Object.entries(this.classMap)) {
          try {
            const selector = `.${targetClass}`;
            const elements = document.querySelectorAll(selector);

            if (elements.length === 0) {
              continue;
            }

            this.logger.debug(
              "StyleManager",
              `Found ${elements.length} elements with class: ${targetClass}`,
            );

            elements.forEach((element) => {
              if (!element) return;

              newClasses.forEach((newClass) => {
                if (!element.classList.contains(newClass)) {
                  element.classList.add(newClass);
                  elementsUpdated++;
                }
              });
            });
          } catch (error) {
            this.logger.error(
              "StyleManager",
              `Error processing class: ${targetClass}`,
              error,
            );
          }
        }

        if (elementsUpdated > 0) {
          this.logger.debug(
            "StyleManager",
            `Applied classes to ${elementsUpdated} elements`,
          );
        }

        return elementsUpdated;
      } catch (error) {
        this.logger.error("StyleManager", "Error applying classes", error);
        return 0;
      }
    }

    /**
     * Setup MutationObserver to watch for DOM changes
     */
    setupObserver() {
      try {
        this.logger.info("StyleManager", "Setting up DOM mutation observer");

        const observer = new MutationObserver((mutations) => {
          try {
            // Check if any relevant mutations occurred
            const hasRelevantMutations = mutations.some(
              (mutation) => mutation.addedNodes.length > 0,
            );

            if (hasRelevantMutations) {
              this.logger.debug(
                "StyleManager",
                "DOM mutations detected, reapplying classes",
              );
              this.applyClasses();
            }
          } catch (error) {
            this.logger.error(
              "StyleManager",
              "Error in mutation observer callback",
              error,
            );
          }
        });

        observer.observe(document.body, {
          childList: true,
          subtree: true,
        });

        this.observerId = this.resourceManager.registerObserver(
          observer,
          "Style manager DOM observer",
        );

        this.logger.info(
          "StyleManager",
          "DOM mutation observer set up successfully",
        );
      } catch (error) {
        this.logger.error("StyleManager", "Error setting up observer", error);
      }
    }

    /**
     * Initialize style manager
     */
    initialize() {
      try {
        if (this.isInitialized) {
          this.logger.warn("StyleManager", "Style manager already initialized");
          return;
        }

        this.logger.info(
          "StyleManager",
          "Starting style manager initialization",
        );

        // Add styles
        const stylesAdded = this.addStyles();

        if (!stylesAdded) {
          this.logger.error("StyleManager", "Failed to add styles");
          return;
        }

        // Apply classes initially
        this.applyClasses();

        // Setup observer for dynamic updates
        this.setupObserver();

        this.isInitialized = true;

        this.logger.info(
          "StyleManager",
          "Style manager initialized successfully",
        );
      } catch (error) {
        this.logger.error("StyleManager", "Error during initialization", error);
        this.isInitialized = false;
      }
    }

    /**
     * Stop style manager and cleanup
     */
    stop() {
      try {
        if (this.observerId) {
          this.resourceManager.disconnectObserver(this.observerId);
          this.observerId = null;
        }

        this.isInitialized = false;

        this.logger.info("StyleManager", "Style manager stopped");
      } catch (error) {
        this.logger.error(
          "StyleManager",
          "Error stopping style manager",
          error,
        );
      }
    }
  }

  //===================================================================================
  // DELETE BUTTON FOCUS MANAGER
  //===================================================================================

  /**
   * Automatically focuses the delete button in confirmation modals
   * Enables quick confirmation with Enter key
   */
  class DeleteButtonFocusManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.deleteButton;
      this.observerId = null;
      this.focusIntervalId = null;
      this.isInitialized = false;

      this.logger.info(
        "DeleteButtonFocusManager",
        "Delete button focus manager initialized",
      );
    }

    /**
     * Find and focus the delete button
     * @returns {boolean} Success status
     */
    focusDeleteButton() {
      try {
        const deleteButton = document.querySelector(this.config.selector);

        if (!deleteButton) {
          return false;
        }

        deleteButton.focus();

        this.logger.info(
          "DeleteButtonFocusManager",
          "Delete button focused successfully",
        );

        return true;
      } catch (error) {
        this.logger.error(
          "DeleteButtonFocusManager",
          "Error focusing delete button",
          error,
        );
        return false;
      }
    }

    /**
     * Try to focus delete button with retry mechanism
     */
    tryFocusDeleteButton() {
      try {
        this.logger.debug(
          "DeleteButtonFocusManager",
          "Starting delete button focus attempts",
        );

        // Clear any existing interval
        if (this.focusIntervalId) {
          this.resourceManager.clearInterval(this.focusIntervalId);
          this.focusIntervalId = null;
        }

        // Start new interval
        this.focusIntervalId = this.resourceManager.registerInterval(
          () => {
            const success = this.focusDeleteButton();

            if (success && this.focusIntervalId) {
              this.resourceManager.clearInterval(this.focusIntervalId);
              this.focusIntervalId = null;
            }
          },
          this.config.focusInterval,
          "Delete button focus attempts",
        );

        // Set timeout to stop trying
        this.resourceManager.registerTimeout(
          () => {
            if (this.focusIntervalId) {
              this.logger.debug(
                "DeleteButtonFocusManager",
                "Focus timeout reached, stopping attempts",
              );

              this.resourceManager.clearInterval(this.focusIntervalId);
              this.focusIntervalId = null;
            }
          },
          this.config.timeout,
          "Delete button focus timeout",
        );
      } catch (error) {
        this.logger.error(
          "DeleteButtonFocusManager",
          "Error trying to focus delete button",
          error,
        );
      }
    }

    /**
     * Setup MutationObserver to detect modal appearance
     */
    setupObserver() {
      try {
        this.logger.info(
          "DeleteButtonFocusManager",
          "Setting up modal detection observer",
        );

        const observer = new MutationObserver((mutations) => {
          try {
            for (const mutation of mutations) {
              if (mutation.addedNodes.length === 0) {
                continue;
              }

              for (const node of mutation.addedNodes) {
                if (node.nodeType !== 1) {
                  continue;
                }

                // Check if node contains delete button
                const hasDeleteButton = node.querySelector(
                  this.config.selector,
                );

                if (hasDeleteButton) {
                  this.logger.info(
                    "DeleteButtonFocusManager",
                    "Delete modal detected",
                  );
                  this.tryFocusDeleteButton();
                  break;
                }
              }
            }
          } catch (error) {
            this.logger.error(
              "DeleteButtonFocusManager",
              "Error in mutation observer callback",
              error,
            );
          }
        });

        observer.observe(document.body, {
          childList: true,
          subtree: true,
        });

        this.observerId = this.resourceManager.registerObserver(
          observer,
          "Delete button modal observer",
        );

        this.logger.info(
          "DeleteButtonFocusManager",
          "Modal detection observer set up successfully",
        );
      } catch (error) {
        this.logger.error(
          "DeleteButtonFocusManager",
          "Error setting up observer",
          error,
        );
      }
    }

    /**
     * Initialize delete button focus manager
     */
    initialize() {
      try {
        if (this.isInitialized) {
          this.logger.warn(
            "DeleteButtonFocusManager",
            "Delete button focus manager already initialized",
          );
          return;
        }

        this.logger.info(
          "DeleteButtonFocusManager",
          "Starting delete button focus manager",
        );

        this.setupObserver();

        this.isInitialized = true;

        this.logger.info(
          "DeleteButtonFocusManager",
          "Delete button focus manager initialized successfully",
        );
      } catch (error) {
        this.logger.error(
          "DeleteButtonFocusManager",
          "Error during initialization",
          error,
        );
        this.isInitialized = false;
      }
    }

    /**
     * Stop delete button focus manager
     */
    stop() {
      try {
        if (this.observerId) {
          this.resourceManager.disconnectObserver(this.observerId);
          this.observerId = null;
        }

        if (this.focusIntervalId) {
          this.resourceManager.clearInterval(this.focusIntervalId);
          this.focusIntervalId = null;
        }

        this.isInitialized = false;

        this.logger.info(
          "DeleteButtonFocusManager",
          "Delete button focus manager stopped",
        );
      } catch (error) {
        this.logger.error(
          "DeleteButtonFocusManager",
          "Error stopping delete button focus manager",
          error,
        );
      }
    }
  }

  //===================================================================================
  // AUTOSAVE MANAGER
  //===================================================================================

  /**
   * Automatically saves campaign content at configurable intervals
   * Provides a toggle switch and countdown timer next to the Save button
   */
  class AutosaveManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.autosave;
      this.isInitialized = false;
      this.isEnabled = false;
      this.countdownIntervalId = null;
      this.remainingSeconds = this.config.interval;
      this.saveButton = null;
      this.buttonObserverId = null;
      this.buttonTimeoutId = null;

      // UI elements
      this.container = null;
      this.toggleElement = null;
      this.countdownElement = null;

      this.logger.info("AutosaveManager", "Autosave manager initialized");
    }

    /**
     * Check if current page is a campaign page
     * @returns {boolean}
     */
    isCampaignPage() {
      return this.config.urlPattern.test(window.location.pathname);
    }

    /**
     * Load enabled state from localStorage
     * @returns {boolean}
     */
    loadState() {
      try {
        return localStorage.getItem(this.config.storageKey) === "true";
      } catch (error) {
        this.logger.error("AutosaveManager", "Error loading state", error);
        return false;
      }
    }

    /**
     * Save enabled state to localStorage
     * @param {boolean} enabled
     */
    saveState(enabled) {
      try {
        localStorage.setItem(this.config.storageKey, String(enabled));
      } catch (error) {
        this.logger.error("AutosaveManager", "Error saving state", error);
      }
    }

    /**
     * Format seconds as m:ss
     * @param {number} seconds
     * @returns {string}
     */
    formatTime(seconds) {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      return `${m}:${String(s).padStart(2, "0")}`;
    }

    /**
     * Find the Save button in the DOM
     * @returns {HTMLElement|null}
     */
    findSaveButton() {
      try {
        const button = document.querySelector(this.config.saveButtonSelector);
        if (button) {
          this.logger.debug("AutosaveManager", "Save button found");
        }
        return button;
      } catch (error) {
        this.logger.error(
          "AutosaveManager",
          "Error finding save button",
          error,
        );
        return null;
      }
    }

    /**
     * Inject autosave-specific CSS styles
     */
    injectStyles() {
      try {
        this.styleElement = document.createElement("style");
        this.styleElement.textContent = `
                    .meiro-autosave-container {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        margin-right: 8px;
                    }
                    .meiro-autosave-label {
                        font-size: 13px;
                        color: #6b7280;
                        user-select: none;
                    }
                    .meiro-autosave-toggle {
                        position: relative;
                        width: 36px;
                        height: 20px;
                        background: #d1d5db;
                        border-radius: 10px;
                        cursor: pointer;
                        transition: background 0.2s ease;
                    }
                    .meiro-autosave-toggle.active {
                        background: #22c55e;
                    }
                    .meiro-autosave-toggle::after {
                        content: '';
                        position: absolute;
                        top: 2px;
                        left: 2px;
                        width: 16px;
                        height: 16px;
                        background: white;
                        border-radius: 50%;
                        transition: transform 0.2s ease;
                        box-shadow: 0 1px 2px rgba(0,0,0,0.2);
                    }
                    .meiro-autosave-toggle.active::after {
                        transform: translateX(16px);
                    }
                    .meiro-autosave-countdown {
                        font-size: 12px;
                        font-variant-numeric: tabular-nums;
                        color: #9ca3af;
                        min-width: 28px;
                    }
                    .meiro-autosave-countdown.warning {
                        color: #ef4444;
                        font-weight: 600;
                    }
                `;
        document.head.appendChild(this.styleElement);
        this.logger.debug("AutosaveManager", "Styles injected");
      } catch (error) {
        this.logger.error("AutosaveManager", "Error injecting styles", error);
      }
    }

    /**
     * Create and insert the autosave UI elements
     */
    createUI() {
      try {
        this.injectStyles();

        this.container = document.createElement("div");
        this.container.className = "meiro-autosave-container";

        // Label
        const label = document.createElement("span");
        label.className = "meiro-autosave-label";
        label.textContent = "Autosave";

        // Toggle
        this.toggleElement = document.createElement("div");
        this.toggleElement.className = "meiro-autosave-toggle";
        this.toggleElement.addEventListener("click", () => this.toggle());

        // Countdown
        this.countdownElement = document.createElement("span");
        this.countdownElement.className = "meiro-autosave-countdown";
        this.countdownElement.style.display = "none";

        this.container.appendChild(label);
        this.container.appendChild(this.toggleElement);
        this.container.appendChild(this.countdownElement);

        // Insert before Save button
        this.saveButton.parentNode.insertBefore(
          this.container,
          this.saveButton,
        );

        this.logger.info("AutosaveManager", "UI created and inserted");
      } catch (error) {
        this.logger.error("AutosaveManager", "Error creating UI", error);
      }
    }

    /**
     * Start the countdown timer
     */
    startCountdown() {
      if (this.countdownIntervalId) {
        this.stopCountdown();
      }
      this.remainingSeconds = this.config.interval;
      this.updateCountdownDisplay();
      this.countdownElement.style.display = "";

      this.countdownIntervalId = this.resourceManager.registerInterval(
        () => this.tick(),
        1000,
        "Autosave countdown",
      );

      this.logger.info(
        "AutosaveManager",
        `Countdown started: ${this.config.interval}s`,
      );
    }

    /**
     * Stop the countdown timer
     */
    stopCountdown() {
      if (this.countdownIntervalId) {
        this.resourceManager.clearInterval(this.countdownIntervalId);
        this.countdownIntervalId = null;
      }

      this.remainingSeconds = this.config.interval;

      if (this.countdownElement) {
        this.countdownElement.style.display = "none";
        this.countdownElement.classList.remove("warning");
      }

      this.logger.debug("AutosaveManager", "Countdown stopped");
    }

    /**
     * Handle one countdown tick (every second)
     */
    tick() {
      try {
        this.remainingSeconds--;

        if (this.remainingSeconds <= 0) {
          this.performSave();
          this.remainingSeconds = this.config.interval;
        }

        this.updateCountdownDisplay();
      } catch (error) {
        this.logger.error("AutosaveManager", "Error in tick", error);
      }
    }

    /**
     * Update the countdown display text and warning state
     */
    updateCountdownDisplay() {
      if (!this.countdownElement) return;

      this.countdownElement.textContent = this.formatTime(
        this.remainingSeconds,
      );

      if (this.remainingSeconds <= 10) {
        this.countdownElement.classList.add("warning");
      } else {
        this.countdownElement.classList.remove("warning");
      }
    }

    /**
     * Attempt to click the Save button
     */
    performSave() {
      try {
        const button = this.findSaveButton();

        if (!button) {
          this.logger.warn(
            "AutosaveManager",
            "Save button not found, skipping",
          );
          return;
        }

        if (button.disabled) {
          this.logger.info("AutosaveManager", "Save button disabled, skipping");
          return;
        }

        button.click();
        this.logger.info("AutosaveManager", "Auto-save triggered");
      } catch (error) {
        this.logger.error("AutosaveManager", "Error performing save", error);
      }
    }

    /**
     * Toggle autosave on/off
     */
    toggle() {
      this.isEnabled = !this.isEnabled;
      this.saveState(this.isEnabled);

      if (this.isEnabled) {
        this.toggleElement.classList.add("active");
        this.startCountdown();
        this.logger.info("AutosaveManager", "Autosave enabled");
      } else {
        this.toggleElement.classList.remove("active");
        this.stopCountdown();
        this.logger.info("AutosaveManager", "Autosave disabled");
      }
    }

    /**
     * Wait for Save button to appear in DOM, then set up UI
     */
    waitForSaveButton() {
      try {
        // Try immediately
        this.saveButton = this.findSaveButton();
        if (this.saveButton) {
          this.onSaveButtonFound();
          return;
        }

        this.logger.info(
          "AutosaveManager",
          "Save button not found, waiting...",
        );

        // Observe DOM for button appearance
        const observer = new MutationObserver((mutations) => {
          try {
            this.saveButton = this.findSaveButton();
            if (this.saveButton) {
              observer.disconnect();
              this.onSaveButtonFound();
            }
          } catch (error) {
            this.logger.error(
              "AutosaveManager",
              "Error in save button observer",
              error,
            );
          }
        });

        observer.observe(document.body, { childList: true, subtree: true });

        this.buttonObserverId = this.resourceManager.registerObserver(
          observer,
          "Autosave save button observer",
        );

        // Timeout after 30s
        this.buttonTimeoutId = this.resourceManager.registerTimeout(
          () => {
            if (!this.saveButton) {
              observer.disconnect();
              this.logger.warn(
                "AutosaveManager",
                "Save button not found after 30s, giving up",
              );
            }
          },
          30000,
          "Autosave save button timeout",
        );
      } catch (error) {
        this.logger.error(
          "AutosaveManager",
          "Error waiting for save button",
          error,
        );
      }
    }

    /**
     * Called when Save button is found — sets up UI and restores state
     */
    onSaveButtonFound() {
      this.logger.info("AutosaveManager", "Save button found, setting up UI");

      this.createUI();

      // Restore saved state
      this.isEnabled = this.loadState();
      if (this.isEnabled) {
        this.toggleElement.classList.add("active");
        this.startCountdown();
        this.logger.info(
          "AutosaveManager",
          "Restored enabled state from storage",
        );
      }
    }

    /**
     * Initialize - entry point called by ApplicationManager
     */
    initialize() {
      try {
        if (!this.isCampaignPage()) {
          this.logger.info("AutosaveManager", "Not on campaign page, skipping");
          return;
        }

        if (this.isInitialized) {
          this.logger.warn("AutosaveManager", "Already initialized");
          return;
        }

        this.logger.info("AutosaveManager", "Starting initialization");
        this.isInitialized = true;

        this.waitForSaveButton();
      } catch (error) {
        this.logger.error(
          "AutosaveManager",
          "Error during initialization",
          error,
        );
        this.isInitialized = false;
      }
    }

    /**
     * Stop autosave manager and cleanup
     */
    stop() {
      try {
        this.stopCountdown();

        if (this.buttonObserverId) {
          this.resourceManager.disconnectObserver(this.buttonObserverId);
          this.buttonObserverId = null;
        }
        if (this.buttonTimeoutId) {
          this.resourceManager.clearTimeout(this.buttonTimeoutId);
          this.buttonTimeoutId = null;
        }

        if (this.styleElement && this.styleElement.parentNode) {
          this.styleElement.parentNode.removeChild(this.styleElement);
          this.styleElement = null;
        }

        if (this.container && this.container.parentNode) {
          this.container.parentNode.removeChild(this.container);
          this.container = null;
        }

        this.isInitialized = false;
        this.logger.info("AutosaveManager", "Autosave manager stopped");
      } catch (error) {
        this.logger.error("AutosaveManager", "Error stopping", error);
      }
    }
  }

  //===================================================================================
  // EDITOR LAYOUT MANAGER (WORKING CONSOLE REPLICA)
  //===================================================================================

  /**
   * Removes inner scrolling from campaign/template editor by unlocking
   * CSS heights and dynamically resizing the iframe to match content.
   * Sidebar uses sticky positioning synced to editor height.
   */
  class EditorLayoutManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.editorLayout;
      this.isInitialized = false;
      this.styleElement = null;
      this.resizeIntervalId = null;
      this.iframeObserverId = null;
      this.iframeTimeoutId = null;

      this.logger.info('EditorLayoutManager', 'Editor layout manager initialized');
    }

    /**
     * Check if current page matches any configured URL pattern
     * @returns {boolean}
     */
    isEditorPage() {
      return this.config.urlPatterns.some(pattern =>
        pattern.test(window.location.pathname)
      );
    }

    /**
     * Inject CSS overrides to unlock container heights
     */
    injectStyles() {
      try {
        this.styleElement = document.createElement('style');
        this.styleElement.textContent = `
          /* Unlock section + card-body so expanded iframe grows the page.
             Without this, overflow:hidden at 744px clips the editor. */
          .wzW5j .arco-card-body,
          .wzW5j section.arco-layout {
            overflow: visible !important;
            height: auto !important;
          }

          /* Sidebar: sticky in viewport while user scrolls through the email.
             align-self:flex-start prevents flex stretch to container height,
             which is required for position:sticky to work in a flex row. */
          aside.arco-layout-sider {
            position: sticky !important;
            top: 0 !important;
            align-self: flex-start !important;
            max-height: 100vh !important;
            overflow-y: auto !important;
            z-index: 10 !important;
          }

          /* Lock sidebar tab header (Element / Style / Layer) at top
             while sidebar content scrolls internally */
          aside.arco-layout-sider .arco-tabs-header-nav {
            position: sticky !important;
            top: 0 !important;
            z-index: 10 !important;
            background-color: var(--color-bg-2, #fff) !important;
          }

          /* Lock editor tabs bar (desktop/mobile, Page, preview buttons)
             at the top of the editor column while scrolling through email */
          .easy-email-pro-editor-tabs {
            position: sticky !important;
            top: 0 !important;
            z-index: 10 !important;
            background-color: var(--color-bg-2, #fff) !important;
          }
        `;
        document.head.appendChild(this.styleElement);
        this.logger.info('EditorLayoutManager', 'CSS overrides injected');
      } catch (error) {
        this.logger.error('EditorLayoutManager', 'Error injecting styles', error);
      }
    }

    /**
     * Preserve sidebar width that Arco framework may reset on re-render.
     * NOTE: We intentionally do NOT modify parent overflow/height —
     * the native layout handles sticky/scroll via constrained containers.
     */
    fixSidebar() {
      try {
        const sidebarContent = document.querySelector(
          'aside.arco-layout-sider .arco-layout-sider-children'
        );
        if (sidebarContent) {
          sidebarContent.style.setProperty('width', '400px', 'important');
        }
      } catch (error) {
        this.logger.error('EditorLayoutManager', 'Error fixing sidebar', error);
      }
    }

    /**
     * Resize iframe to match its content height
     */
    resizeIframe() {
      try {
        const iframe = document.getElementById(this.config.iframeId);
        if (!iframe || !iframe.contentWindow) return;

        try {
          const body = iframe.contentWindow.document.body;
          const html = iframe.contentWindow.document.documentElement;
          if (!body) return;

          const height = Math.max(
            body.scrollHeight, body.offsetHeight,
            html.clientHeight, html.scrollHeight, html.offsetHeight
          );

          // Only resize if height changed significantly (avoids unnecessary reflows)
          const currentHeight = parseInt(iframe.style.height || '0', 10);
          if (Math.abs(currentHeight - height) <= 50) return;

          const targetHeight = (height + this.config.heightReserve) + 'px';
          iframe.style.setProperty('height', targetHeight, 'important');

          // Unlock ALL containers between iframe and section.arco-layout
          // so the expanded iframe grows the page. Section + card-body
          // overflow is handled by injectStyles() CSS overrides.
          let container = iframe.parentElement;
          while (container && !container.matches('section.arco-layout')) {
            container.style.setProperty('height', 'auto', 'important');
            container.style.setProperty('overflow', 'visible', 'important');
            container = container.parentElement;
          }
        } catch (e) {
          // Cross-origin iframe — silently ignore
        }
      } catch (error) {
        this.logger.error('EditorLayoutManager', 'Error resizing iframe', error);
      }
    }

    /**
     * Wait for iframe to appear in DOM, then start resize interval
     */
    waitForIframe() {
      try {
        const iframe = document.getElementById(this.config.iframeId);
        if (iframe) {
          this.onIframeFound();
          return;
        }

        this.logger.info('EditorLayoutManager', 'Iframe not found, waiting...');

        const observer = new MutationObserver(() => {
          try {
            const iframe = document.getElementById(this.config.iframeId);
            if (iframe) {
              observer.disconnect();
              if (this.iframeTimeoutId) {
                this.resourceManager.clearTimeout(this.iframeTimeoutId);
                this.iframeTimeoutId = null;
              }
              this.iframeObserverId = null;
              this.onIframeFound();
            }
          } catch (error) {
            this.logger.error('EditorLayoutManager',
              'Error in iframe observer', error);
          }
        });

        observer.observe(document.body, { childList: true, subtree: true });

        this.iframeObserverId = this.resourceManager.registerObserver(
          observer,
          'Editor layout iframe observer'
        );

        this.iframeTimeoutId = this.resourceManager.registerTimeout(() => {
          const iframe = document.getElementById(this.config.iframeId);
          if (!iframe) {
            if (this.iframeObserverId) {
              this.resourceManager.disconnectObserver(this.iframeObserverId);
              this.iframeObserverId = null;
            }
            this.iframeTimeoutId = null;
            this.logger.warn('EditorLayoutManager',
              'Iframe not found after 30s, giving up');
          }
        }, 30000, 'Editor layout iframe timeout');

      } catch (error) {
        this.logger.error('EditorLayoutManager',
          'Error waiting for iframe', error);
      }
    }

    /**
     * Called when iframe is found — starts layout interval
     */
    onIframeFound() {
      if (this.resizeIntervalId) return;
      this.logger.info('EditorLayoutManager', 'Iframe found, starting layout interval');

      this.fixSidebar();
      this.resizeIframe();

      this.resizeIntervalId = this.resourceManager.registerInterval(
        () => {
          this.fixSidebar();
          this.resizeIframe();
        },
        500,
        'Editor layout interval'
      );
    }

    /**
     * Initialize - entry point called by ApplicationManager
     */
    initialize() {
      try {
        if (!this.isEditorPage()) {
          this.logger.info('EditorLayoutManager', 'Not on editor page, skipping');
          return;
        }

        if (this.isInitialized) {
          this.logger.warn('EditorLayoutManager', 'Already initialized');
          return;
        }

        this.logger.info('EditorLayoutManager', 'Starting initialization');
        this.isInitialized = true;

        this.injectStyles();
        this.waitForIframe();
      } catch (error) {
        this.logger.error('EditorLayoutManager', 'Error during initialization', error);
        this.isInitialized = false;
      }
    }

    /**
     * Stop editor layout manager and cleanup
     */
    stop() {
      try {
        if (this.resizeIntervalId) {
          this.resourceManager.clearInterval(this.resizeIntervalId);
          this.resizeIntervalId = null;
        }

        if (this.iframeObserverId) {
          this.resourceManager.disconnectObserver(this.iframeObserverId);
          this.iframeObserverId = null;
        }

        if (this.iframeTimeoutId) {
          this.resourceManager.clearTimeout(this.iframeTimeoutId);
          this.iframeTimeoutId = null;
        }

        if (this.styleElement && this.styleElement.parentNode) {
          this.styleElement.parentNode.removeChild(this.styleElement);
          this.styleElement = null;
        }

        this.isInitialized = false;
        this.logger.info('EditorLayoutManager', 'Editor layout manager stopped');
      } catch (error) {
        this.logger.error('EditorLayoutManager', 'Error stopping', error);
      }
    }
  }

  //===================================================================================
  // EXPORT DESTINATION FILTER (Custom segments list)
  //===================================================================================

  const EM_DASH = "—";
  const MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  /**
   * Parse a Meiro schedule timestamp (e.g. "2024-11-15T14:19:00.000000+0000")
   * @param {string} value - Timestamp string
   * @returns {number} Epoch milliseconds or NaN
   */
  function parseScheduleTime(value) {
    if (typeof value !== "string" || !value) return NaN;
    const normalized = value
      .replace(/(\.\d{3})\d+/, "$1")
      .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    return Date.parse(normalized);
  }

  /**
   * Decide whether a single destination schedule is an ACTIVE export
   * Repetitive: at least one schedule entry. Static: schedule_time in the future.
   * @param {Object} schedule - Item of segment.schedules
   * @param {Date} now - Reference time
   * @returns {boolean}
   */
  function isExportActive(schedule, now) {
    if (!schedule || typeof schedule !== "object") return false;
    if (schedule.schedule_type === "repetitive") {
      return Array.isArray(schedule.schedules) && schedule.schedules.length >= 1;
    }
    if (schedule.schedule_type === "static") {
      const time = parseScheduleTime(schedule.schedule_time);
      return !Number.isNaN(time) && time > now.getTime();
    }
    return false;
  }

  /**
   * Get destination IDs (as strings) from the set that the segment actively exports to
   * @param {Object} segment - Segment object
   * @param {Set<string|number>} destinationIdSet - Selected destination IDs
   * @param {Date} now - Reference time
   * @returns {string[]} Matching destination IDs
   */
  function getMatchingDestinationIds(segment, destinationIdSet, now) {
    if (!segment || !Array.isArray(segment.schedules)) return [];
    const wanted = new Set(Array.from(destinationIdSet, String));
    const matches = [];
    for (const schedule of segment.schedules) {
      if (!schedule) continue;
      const id = String(schedule.destination_id);
      if (wanted.has(id) && isExportActive(schedule, now) && !matches.includes(id)) {
        matches.push(id);
      }
    }
    return matches;
  }

  /**
   * Check whether a segment actively exports to ANY of the selected destinations (OR)
   * @param {Object} segment - Segment object
   * @param {Set<string|number>} destinationIdSet - Selected destination IDs
   * @param {Date} now - Reference time
   * @returns {boolean}
   */
  function segmentMatchesDestinations(segment, destinationIdSet, now) {
    return getMatchingDestinationIds(segment, destinationIdSet, now).length > 0;
  }

  /**
   * Get all destination IDs (as strings) the segment actively exports to
   * @param {Object} segment - Segment object
   * @param {Date} now - Reference time
   * @returns {string[]} Unique active destination IDs in schedule order
   */
  function getActiveDestinationIds(segment, now) {
    if (!segment || !Array.isArray(segment.schedules)) return [];
    const ids = [];
    for (const schedule of segment.schedules) {
      if (!schedule) continue;
      const id = String(schedule.destination_id);
      if (isExportActive(schedule, now) && !ids.includes(id)) ids.push(id);
    }
    return ids;
  }

  /**
   * Build the export parameter lines of a segment, one per given active destination,
   * e.g. "Facebook Custom Audience: FB_Meiro_RFM2spici · 120205531773880057"
   * Values follow the destination's mi_workspace_variables order, unknown keys come last.
   * @param {Object} segment - Segment object (settings.destination_parameters keyed by destination ID)
   * @param {Object[]} destinations - Destination objects
   * @param {Array<string|number>|Set<string|number>} activeDestinationIds - Destinations to describe
   * @returns {string[]} Lines (destination name only when it has no parameter values)
   */
  function formatExportParams(segment, destinations, activeDestinationIds) {
    const ids = Array.from(new Set(Array.from(activeDestinationIds || [], String)));
    const all = segment && segment.settings && segment.settings.destination_parameters;
    const paramsById = all && typeof all === "object" ? all : {};
    const list = Array.isArray(destinations) ? destinations : [];
    const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
    const lines = [];
    for (const id of ids) {
      const destination = list.find((d) => d && String(d.id) === id);
      const name = destination && destination.name ? String(destination.name) : id;
      const own = has(paramsById, id) && paramsById[id] && typeof paramsById[id] === "object" ? paramsById[id] : {};
      const variables =
        destination && destination.settings && Array.isArray(destination.settings.mi_workspace_variables)
          ? destination.settings.mi_workspace_variables
          : [];
      const keys = [];
      for (const variable of variables) {
        if (variable && has(own, variable.name) && !keys.includes(variable.name)) keys.push(variable.name);
      }
      for (const key of Object.keys(own)) {
        if (!keys.includes(key)) keys.push(key);
      }
      const values = keys
        .map((key) => own[key])
        .filter((value) => value !== null && value !== undefined)
        .map((value) => String(value).trim())
        .filter((value) => value !== "");
      lines.push(values.length > 0 ? `${name}: ${values.join(" · ")}` : name);
    }
    return lines;
  }

  /**
   * Find active destinations whose newest finished/error run failed
   * Runs with status "waiting" or "running" are ignored; only ACTIVE exports count.
   * @param {Object} segment - Segment object
   * @param {Object[]} exports - Segment export runs (segment_export_destination_id, status, created)
   * @param {Date} now - Reference time
   * @returns {Array<{destinationId:string, created:string}>} Failed destinations with run time
   */
  function getFailedDestinationIds(segment, exports, now) {
    if (!Array.isArray(exports)) return [];
    const active = getActiveDestinationIds(segment, now);
    if (active.length === 0) return [];
    const newest = new Map();
    for (const run of exports) {
      if (!run || run.status === "waiting" || run.status === "running") continue;
      const id = String(run.segment_export_destination_id);
      if (!active.includes(id)) continue;
      const current = newest.get(id);
      const created = String(run.created || "");
      if (!current || created > String(current.created || "")) newest.set(id, run);
    }
    return active
      .filter((id) => newest.has(id) && newest.get(id).status === "error")
      .map((id) => ({ destinationId: id, created: String(newest.get(id).created || "") }));
  }

  /**
   * Format profile count like Meiro: "999 profiles", "71,3k profiles", "5,5M profiles"
   * @param {number|null} count - customers_count
   * @returns {string} Formatted text, empty when unknown or zero
   */
  function formatProfilesCount(count) {
    if (typeof count !== "number" || !Number.isFinite(count) || count <= 0) return "";
    const short = (value, suffix) =>
      `${(Math.round(value * 10) / 10).toString().replace(".", ",")}${suffix} profiles`;
    if (count >= 1000000) return short(count / 1000000, "M");
    if (count >= 1000) return short(count / 1000, "k");
    return `${count} ${count === 1 ? "profile" : "profiles"}`;
  }

  /**
   * Format a UTC "YYYY-MM-DD HH:MM:SS" API timestamp as local time, e.g. "10 Nov 2026, 02:22"
   * @param {string|null} value - UTC timestamp string
   * @param {string} [timeZone] - IANA time zone (defaults to the browser's local zone)
   * @returns {string} Formatted date or em dash
   */
  function formatExportDate(value, timeZone) {
    if (typeof value !== "string") return EM_DASH;
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!match) return EM_DASH;
    const [year, month, day, hour, minute] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
    if (Number.isNaN(date.getTime()) || month < 1 || month > 12) return EM_DASH;
    const parts = {};
    for (const part of new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date)) {
      parts[part.type] = part.value;
    }
    return `${Number(parts.day)} ${MONTH_NAMES[Number(parts.month) - 1]} ${parts.year}, ${parts.hour}:${parts.minute}`;
  }

  /**
   * Check whether a URL is the segment list request (not /api/segments/export/...)
   * @param {string} url - Request URL
   * @returns {boolean}
   */
  function isSegmentListUrl(url) {
    return typeof url === "string" && /\/api\/segments\?/.test(url);
  }

  /**
   * Extract native filter state from an /api/segments list URL
   * @param {string} url - Request URL
   * @returns {{show_my:string, show_shared_with_me:string, show_foreign:string, name_filter:string, tag_ids:string[]}}
   */
  function parseSegmentListParams(url) {
    const query = typeof url === "string" && url.includes("?") ? url.split("?")[1].split("#")[0] : "";
    const params = new URLSearchParams(query);
    const flag = (key) => (params.has(key) ? params.get(key) : "1");
    const tagIds = [...params.getAll("tag_ids"), ...params.getAll("tag_ids[]")];
    return {
      show_my: flag("show_my"),
      show_shared_with_me: flag("show_shared_with_me"),
      show_foreign: flag("show_foreign"),
      name_filter: params.get("name_filter") || "",
      tag_ids: tagIds,
    };
  }

  /**
   * Build a display name for a user object (shape inspected defensively)
   * @param {Object} user - User record
   * @returns {string}
   */
  function getUserDisplayName(user) {
    if (!user || typeof user !== "object") return "";
    if (user.name) return String(user.name);
    const full = [user.first_name, user.last_name].filter(Boolean).join(" ");
    return full || user.email || user.username || "";
  }

  /**
   * Extract the first array found in an API response (array itself or any property)
   * @param {*} data - Parsed JSON
   * @returns {Array}
   */
  function extractList(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object") {
      for (const value of Object.values(data)) {
        if (Array.isArray(value)) return value;
      }
    }
    return [];
  }

  /**
   * Extract the segment ID from a row href such as "/segments/custom/123"
   * Accepts a trailing slash, query string, hash or absolute URL; rejects non-numeric IDs.
   * @param {string} href - Row href
   * @returns {string|null} Segment ID or null
   */
  function extractSegmentIdFromHref(href) {
    if (typeof href !== "string") return null;
    const match = href.match(/\/segments\/custom\/(\d+)\/?(?:[?#].*)?$/);
    return match ? match[1] : null;
  }

  /**
   * Summarize bulk delete results, e.g. "11 moved to Trash, 1 failed: Name (HTTP 403)"
   * @param {Array<{id:string, name:string, ok:boolean, status:number|null}>} results
   * @returns {string}
   */
  function summarizeDeleteResults(results) {
    const list = Array.isArray(results) ? results : [];
    const failed = list.filter((r) => !r.ok);
    const moved = list.length - failed.length;
    let text = `${moved} moved to Trash`;
    if (failed.length > 0) {
      const shown = failed
        .slice(0, 5)
        .map((r) => `${r.name || r.id} (${r.status ? `HTTP ${r.status}` : "network error"})`);
      const more = failed.length > 5 ? `, and ${failed.length - 5} more` : "";
      text += `, ${failed.length} failed: ${shown.join("; ")}${more}`;
    }
    return text;
  }

  /**
   * Adds an "Export to" destination filter and bulk select + delete
   * to the Custom segments list page
   */
  class ExportFilterManager {
    constructor(logger, resourceManager) {
      this.logger = logger;
      this.resourceManager = resourceManager;
      this.config = CONFIG.exportFilter;
      this.isInitialized = false;

      this.destinations = null;
      this.destinationsError = false;
      this.users = new Map();
      this.tags = new Map();
      this.selected = new Set();
      this.failedOnly = false; // "Last run failed" checkbox
      this.exportsCache = new Map(); // segment id -> export runs (cleared when failed is toggled off)
      this.checkProgress = "";
      this.nativeSegments = new Map(); // segment id -> segment, for native row decoration
      this.nativeState = "idle"; // idle | loading | ready | error
      this.nativeToken = 0;
      this.nativeParams = parseSegmentListParams("");
      this.segments = null;
      this.viewState = "idle"; // idle | loading | ready | error
      this.loadToken = 0;
      this.reloadTimeoutId = null;
      this.observerId = null;
      this.rowClasses = null;

      this.button = null;
      this.dropdown = null;
      this.listContainer = null;
      this.styleElement = null;
      this.nativeBody = null;

      // Bulk selection: segment id -> name
      this.bulkSelected = new Map();
      this.bulkBar = null;
      this.bulkModal = null;
      this.headerCheckbox = null;
      this.bulkDeleting = false;
      this.bulkProgress = "";
      this.bulkMessage = "";

      this.originalFetch = null;
      this.patchedFetch = null;
      this.originalXhrOpen = null;
      this.patchedXhrOpen = null;
      this.onDocumentClick = this.onDocumentClick.bind(this);
      this.onDocumentKeydown = this.onDocumentKeydown.bind(this);

      this.logger.info("ExportFilterManager", "Export filter manager initialized");
    }

    /**
     * @returns {boolean} True when on the Custom segments list page
     */
    isSegmentsPage() {
      return this.config.urlPattern.test(window.location.pathname);
    }

    /**
     * Remember native list filter params from window.fetch and XMLHttpRequest
     */
    installRequestSpies() {
      const self = this;
      this.originalFetch = window.fetch;
      this.patchedFetch = function (input) {
        try {
          const url = typeof input === "string" ? input : input && input.url;
          self.recordListRequest(url);
        } catch (error) {
          self.logger.error("ExportFilterManager", "fetch spy failed", error);
        }
        return self.originalFetch.apply(this, arguments);
      };
      window.fetch = this.patchedFetch;

      this.originalXhrOpen = XMLHttpRequest.prototype.open;
      this.patchedXhrOpen = function (method, url) {
        try {
          self.recordListRequest(String(url));
        } catch (error) {
          self.logger.error("ExportFilterManager", "XHR spy failed", error);
        }
        return self.originalXhrOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.open = this.patchedXhrOpen;
    }

    /**
     * Restore patched network APIs (only if nobody wrapped them after us)
     */
    removeRequestSpies() {
      if (window.fetch === this.patchedFetch) window.fetch = this.originalFetch;
      if (XMLHttpRequest.prototype.open === this.patchedXhrOpen) {
        XMLHttpRequest.prototype.open = this.originalXhrOpen;
      }
    }

    /**
     * Store params of the latest native list request; reload our list when they change
     * @param {string} url - Request URL
     */
    recordListRequest(url) {
      if (!isSegmentListUrl(url)) return;
      const params = parseSegmentListParams(url);
      if (JSON.stringify(params) === JSON.stringify(this.nativeParams)) return;
      this.nativeParams = params;
      if (this.isFilterActive()) this.scheduleReload();
    }

    /**
     * @returns {boolean} True when our filtered list replaces the native table
     */
    isFilterActive() {
      return this.selected.size > 0 || this.failedOnly;
    }

    /**
     * GET JSON from the Meiro API (same origin, token from localStorage)
     * Uses the unpatched fetch so our own requests are never recorded as native ones.
     * @param {string} path - Relative URL
     * @returns {Promise<*>} Parsed JSON
     */
    async apiGet(path) {
      const fetchFn = this.originalFetch || window.fetch;
      const response = await fetchFn.call(window, path, {
        credentials: "same-origin",
        headers: { "X-Access-Token": localStorage.getItem(this.config.tokenKey) || "" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
      return response.json();
    }

    /**
     * DELETE a segment (moves it to Meiro's Trash)
     * @param {string} id - Segment ID
     * @returns {Promise<{ok:boolean, status:number|null}>}
     */
    async apiDeleteSegment(id) {
      const fetchFn = this.originalFetch || window.fetch;
      try {
        const response = await fetchFn.call(window, `/api/segments/${encodeURIComponent(id)}`, {
          method: "DELETE",
          credentials: "same-origin",
          headers: { "X-Access-Token": localStorage.getItem(this.config.tokenKey) || "" },
        });
        return { ok: response.ok, status: response.status };
      } catch (error) {
        this.logger.error("ExportFilterManager", `DELETE segment ${id} failed`, error);
        return { ok: false, status: null };
      }
    }

    /**
     * Fetch all pages of a list endpoint
     * @param {function(number): string} buildPath - Builds URL for an offset
     * @param {function(*): Array} pick - Extracts items from a response
     * @returns {Promise<Array>}
     */
    async fetchAllPages(buildPath, pick) {
      const limit = this.config.pageSize;
      const items = [];
      const batchSize = this.config.parallelPages;
      for (let page = 0; page < this.config.maxPages; page += batchSize) {
        const count = Math.min(batchSize, this.config.maxPages - page);
        const requests = [];
        for (let i = 0; i < count; i++) {
          requests.push(this.apiGet(buildPath((page + i) * limit)));
        }
        // Promise.all keeps results in offset order
        const chunks = (await Promise.all(requests)).map(pick);
        let done = false;
        for (const chunk of chunks) {
          items.push(...chunk);
          if (chunk.length < limit) done = true;
        }
        if (done) break;
      }
      return items;
    }

    /**
     * Load export destinations (menu entries)
     */
    async loadDestinations() {
      try {
        const limit = this.config.pageSize;
        this.destinations = await this.fetchAllPages(
          (offset) =>
            `/api/segments/export/destinations?offset=${offset}&limit=${limit}&order_by=id&order_dir=ASC&load_full_structure=0`,
          (data) => (data && data.segment_export_destinations) || [],
        );
        this.destinationsError = false;
      } catch (error) {
        this.destinationsError = true;
        this.logger.error("ExportFilterManager", "Failed to load destinations", error);
      }
      this.renderDropdown();
    }

    /**
     * Load user and tag names; failures are non-fatal (unresolved names render as em dash)
     */
    async loadLookups() {
      const limit = this.config.pageSize;
      // path: API path, key: response property, isUser: resolve names as users
      const fill = async (path, key, target, isUser) => {
        try {
          const list = await this.fetchAllPages(
            (offset) => `/api/${path}?offset=${offset}&limit=${limit}`,
            (data) => (data && Array.isArray(data[key]) ? data[key] : extractList(data)),
          );
          for (const item of list) {
            if (item && item.id !== undefined && !target.has(String(item.id))) {
              target.set(String(item.id), isUser ? getUserDisplayName(item) : String(item.name || ""));
            }
          }
        } catch (error) {
          this.logger.warn("ExportFilterManager", `Could not load ${path} lookup`, error);
        }
      };
      await Promise.all([
        fill("users", "users", this.users, true),
        fill("users/trash", "trashed_users", this.users, true), // deleted users (authors)
        fill("tags", "tags", this.tags, false),
      ]);
    }

    /**
     * Fetch all segments for the given list filter state
     * @param {Object} p - Result of parseSegmentListParams
     * @returns {Promise<Object[]>}
     */
    fetchSegments(p) {
      const limit = this.config.pageSize;
      return this.fetchAllPages((offset) => {
        const query = new URLSearchParams({
          offset: String(offset),
          limit: String(limit),
          order_by: "created",
          order_dir: "DESC",
          name_filter: p.name_filter,
          load_full_structure: "0",
          show_my: p.show_my,
          show_shared_with_me: p.show_shared_with_me,
          show_foreign: p.show_foreign,
        });
        p.tag_ids.forEach((id) => query.append("tag_ids", id));
        return `/api/segments?${query.toString()}`;
      }, (data) => (data && data.segments) || []);
    }

    /**
     * Load all segments matching the native filter state
     */
    async loadSegments() {
      const token = ++this.loadToken;
      this.clearBulkSelection();
      this.viewState = "loading";
      this.renderList();
      try {
        const [segments] = await Promise.all([
          this.fetchSegments(this.nativeParams),
          this.users.size === 0 && this.tags.size === 0 ? this.loadLookups() : Promise.resolve(),
        ]);
        if (token !== this.loadToken) return;
        this.segments = segments;
        this.viewState = "ready";
        if (this.failedOnly) {
          this.viewState = "checking";
          this.checkProgress = "";
          this.renderList();
          await this.checkFailedRuns(token);
          if (token !== this.loadToken) return;
          this.viewState = "ready";
        }
      } catch (error) {
        if (token !== this.loadToken) return;
        this.viewState = "error";
        this.logger.error("ExportFilterManager", "Failed to load segments", error);
      }
      this.renderList();
    }

    /**
     * Segments that pass the destination filter and actively export (candidates for the run check)
     * @param {Date} now - Reference time
     * @returns {Array<{segment:Object, ids:string[]}>} ids: selected matches, or all active ones
     */
    getDestinationMatches(now) {
      return (this.segments || [])
        .map((segment) => ({
          segment,
          ids:
            this.selected.size > 0
              ? getMatchingDestinationIds(segment, this.selected, now)
              : getActiveDestinationIds(segment, now),
        }))
        .filter((entry) => entry.ids.length > 0);
    }

    /**
     * Fetch export runs for candidate segments in parallel batches and cache them
     * A failing segment is logged and left out of the cache (treated as unknown).
     * @param {number} token - loadToken of the run; stops when superseded
     */
    async checkFailedRuns(token) {
      const candidates = this.getDestinationMatches(new Date()).map((entry) => String(entry.segment.id));
      const todo = candidates.filter((id) => !this.exportsCache.has(id));
      let done = candidates.length - todo.length;
      const batchSize = this.config.runsCheckBatch;
      for (let start = 0; start < todo.length; start += batchSize) {
        this.checkProgress = `Checking export runs… ${done}/${candidates.length}`;
        this.renderList();
        await Promise.all(
          todo.slice(start, start + batchSize).map(async (id) => {
            try {
              const data = await this.apiGet(
                `/api/segments/${encodeURIComponent(id)}/exports?offset=0&limit=${this.config.runsLimit}&order_by=created&order_dir=DESC&load_full_structure=0`,
              );
              this.exportsCache.set(id, (data && data.segment_exports) || []);
            } catch (error) {
              this.logger.error("ExportFilterManager", `Could not check export runs of segment ${id}`, error);
            }
          }),
        );
        if (token !== this.loadToken) return;
        done = Math.min(candidates.length, done + batchSize);
      }
    }

    scheduleReload() {
      if (this.reloadTimeoutId) this.resourceManager.clearTimeout(this.reloadTimeoutId);
      this.reloadTimeoutId = this.resourceManager.registerTimeout(
        () => {
          this.reloadTimeoutId = null;
          if (this.isFilterActive()) this.loadSegments();
        },
        this.config.reloadDelay,
        "Export filter reload",
      );
    }

    /**
     * Check/uncheck a destination and show or remove our list accordingly
     * @param {string} id - Destination ID
     * @param {boolean} checked - New state
     */
    toggleDestination(id, checked) {
      if (checked) this.selected.add(id);
      else this.selected.delete(id);
      this.applyFilterChange();
    }

    /**
     * Check/uncheck "Last run failed"; unchecking drops cached runs so a re-check is fresh
     * @param {boolean} checked - New state
     */
    toggleFailed(checked) {
      this.failedOnly = checked;
      if (!checked) this.exportsCache.clear();
      this.applyFilterChange();
    }

    /**
     * Reload or remove our list after a filter checkbox changed
     */
    applyFilterChange() {
      this.updateButtonLabel();
      this.clearBulkSelection();
      if (this.isFilterActive()) {
        this.loadSegments();
      } else {
        this.loadToken++;
        this.viewState = "idle";
        this.removeList();
        this.decorateRows();
      }
    }

    injectStyles() {
      this.styleElement = document.createElement("style");
      this.styleElement.textContent = `
        @keyframes meiro-export-spin { to { transform: rotate(360deg); } }
        .meiro-export-spinner { display:inline-block; width:16px; height:16px; margin-right:8px;
          border:2px solid #ccc; border-top-color:#555; border-radius:50%;
          vertical-align:middle; animation: meiro-export-spin 0.8s linear infinite; }
      `;
      document.head.appendChild(this.styleElement);
    }

    /**
     * Find the native "Others" filter button
     * @returns {HTMLElement|null}
     */
    findOthersButton() {
      const buttons = Array.from(document.querySelectorAll("button"));
      return (
        buttons.find(
          (btn) =>
            btn.textContent.trim() === "Others" &&
            btn.parentElement &&
            Array.from(btn.parentElement.children).some((sib) => sib.textContent.trim() === "My segments"),
        ) || null
      );
    }

    ensureButton() {
      if (this.button && this.button.isConnected) return;
      if (document.querySelector("[data-meiro-export-btn]")) return;
      const others = this.findOthersButton();
      if (!others) return;

      const innerSpan = others.querySelector("span");
      const button = document.createElement("button");
      button.type = "button";
      button.className = others.className;
      button.setAttribute("data-meiro-export-btn", "1");
      const label = document.createElement("span");
      if (innerSpan) label.className = innerSpan.className;
      button.appendChild(label);
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.toggleDropdown();
      });
      others.insertAdjacentElement("afterend", button);
      this.button = button;
      this.updateButtonLabel();
      this.logger.info("ExportFilterManager", "Export button injected");
    }

    updateButtonLabel() {
      if (!this.button) return;
      const label = this.button.querySelector("span") || this.button;
      const count = this.selected.size + (this.failedOnly ? 1 : 0);
      label.textContent = count > 0 ? `${this.config.buttonLabel} (${count})` : this.config.buttonLabel;
      this.button.style.fontWeight = count > 0 ? "600" : "";
    }

    toggleDropdown() {
      if (this.dropdown) {
        this.closeDropdown();
        return;
      }
      if (!this.destinations || this.destinationsError) this.loadDestinations();
      this.dropdown = document.createElement("div");
      this.dropdown.setAttribute("data-meiro-export-dropdown", "1");
      Object.assign(this.dropdown.style, {
        position: "absolute",
        zIndex: "10000",
        background: "#fff",
        border: "1px solid #d9d9d9",
        borderRadius: "6px",
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        padding: "8px 12px",
        minWidth: "260px",
        maxHeight: "360px",
        overflowY: "auto",
      });
      const rect = this.button.getBoundingClientRect();
      this.dropdown.style.top = `${rect.bottom + window.scrollY + 4}px`;
      this.dropdown.style.left = `${rect.left + window.scrollX}px`;
      document.body.appendChild(this.dropdown);
      this.renderDropdown();
    }

    closeDropdown() {
      if (this.dropdown && this.dropdown.parentNode) {
        this.dropdown.parentNode.removeChild(this.dropdown);
      }
      this.dropdown = null;
    }

    renderDropdown() {
      if (!this.dropdown) return;
      this.dropdown.textContent = "";
      if (this.destinationsError || !this.destinations) {
        const message = document.createElement("div");
        message.textContent = this.destinationsError ? "Could not load destinations." : "Loading destinations…";
        this.dropdown.appendChild(message);
        return;
      }
      for (const destination of this.destinations) {
        const id = String(destination.id);
        const row = document.createElement("label");
        Object.assign(row.style, { display: "flex", alignItems: "center", gap: "8px", padding: "4px 0", cursor: "pointer" });
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = this.selected.has(id);
        checkbox.addEventListener("change", () => this.toggleDestination(id, checkbox.checked));
        const text = document.createElement("span");
        text.textContent = destination.name;
        row.append(checkbox, text);
        this.dropdown.appendChild(row);
      }
      const separator = document.createElement("div");
      Object.assign(separator.style, { borderTop: "1px solid #e8e8e8", margin: "6px 0" });
      this.dropdown.appendChild(separator);
      const failedRow = document.createElement("label");
      Object.assign(failedRow.style, { display: "flex", alignItems: "center", gap: "8px", padding: "4px 0", cursor: "pointer" });
      const failedCheckbox = document.createElement("input");
      failedCheckbox.type = "checkbox";
      failedCheckbox.checked = this.failedOnly;
      failedCheckbox.addEventListener("change", () => this.toggleFailed(failedCheckbox.checked));
      const failedText = document.createElement("span");
      failedText.textContent = "Last run failed";
      failedRow.append(failedCheckbox, failedText);
      this.dropdown.appendChild(failedRow);
    }

    onDocumentClick(event) {
      if (!this.dropdown) return;
      const target = event.target;
      if (this.dropdown.contains(target) || (this.button && this.button.contains(target))) return;
      this.closeDropdown();
    }

    onDocumentKeydown(event) {
      if (event.key !== "Escape") return;
      if (this.bulkModal) {
        this.closeBulkModal();
        return;
      }
      this.closeDropdown();
    }

    /**
     * Remember native row/cell classes so our rows look native
     * @param {HTMLElement} body - Native table body
     */
    captureRowClasses(body) {
      if (this.rowClasses) return;
      const row = body && body.querySelector('a[href^="/segments/custom/"]');
      if (!row) return;
      const cells = row.querySelectorAll('[data-testid="table-cell"]');
      this.rowClasses = {
        row: row.className,
        cells: Array.from(cells).map((cell) => cell.className),
      };
    }

    getDestinationName(id) {
      const found = (this.destinations || []).find((d) => String(d.id) === String(id));
      return found ? found.name : String(id);
    }

    /**
     * Keep native table hidden and our list container placed right after it
     * @returns {HTMLElement|null}
     */
    ensureListContainer() {
      const body = document.querySelector('[data-testid="table-body"]');
      if (!body) return null;
      this.captureRowClasses(body);
      this.nativeBody = body;
      if (body.style.display !== "none") body.style.display = "none";
      if (!this.listContainer) {
        this.listContainer = document.createElement("div");
        this.listContainer.setAttribute("data-meiro-export-list", "1");
        // Rows become direct grid items of the native table grid
        this.listContainer.style.display = "contents";
      }
      if (this.listContainer.previousElementSibling !== body) {
        body.insertAdjacentElement("afterend", this.listContainer);
      }
      return this.listContainer;
    }

    removeList() {
      if (this.listContainer && this.listContainer.parentNode) {
        this.listContainer.parentNode.removeChild(this.listContainer);
      }
      this.listContainer = null;
      const body = this.nativeBody || document.querySelector('[data-testid="table-body"]');
      if (body) body.style.display = "";
      this.nativeBody = null;
    }

    renderMessage(container, text, withSpinner) {
      const box = document.createElement("div");
      Object.assign(box.style, { padding: "16px", color: "#555", gridColumn: "1 / -1" });
      if (withSpinner) {
        const spinner = document.createElement("span");
        spinner.className = "meiro-export-spinner";
        box.appendChild(spinner);
      }
      box.appendChild(document.createTextNode(text));
      container.appendChild(box);
    }

    renderList() {
      if (!this.isFilterActive()) return;
      const container = this.ensureListContainer();
      if (!container) return;
      container.textContent = "";

      if (this.viewState === "loading") {
        this.renderMessage(container, "Loading segments…", true);
        return;
      }
      if (this.viewState === "checking") {
        this.renderMessage(container, this.checkProgress || "Checking export runs…", true);
        return;
      }
      if (this.viewState === "error") {
        this.renderMessage(container, "Could not load segments. Please try again later.", false);
        return;
      }

      const now = new Date();
      const candidates = this.getDestinationMatches(now);
      let unknown = 0;
      let entries = candidates.map((entry) => ({ ...entry, failed: [] }));
      if (this.failedOnly) {
        const relevant = this.selected.size > 0 ? this.selected : null;
        entries = [];
        for (const entry of candidates) {
          const runs = this.exportsCache.get(String(entry.segment.id));
          if (!runs) {
            unknown++;
            continue;
          }
          const failed = getFailedDestinationIds(entry.segment, runs, now).filter(
            (item) => !relevant || relevant.has(item.destinationId),
          );
          if (failed.length > 0) entries.push({ ...entry, failed });
        }
      }
      const rows = entries.sort((a, b) =>
        String(b.segment.created || "").localeCompare(String(a.segment.created || "")),
      );
      const names = Array.from(this.selected).map((id) => this.getDestinationName(id)).join(", ");

      const noun = rows.length === 1 ? "segment" : "segments";
      let countText;
      if (this.selected.size > 0) {
        countText = `${rows.length} ${noun} exporting to: ${names}${this.failedOnly ? " — last run failed" : ""}`;
      } else {
        countText = `${rows.length} ${noun} with failed last run`;
      }
      if (unknown > 0) {
        countText += ` (${unknown} ${unknown === 1 ? "segment" : "segments"} could not be checked)`;
      }
      const count = document.createElement("div");
      Object.assign(count.style, { padding: "8px 16px", fontWeight: "600", gridColumn: "1 / -1" });
      count.textContent = countText;
      container.appendChild(count);

      if (rows.length === 0) {
        this.renderMessage(
          container,
          this.failedOnly
            ? "No segments with a failed last run among the actively exporting ones."
            : "No segments are actively exporting to the selected destinations.",
          false,
        );
        return;
      }
      for (const entry of rows) container.appendChild(this.buildRow(entry.segment, entry.ids, entry.failed));
      this.syncCheckboxes();
    }

    /**
     * Build one list row mirroring the native 7-column layout
     * @param {Object} segment - Segment object
     * @param {string[]} destinationIds - Destinations whose export parameters are shown
     * @param {Array<{destinationId:string, created:string}>} failed - Failed last runs
     * @returns {HTMLElement}
     */
    buildRow(segment, destinationIds, failed) {
      const row = document.createElement("a");
      row.href = `/segments/custom/${segment.id}`;
      row.setAttribute("data-meiro-name", segment.name || "");
      if (this.rowClasses) row.className = this.rowClasses.row;
      row.style.display = "contents";

      const resolveUser = (id) => this.users.get(String(id)) || EM_DASH;
      const tagNames = (segment.tag_ids || []).map((id) => this.tags.get(String(id))).filter(Boolean);
      const paramLines = formatExportParams(segment, this.destinations, destinationIds);
      const small = (text, parent, color) => {
        const line = document.createElement("div");
        Object.assign(line.style, { fontSize: "12px", color: color || "#888", fontWeight: "400" });
        line.textContent = text;
        parent.appendChild(line);
      };

      // Exactly 7 cells to match the native grid columns
      const cells = [];
      for (let index = 0; index < 7; index++) {
        const cell = document.createElement("div");
        if (this.rowClasses && this.rowClasses.cells[index] !== undefined) {
          cell.className = this.rowClasses.cells[index];
        } else {
          Object.assign(cell.style, { display: "flex", alignItems: "center", padding: "8px" });
        }
        cells.push(cell);
        row.appendChild(cell);
      }

      cells[0].title = paramLines.join("\n");
      cells[0].appendChild(this.createRowCheckbox());
      const nameBox = document.createElement("div");
      const nameLine = document.createElement("div");
      nameLine.style.fontWeight = "600";
      nameLine.textContent = segment.name || "";
      nameBox.appendChild(nameLine);
      for (const line of paramLines) small(line, nameBox);
      for (const item of failed || []) {
        small(
          `Last run failed: ${this.getDestinationName(item.destinationId)} (${formatExportDate(item.created)})`,
          nameBox,
          "#cf1322",
        );
      }
      cells[0].appendChild(nameBox);

      cells[1].textContent = tagNames.length ? tagNames.join(", ") : EM_DASH;
      cells[2].textContent = resolveUser(segment.author_id);
      cells[3].textContent = formatProfilesCount(segment.customers_count);
      cells[4].textContent = formatExportDate(segment.last_export);
      const modifiedBox = document.createElement("div");
      const dateLine = document.createElement("div");
      dateLine.textContent = formatExportDate(segment.created);
      modifiedBox.appendChild(dateLine);
      small(`by ${resolveUser(segment.user_id)}`, modifiedBox);
      cells[5].appendChild(modifiedBox);
      return row;
    }

    //---------------------------------------------------------- bulk selection

    /**
     * Segment rows currently visible: our filtered list when active, otherwise the native table
     * @returns {HTMLElement[]}
     */
    getViewRows() {
      const root =
        this.isFilterActive() && this.listContainer
          ? this.listContainer
          : document.querySelector('[data-testid="table-body"]');
      return root ? Array.from(root.querySelectorAll('a[href^="/segments/custom/"]')) : [];
    }

    /**
     * Segment name of a row (our rows carry it; native rows use the name cell text)
     * @param {HTMLElement} row - Row anchor
     * @returns {string}
     */
    getRowName(row) {
      const own = row.getAttribute("data-meiro-name");
      if (own !== null) return own;
      const cell = row.querySelector('[data-testid="table-cell"]');
      if (!cell) return "";
      const clone = cell.cloneNode(true);
      clone.querySelectorAll("[data-meiro-bulk-cb], [data-meiro-params]").forEach((node) => node.remove());
      return clone.textContent.trim();
    }

    createCheckbox(attribute) {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.setAttribute(attribute, "1");
      Object.assign(checkbox.style, { marginRight: "8px", flexShrink: "0", cursor: "pointer" });
      return checkbox;
    }

    createRowCheckbox() {
      const checkbox = this.createCheckbox("data-meiro-bulk-cb");
      checkbox.addEventListener("click", (event) => {
        // The row is a link: block navigation. Native toggling is cancelled by
        // preventDefault, so state is re-applied from bulkSelected afterwards.
        event.preventDefault();
        event.stopPropagation();
        const row = checkbox.closest("a");
        const id = row ? extractSegmentIdFromHref(row.getAttribute("href")) : null;
        if (id) {
          if (this.bulkSelected.has(id)) this.bulkSelected.delete(id);
          else this.bulkSelected.set(id, this.getRowName(row));
        }
        this.onBulkSelectionChanged();
      });
      return checkbox;
    }

    /**
     * Add checkboxes to native rows lacking one and the select-all checkbox to the name header
     */
    decorateRows() {
      if (!this.isFilterActive() || !this.listContainer) {
        const body = document.querySelector('[data-testid="table-body"]');
        if (body) {
          for (const row of body.querySelectorAll('a[href^="/segments/custom/"]')) {
            const id = extractSegmentIdFromHref(row.getAttribute("href"));
            if (!id) continue;
            const cell = row.querySelector('[data-testid="table-cell"]');
            if (!cell) continue;
            if (!row.querySelector("[data-meiro-bulk-cb]")) cell.insertBefore(this.createRowCheckbox(), cell.firstChild);
            this.decorateRowParams(cell, id);
          }
        }
      }
      if (!this.headerCheckbox || !this.headerCheckbox.isConnected) {
        const sortButton = document.querySelector('[data-testid="table-sort-name"]');
        if (sortButton && sortButton.parentElement) {
          const checkbox = this.createCheckbox("data-meiro-bulk-all");
          checkbox.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            const rows = this.getViewRows()
              .map((row) => ({ row, id: extractSegmentIdFromHref(row.getAttribute("href")) }))
              .filter((entry) => entry.id);
            const allSelected = rows.length > 0 && rows.every((entry) => this.bulkSelected.has(entry.id));
            for (const entry of rows) {
              if (allSelected) this.bulkSelected.delete(entry.id);
              else this.bulkSelected.set(entry.id, this.getRowName(entry.row));
            }
            this.onBulkSelectionChanged();
          });
          sortButton.parentElement.insertBefore(checkbox, sortButton);
          this.headerCheckbox = checkbox;
        }
      }
      this.syncCheckboxes();
    }

    /**
     * Show export parameter lines under a native row's name; rows are recycled by React,
     * so the block is keyed by segment ID and rebuilt when the ID changes.
     * @param {HTMLElement} cell - Native name cell
     * @param {string} id - Segment ID read from the row href
     */
    decorateRowParams(cell, id) {
      const existing = cell.querySelector("[data-meiro-params]");
      if (existing && existing.getAttribute("data-meiro-params") === id) return;
      if (existing) existing.remove();
      const segment = this.nativeSegments.get(id);
      if (!segment || !this.destinations) return;
      const lines = formatExportParams(segment, this.destinations, getActiveDestinationIds(segment, new Date()));
      if (lines.length === 0) return;
      const block = document.createElement("div");
      block.setAttribute("data-meiro-params", id);
      for (const text of lines) {
        const line = document.createElement("div");
        Object.assign(line.style, { fontSize: "12px", color: "#888", fontWeight: "400" });
        line.textContent = text;
        block.appendChild(line);
      }
      const children = Array.from(cell.children).filter((el) => !el.hasAttribute("data-meiro-bulk-cb"));
      const nameElement = children[children.length - 1] || cell;
      // The native name element is a horizontal flex row (icon + name text): put the block inside
      // the name text element so it stacks under the name without moving the icon.
      const nameText = Array.from(nameElement.children).filter((el) => el.tagName === "SPAN").pop();
      (nameText || nameElement).appendChild(block);
    }

    /**
     * Load all segments (regardless of native filters) once per page visit for native row decoration
     */
    async loadNativeSegments() {
      const token = ++this.nativeToken;
      this.nativeState = "loading";
      try {
        const [segments] = await Promise.all([
          this.fetchSegments(parseSegmentListParams("")),
          this.destinations ? Promise.resolve() : this.loadDestinations(),
        ]);
        if (token !== this.nativeToken) return;
        this.nativeSegments = new Map(segments.map((segment) => [String(segment.id), segment]));
        this.nativeState = "ready";
        this.decorateRows();
      } catch (error) {
        if (token !== this.nativeToken) return;
        this.nativeState = "error";
        this.logger.error("ExportFilterManager", "Failed to load segments for export parameters", error);
      }
    }

    /**
     * Apply bulkSelected to all checkboxes (read from each row's href, never cached)
     */
    syncCheckboxes() {
      const rows = this.getViewRows();
      let selectedVisible = 0;
      for (const row of rows) {
        const checkbox = row.querySelector("[data-meiro-bulk-cb]");
        if (!checkbox) continue;
        const checked = this.bulkSelected.has(extractSegmentIdFromHref(row.getAttribute("href")));
        checkbox.checked = checked;
        if (checked) selectedVisible++;
      }
      if (this.headerCheckbox) {
        this.headerCheckbox.disabled = rows.length === 0;
        this.headerCheckbox.checked = rows.length > 0 && selectedVisible === rows.length;
        this.headerCheckbox.indeterminate = selectedVisible > 0 && selectedVisible < rows.length;
      }
    }

    onBulkSelectionChanged() {
      // preventDefault on click makes the browser revert the checkbox after dispatch
      this.resourceManager.registerTimeout(() => this.syncCheckboxes(), 0, "Bulk checkbox sync");
      this.renderBulkBar();
    }

    clearBulkSelection() {
      this.bulkSelected.clear();
      this.syncCheckboxes();
      this.renderBulkBar();
    }

    /**
     * Action bar fixed at the bottom of the viewport: selection, progress or result message
     */
    renderBulkBar() {
      const needed = this.bulkSelected.size > 0 || this.bulkMessage || this.bulkDeleting;
      if (!needed || !this.isSegmentsPage()) {
        if (this.bulkBar && this.bulkBar.parentNode) this.bulkBar.parentNode.removeChild(this.bulkBar);
        this.bulkBar = null;
        return;
      }
      if (!this.bulkBar) {
        this.bulkBar = document.createElement("div");
        this.bulkBar.setAttribute("data-meiro-bulk-bar", "1");
        Object.assign(this.bulkBar.style, {
          position: "fixed",
          bottom: "16px",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: "9999",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: "#fff",
          border: "1px solid #d9d9d9",
          borderRadius: "6px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
          padding: "10px 16px",
        });
        document.body.appendChild(this.bulkBar);
      }
      const bar = this.bulkBar;
      bar.textContent = "";
      const addText = (text, bold) => {
        const span = document.createElement("span");
        span.textContent = text;
        if (bold) span.style.fontWeight = "600";
        bar.appendChild(span);
      };
      const addButton = (text, onClick, danger) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        Object.assign(button.style, {
          padding: "4px 12px",
          borderRadius: "4px",
          cursor: "pointer",
          border: danger ? "1px solid #f5222d" : "1px solid #d9d9d9",
          background: danger ? "#f5222d" : "#fff",
          color: danger ? "#fff" : "inherit",
        });
        button.addEventListener("click", onClick);
        bar.appendChild(button);
      };

      if (this.bulkDeleting) {
        addText(this.bulkProgress, true);
        return;
      }
      if (this.bulkMessage) {
        addText(this.bulkMessage, false);
        addButton("Dismiss", () => {
          this.bulkMessage = "";
          this.renderBulkBar();
        }, false);
      }
      if (this.bulkSelected.size > 0) {
        addText(`${this.bulkSelected.size} selected`, true);
        addButton("Delete selected", () => this.openBulkModal(), true);
        addButton("Clear selection", () => this.clearBulkSelection(), false);
      }
    }

    /**
     * In-page confirmation modal listing the segments to delete
     */
    openBulkModal() {
      if (this.bulkModal || this.bulkSelected.size === 0) return;
      const entries = Array.from(this.bulkSelected.entries());
      const overlay = document.createElement("div");
      overlay.setAttribute("data-meiro-bulk-modal", "1");
      Object.assign(overlay.style, {
        position: "fixed", inset: "0", background: "rgba(0,0,0,0.45)", zIndex: "10001",
        display: "flex", alignItems: "center", justifyContent: "center",
      });
      const box = document.createElement("div");
      Object.assign(box.style, {
        background: "#fff", borderRadius: "8px", padding: "20px", width: "440px", maxWidth: "90vw",
        boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
      });
      const title = document.createElement("div");
      Object.assign(title.style, { fontSize: "16px", fontWeight: "600", marginBottom: "12px" });
      title.textContent = `Move ${entries.length} ${entries.length === 1 ? "segment" : "segments"} to Trash?`;
      const list = document.createElement("ul");
      Object.assign(list.style, { maxHeight: "240px", overflowY: "auto", margin: "0 0 16px", paddingLeft: "20px" });
      for (const [id, name] of entries) {
        const item = document.createElement("li");
        item.textContent = name || `#${id}`;
        list.appendChild(item);
      }
      const buttons = document.createElement("div");
      Object.assign(buttons.style, { display: "flex", justifyContent: "flex-end", gap: "8px" });
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Cancel";
      Object.assign(cancel.style, { padding: "6px 16px", border: "1px solid #d9d9d9", borderRadius: "4px", background: "#fff", cursor: "pointer" });
      cancel.addEventListener("click", () => this.closeBulkModal());
      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.textContent = "Delete";
      Object.assign(confirm.style, { padding: "6px 16px", border: "1px solid #f5222d", borderRadius: "4px", background: "#f5222d", color: "#fff", cursor: "pointer" });
      confirm.addEventListener("click", () => {
        this.closeBulkModal();
        this.runBulkDelete(entries);
      });
      buttons.append(cancel, confirm);
      box.append(title, list, buttons);
      overlay.appendChild(box);
      document.body.appendChild(overlay);
      this.bulkModal = overlay;
      cancel.focus();
    }

    closeBulkModal() {
      if (this.bulkModal && this.bulkModal.parentNode) this.bulkModal.parentNode.removeChild(this.bulkModal);
      this.bulkModal = null;
    }

    /**
     * Delete segments one at a time, then summarize and refresh
     * @param {Array<[string, string]>} entries - [id, name] pairs
     */
    async runBulkDelete(entries) {
      this.bulkDeleting = true;
      this.bulkMessage = "";
      const results = [];
      for (let index = 0; index < entries.length; index++) {
        const [id, name] = entries[index];
        this.bulkProgress = `Deleting ${index + 1}/${entries.length}…`;
        this.renderBulkBar();
        const outcome = await this.apiDeleteSegment(id);
        if (!outcome.ok) {
          this.logger.error("ExportFilterManager", `Could not delete segment ${id} (${name})`, outcome.status);
        }
        results.push({ id, name, ok: outcome.ok, status: outcome.status });
      }
      this.bulkDeleting = false;
      this.bulkSelected.clear();
      const summary = summarizeDeleteResults(results);
      if (this.isFilterActive()) {
        this.bulkMessage = summary;
        this.loadSegments();
      } else {
        try {
          sessionStorage.setItem(this.config.resultStorageKey, summary);
        } catch (error) {
          this.logger.warn("ExportFilterManager", "Could not store delete result", error);
        }
        window.location.reload();
      }
    }

    /**
     * Idempotent reconciliation: inject button, re-hide native table, tear down off-page
     */
    sync() {
      if (!this.isSegmentsPage()) {
        this.teardownPageUi();
        return;
      }
      this.ensureButton();
      if (this.nativeState === "idle") this.loadNativeSegments();
      this.decorateRows();
      if (!this.bulkBar && (this.bulkMessage || this.bulkSelected.size > 0)) this.renderBulkBar();
      if (this.isFilterActive() && this.viewState !== "idle") {
        const body = document.querySelector('[data-testid="table-body"]');
        const needsFix =
          body &&
          (body.style.display !== "none" ||
            !this.listContainer ||
            this.listContainer.previousElementSibling !== body);
        if (needsFix) this.renderList();
      }
    }

    teardownPageUi() {
      const hasBulkUi = this.bulkBar || this.bulkModal || this.headerCheckbox || this.bulkSelected.size > 0;
      if (
        !this.button &&
        !this.dropdown &&
        !this.listContainer &&
        !this.isFilterActive() &&
        this.nativeState === "idle" &&
        !hasBulkUi
      ) {
        return;
      }
      this.closeBulkModal();
      this.bulkSelected.clear();
      this.bulkMessage = "";
      this.renderBulkBar();
      document.querySelectorAll("[data-meiro-bulk-cb], [data-meiro-bulk-all]").forEach((node) => node.remove());
      this.headerCheckbox = null;
      this.loadToken++;
      if (this.reloadTimeoutId) {
        this.resourceManager.clearTimeout(this.reloadTimeoutId);
        this.reloadTimeoutId = null;
      }
      this.closeDropdown();
      this.removeList();
      if (this.button && this.button.parentNode) this.button.parentNode.removeChild(this.button);
      this.button = null;
      this.selected.clear();
      this.failedOnly = false;
      this.exportsCache.clear();
      this.nativeToken++;
      this.nativeState = "idle";
      this.nativeSegments = new Map();
      document.querySelectorAll("[data-meiro-params]").forEach((node) => node.remove());
      this.segments = null;
      this.viewState = "idle";
    }

    /**
     * Initialize - entry point called by ApplicationManager
     */
    initialize() {
      try {
        if (this.isInitialized) {
          this.logger.warn("ExportFilterManager", "Already initialized");
          return;
        }
        this.isInitialized = true;
        try {
          this.bulkMessage = sessionStorage.getItem(this.config.resultStorageKey) || "";
          sessionStorage.removeItem(this.config.resultStorageKey);
        } catch (error) {
          this.logger.warn("ExportFilterManager", "Could not read stored delete result", error);
        }
        this.installRequestSpies();
        this.injectStyles();
        document.addEventListener("click", this.onDocumentClick, true);
        document.addEventListener("keydown", this.onDocumentKeydown, true);

        let pending = false;
        const observer = new MutationObserver(() => {
          if (pending) return;
          pending = true;
          this.resourceManager.registerTimeout(
            () => {
              pending = false;
              try {
                this.sync();
              } catch (error) {
                this.logger.error("ExportFilterManager", "Sync failed", error);
              }
            },
            this.config.syncDelay,
            "Export filter sync",
          );
        });
        observer.observe(document.body, { childList: true, subtree: true });
        this.observerId = this.resourceManager.registerObserver(observer, "Export filter observer");

        this.sync();
      } catch (error) {
        this.logger.error("ExportFilterManager", "Error during initialization", error);
        this.isInitialized = false;
      }
    }

    /**
     * Stop export filter manager and cleanup
     */
    stop() {
      try {
        this.teardownPageUi();
        this.removeRequestSpies();
        document.removeEventListener("click", this.onDocumentClick, true);
        document.removeEventListener("keydown", this.onDocumentKeydown, true);
        if (this.observerId) {
          this.resourceManager.disconnectObserver(this.observerId);
          this.observerId = null;
        }
        if (this.styleElement && this.styleElement.parentNode) {
          this.styleElement.parentNode.removeChild(this.styleElement);
        }
        this.styleElement = null;
        this.isInitialized = false;
        this.logger.info("ExportFilterManager", "Export filter manager stopped");
      } catch (error) {
        this.logger.error("ExportFilterManager", "Error stopping", error);
      }
    }
  }

  //===================================================================================
  // APPLICATION MANAGER
  //===================================================================================

  /**
   * Main application manager that coordinates all modules
   * Handles initialization, lifecycle, and error recovery
   */
  class ApplicationManager {
    constructor() {
      this.logger = new Logger(CONFIG.logging);
      this.resourceManager = new ResourceManager(this.logger);

      this.modules = {
        sortManager: null,
        formAutoFiller: null,
        contentSizeMonitor: null,
        styleManager: null,
        deleteButtonFocusManager: null,
        autosaveManager: null,
        editorLayoutManager: null,
      };

      this.isInitialized = false;

      this.logger.info("ApplicationManager", "=".repeat(80));
      this.logger.info(
        "ApplicationManager",
        "Meiro Better Workflow - Production Ready Version",
      );
      this.logger.info("ApplicationManager", "=".repeat(80));
    }

    /**
     * Initialize all modules
     */
    async initializeModules() {
      try {
        this.logger.info(
          "ApplicationManager",
          "Starting module initialization",
        );

        const startTime = Date.now();

        // Initialize Sort Manager
        try {
          this.modules.sortManager = new SortManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.sortManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Sort Manager",
            error,
          );
        }

        // Initialize Form Auto-Filler
        try {
          this.modules.formAutoFiller = new FormAutoFiller(
            this.logger,
            this.resourceManager,
          );
          await this.modules.formAutoFiller.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Form Auto-Filler",
            error,
          );
        }

        // Initialize Content Size Monitor
        try {
          this.modules.contentSizeMonitor = new ContentSizeMonitor(
            this.logger,
            this.resourceManager,
          );
          this.modules.contentSizeMonitor.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Content Size Monitor",
            error,
          );
        }

        // Initialize Style Manager
        try {
          this.modules.styleManager = new StyleManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.styleManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Style Manager",
            error,
          );
        }

        // Initialize Delete Button Focus Manager
        try {
          this.modules.deleteButtonFocusManager = new DeleteButtonFocusManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.deleteButtonFocusManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Delete Button Focus Manager",
            error,
          );
        }

        // Initialize Autosave Manager
        try {
          this.modules.autosaveManager = new AutosaveManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.autosaveManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Autosave Manager",
            error,
          );
        }

        // Initialize Editor Layout Manager
        try {
          this.modules.editorLayoutManager = new EditorLayoutManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.editorLayoutManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Editor Layout Manager",
            error,
          );
        }

        // Initialize Export Filter Manager
        try {
          this.modules.exportFilterManager = new ExportFilterManager(
            this.logger,
            this.resourceManager,
          );
          this.modules.exportFilterManager.initialize();
        } catch (error) {
          this.logger.error(
            "ApplicationManager",
            "Failed to initialize Export Filter Manager",
            error,
          );
        }

        const duration = Date.now() - startTime;

        this.logger.info(
          "ApplicationManager",
          `All modules initialized in ${duration}ms`,
        );

        this.logResourceStats();
      } catch (error) {
        this.logger.error(
          "ApplicationManager",
          "Critical error during module initialization",
          error,
        );
      }
    }

    /**
     * Log current resource statistics
     */
    logResourceStats() {
      try {
        const stats = this.resourceManager.getStats();
        this.logger.info(
          "ApplicationManager",
          `Resource stats - Intervals: ${stats.intervals}, ` +
            `Timeouts: ${stats.timeouts}, ` +
            `Observers: ${stats.observers}, ` +
            `Total: ${stats.total}`,
        );
      } catch (error) {
        this.logger.error(
          "ApplicationManager",
          "Error logging resource stats",
          error,
        );
      }
    }

    /**
     * Wait for DOM to be ready
     * @returns {Promise} Promise that resolves when DOM is ready
     */
    waitForDOMReady() {
      return new Promise((resolve) => {
        if (document.readyState === "loading") {
          this.logger.info("ApplicationManager", "Waiting for DOM to be ready");

          document.addEventListener("DOMContentLoaded", () => {
            this.logger.info("ApplicationManager", "DOM ready event detected");
            resolve();
          });
        } else {
          this.logger.info("ApplicationManager", "DOM already ready");
          resolve();
        }
      });
    }

    /**
     * Initialize the application
     */
    async initialize() {
      try {
        if (this.isInitialized) {
          this.logger.warn(
            "ApplicationManager",
            "Application already initialized",
          );
          return;
        }

        this.logger.info(
          "ApplicationManager",
          "Starting application initialization",
        );

        // Wait for DOM
        await this.waitForDOMReady();

        // Initialize all modules
        await this.initializeModules();

        this.isInitialized = true;

        this.logger.info("ApplicationManager", "=".repeat(80));
        this.logger.info(
          "ApplicationManager",
          "Application initialized successfully",
        );
        this.logger.info("ApplicationManager", "=".repeat(80));
      } catch (error) {
        this.logger.error(
          "ApplicationManager",
          "Critical error during application initialization",
          error,
        );
      }
    }

    /**
     * Shutdown the application and cleanup resources
     */
    shutdown() {
      try {
        this.logger.info("ApplicationManager", "Starting application shutdown");

        // Stop all modules
        for (const [name, module] of Object.entries(this.modules)) {
          if (module && typeof module.stop === "function") {
            try {
              module.stop();
            } catch (error) {
              this.logger.error(
                "ApplicationManager",
                `Error stopping module: ${name}`,
                error,
              );
            }
          }
        }

        // Cleanup all resources
        this.resourceManager.cleanupAll();

        this.isInitialized = false;

        this.logger.info(
          "ApplicationManager",
          "Application shutdown completed",
        );
      } catch (error) {
        this.logger.error(
          "ApplicationManager",
          "Error during application shutdown",
          error,
        );
      }
    }
  }

  //===================================================================================
  // APPLICATION STARTUP
  //===================================================================================

  // Expose pure helpers for tests (Node.js)
  if (typeof module === "object" && module.exports) {
    module.exports = {
      isExportActive,
      getActiveDestinationIds,
      formatExportParams,
      getFailedDestinationIds,
      getMatchingDestinationIds,
      segmentMatchesDestinations,
      formatProfilesCount,
      formatExportDate,
      isSegmentListUrl,
      parseSegmentListParams,
      extractSegmentIdFromHref,
      summarizeDeleteResults,
    };
  }

  if (typeof document !== "undefined") {
    try {
      // Create and initialize application
      const app = new ApplicationManager();

      // Initialize application
      app.initialize().catch((error) => {
        console.error("Fatal error during application startup:", error);
      });

      // Expose app instance globally for debugging
      window.MeiroBetterWorkflow = {
        app: app,
        version: "1.4.2",
        config: CONFIG,
      };
    } catch (error) {
      console.error("Fatal error creating application:", error);
    }
  }
})();
