# REAVL — GitHub Security Auditor

![Reavl Logo](icons/icon128.png)

**REAVL** is a high-performance Chrome extension designed for security researchers and developers to autonomously audit GitHub repositories for vulnerabilities. Built with a "Kali Linux" cybersecurity aesthetic, it leverages advanced AI models to scan source code, identify risks, and suggest remediations directly within your browser.

## ⚡ Features

-   **Deep AI Analysis:** Supports Google Gemini, Groq, OpenAI, Anthropic, and Mistral.
-   **Seamless Integration:** Adds a cyber-blue "Audit" button directly to the GitHub repository header.
-   **Comprehensive Auditing:** Scans across 8 critical categories:
    -   Secrets & API Keys
    -   CVE Dependencies
    -   Insecure Code Patterns (OWASP Top 10)
    -   Sensitive Files
    -   Database Schema Risks
    -   Auth & Session Patterns
    -   CI/CD Misconfigurations
    -   CORS/CSP Weaknesses
-   **Actionable Insights:**
    -   **Risk Score (0-100):** Instant assessment of repository health.
    -   **Risk Heatmap:** Visual representation of vulnerability concentration by folder.
    -   **Suggest Fix:** AI-powered remediation code for every finding.
-   **History & Reports:** Track your audits over time and export findings as JSON or PDF.
-   **Privacy First:** User-provided API keys. No external servers involved in the analysis pipeline other than the AI provider of your choice.

## 🛠 Installation

### 1. Locate the Project
Clone this repository to your local machine:
```bash
git clone https://github.com/devShubh99/Reavl.git
```

### 2. Load into Chrome
1.  Open Chrome and navigate to `chrome://extensions/`.
2.  Enable **Developer mode** (toggle in the top-right corner).
3.  Click **Load unpacked**.
4.  Select the `reavl` directory you just cloned.

## ⚙️ Configuration

1.  Click the **REAVL** icon in your toolbar or the ⚙ icon in the dashboard.
2.  **Select Provider:** Choose your preferred AI provider (Google Gemini is recommended for its free tier).
3.  **API Key:** Enter your provider's API key.
    -   *Gemini Key:* Get it for free at [aistudio.google.com](https://aistudio.google.com/app/apikey).
4.  **GitHub Token (Optional):** Add a Personal Access Token (PAT) to audit private repositories and increase GitHub API rate limits.
5.  Click **Save Settings**.

## 🚀 How to Use

1.  Visit any GitHub repository (e.g., `https://github.com/owner/repo`).
2.  Click the **[ Audit ]** button next to the repository name.
3.  Wait for the scan to complete. Reavl will fetch files, score them by risk, and send them to the AI for a multi-layered audit.
4.  Analyze the findings, view evidence, and use the **Suggest Fix** button to improve security.

## 🏗 Built With

-   **Vanilla JS/HTML/CSS:** No build step, lightweight, and fast.
-   **Chrome Extension API (MV3):** Using Service Workers and Content Scripts.
-   **D3.js:** Powering the Risk Heatmap.
-   **AI Router:** Custom logic to handle multiple providers and rate-limiting retries.

## 🔒 Security & Privacy

Reavl is designed with security in mind:
-   **No Remote Hosting:** All extension logic is local. No tracking, no data collection.
-   **Key Storage:** API keys are stored securely using `chrome.storage.sync` (encrypted by Chrome).
-   **Code Transparency:** The extension is entirely open-source and built with standard web technologies.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---
**REAVL** // v1.0.0 // Reveal the hidden. Audit the code.
