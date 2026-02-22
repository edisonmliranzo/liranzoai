/**
 * LiranzoAI Firebase Configuration
 * Handles: Analytics, Auth (optional), Firestore sync
 */

import { initializeApp } from 'firebase/app';
import { getAnalytics, logEvent } from 'firebase/analytics';

const firebaseConfig = {
    apiKey: "AIzaSyC1K7mHv6urMEj4ZB1L3lL81MdHr5CkR1M",
    authDomain: "liranzoai.firebaseapp.com",
    databaseURL: "https://liranzoai-default-rtdb.firebaseio.com",
    projectId: "liranzoai",
    storageBucket: "liranzoai.firebasestorage.app",
    messagingSenderId: "683059139240",
    appId: "1:683059139240:web:cb7e2b086585fabd5ca89d",
    measurementId: "G-2PYBNT9GRR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Analytics (only in production / browser with consent)
let analytics = null;
try {
    analytics = getAnalytics(app);
} catch (e) {
    console.warn('Analytics not available:', e.message);
}

/**
 * Track custom events
 */
export function trackEvent(eventName, params = {}) {
    if (analytics) {
        try {
            logEvent(analytics, eventName, params);
        } catch (e) {
            // Silently fail — analytics is optional
        }
    }
}

export { app, analytics };
export default app;
