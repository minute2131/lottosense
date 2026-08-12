# 🎱 LottoSense UK – AI Lottery Analysis & Prediction System

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Design: Apple Theme](https://img.shields.io/badge/Design-Apple%20Titanium-000000.svg)](https://apple.com)
[![AI Engine: 100% Offline](https://img.shields.io/badge/AI%20Engine-100%25%20Offline-success.svg)](#-local-ai-engine)
[![Live Feed: Official Scraping](https://img.shields.io/badge/Live%20Feed-Official%20Lottery-orange.svg)](#-live-data-scraping)

A high-performance, responsive web application for statistical analysis, prediction, and backtesting of lottery games. Built with a **100% Offline Local AI Engine** and wrapped in an **Apple Store Product-Page Aesthetic** (Titanium Midnight Dark Theme).

---

## 🌟 Supported Lottery Games

1. **🎱 UK Lotto**: 6 Main Numbers (1–59). *Strict 6-number play lines matching UK playslips*.
2. **♾️ Set For Life**: 5 Main Numbers (1–47) + 1 Life Ball (1–10).
3. **🌟 EuroMillions**: 5 Main Numbers (1–50) + 2 Lucky Stars (1–12).
4. **🇺🇸 UK Powerball**: 5 Main Numbers (1–69) + 1 Powerball (1–26). *Parsed live directly from `powerball.com`*.

---

## ✨ Key Features

- ** Apple Product-Page Design System**:
  - SF Pro Typography with crisp anti-aliased font rendering.
  - Apple Store translucent frosted glass card layout (`backdrop-filter: blur(20px)`).
  - 3D glossy metallic sphere balls with Apple Watch Ultra specular highlights.
  - Traffic Light Color System (🔴 Red, 🟡 Amber Gold, 🟢 Green) + Apple Cobalt Sapphire Blue (`#2997ff`).
- **🤖 100% Offline Local AI Engine**:
  - **1st-Order Markov Chain Transition Matrix**: Models ball-to-ball temporal state transitions ($t \rightarrow t+1$).
  - **10,000-Iteration Monte Carlo Stochastic Simulator**: Runs 10,000 simulated draws locally in the browser to compute probability convergence.
  - **Composite Neural Scoring**: Blends Markov Probability (25%), Monte Carlo Convergence (25%), Overdue Gap Expectancy (25%), Historical Frequency Density (15%), and Pair Co-Occurrence Affinity (10%).
  - **Strict Maximum Likelihood Selection**: Picks highest-ranked statistical candidate numbers with zero random dice rolling.
- **🎯 Dual-Line Predictions**:
  - **Line 1 (Top Probability)**: Highest composite AI-ranked candidate numbers.
  - **Line 2 (High-Affinity)**: Next highest probability numbers + complementary pair affinity.
- **📊 Comprehensive Analytics**:
  - Number Frequency Charts (Chart.js).
  - 🔥 Hot Numbers & ❄️ Cold Numbers lists with progress indicators.
  - ⏳ Gap Analysis Grid for overdue numbers.
  - 📐 Odd/Even & 📏 High/Low Split Figures (exact counts, percentages, and ratio badges).
  - 🔗 Compact Space-Saving Pairs Grid (~210px max height with custom scrollbar).
- **🎯 Matched Predictions Track Record**:
  - Logs, backtests, and audits AI model predictions against actual winning draw results with glowing gold match highlights.
- **📱 100% Mobile Friendly**:
  - Fully responsive across iPhones, Android phones, tablets, and desktops down to 320px screen width.

---

## 📁 Project Architecture

```
lottery-predictor/
├── index.html                   # Main application UI dashboard
├── server.py                    # Python HTTP server & live official scraper
├── Start LottoSense UK.command   # One-click macOS launcher script
├── css/
│   └── styles.css               # Apple Product Design System & responsive styles
├── js/
│   ├── data.js                  # Game configurations & historical draw datasets
│   ├── analysis.js              # Statistical calculations (Frequencies, Gaps, Pairs, Splits)
│   ├── ai-engine.js             # 100% Offline Markov & Monte Carlo AI Engine
│   ├── generator.js             # Prediction strategies (Hot, Cold, Balanced, Smart, Elite)
│   ├── charts.js                # Chart.js wrapper with Traffic Light & Apple Blue theme
│   ├── track-record.js          # Backtesting engine & match auditor
│   └── app.js                   # Application state controller & UI event listeners
├── .gitignore                   # Git ignore rule file
└── README.md                    # Project documentation
```

---

## 🚀 Running Locally

### Option A: Using Python (Recommended)

1. Clone or download the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/lottery-predictor.git
   cd lottery-predictor
   ```
2. Start the local server:
   ```bash
   python3 server.py
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:8765
   ```

### Option B: One-Click macOS Launcher

Double-click **`Start LottoSense UK.command`** in Finder to start the server and automatically launch the app in your default browser.

---

## 🌐 Deploying to GitHub Pages

Because the frontend AI engine runs 100% client-side in vanilla JavaScript with zero third-party API keys required, you can host the application statically on **GitHub Pages**:

1. Push your repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - LottoSense UK AI Lottery Predictor"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/lottery-predictor.git
   git push -u origin main
   ```
2. On GitHub, go to your repository **Settings** $\rightarrow$ **Pages**.
3. Under **Source**, select **`main` branch** and **`/ (root)` folder**, then click **Save**.
4. Your site will be live at:
   ```
   https://YOUR_USERNAME.github.io/lottery-predictor/
   ```

---

## 🔒 Responsible Gambling Disclaimer

LottoSense UK is an educational and statistical analysis tool designed for entertainment purposes only. Lottery draws are fundamentally random events. No computer algorithm or artificial intelligence model can guarantee winning outcomes. Please play responsibly.

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for more information.
