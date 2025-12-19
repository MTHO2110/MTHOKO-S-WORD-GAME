
# Mthoko's Word Game - Local Deployment Guide

This project is a high-performance, AI-driven word scramble game built for Android, iOS, and Web.

## 🚀 Local Setup (Computer)

1. **Prerequisites**: Ensure you have [Node.js](https://nodejs.org/) installed.
2. **Install Dependencies**:
   ```bash
   npm install
   ```
3. **Set your API Key**:
   Create a file named `.env` in the root folder and add your Gemini API Key:
   ```env
   VITE_GEMINI_API_KEY=your_actual_key_here
   ```
4. **Run Locally**:
   ```bash
   npm run dev
   ```
   Open your browser to `http://localhost:5173`.

## 📱 Build for Mobile (Phone)

This project uses **Capacitor** to run as a native app.

### Android
1. Build the web assets: `npm run build`
2. Add Android platform: `npx cap add android`
3. Open in Android Studio: `npx cap open android`
4. Connect your phone and hit **Run**.

### iOS
1. Build the web assets: `npm run build`
2. Add iOS platform: `npx cap add ios`
3. Open in Xcode: `npx cap open ios`
4. Connect your iPhone and hit **Run**.

## 🛠 Tech Stack
- **Framework**: React 19
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **AI Engine**: Google Gemini 3 (Flash)
- **Native Bridge**: CapacitorJS
