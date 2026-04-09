/**
 * GestureDetection Utility
 * Processes MediaPipe Hands landmarks to classify gestures and movement intensity.
 */

export interface HandLandmark {
    x: number;
    y: number;
    z: number;
}

export type GestureUsage = 'Low' | 'Balanced' | 'Excessive' | 'Not Visible';

export interface GestureMetrics {
    gestureStatus: 'Good' | 'Low' | 'Excessive';
    isVisible: boolean;
    isClosed: boolean;
    movementIntensity: number;
    gestureScore: number;
}

const HISTORY_SIZE = 10;
let lastPositions: HandLandmark[] = [];
let movementHistory: number[] = [];

/**
 * Calculates Euclidean distance between two 3D points
 */
const getDistance = (p1: HandLandmark, p2: HandLandmark) => {
    return Math.sqrt(
        Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2)
    );
};

/**
 * Detects if a hand is "closed" (fist) vs "open"
 * Based on distance between fingertips and palm base
 */
const checkIsClosed = (landmarks: HandLandmark[]) => {
    if (!landmarks || landmarks.length < 21) return false;

    // Landmark index for finger tips: 8 (index), 12 (middle), 16 (ring), 20 (pinky)
    // Landmark index for palm base (wrist): 0
    const tips = [8, 12, 16, 20];
    const wrist = landmarks[0];

    const avgTipDist = tips.reduce((sum, idx) => sum + getDistance(landmarks[idx], wrist), 0) / tips.length;

    // If tips are close to wrist, it's likely a fist/closed hand
    return avgTipDist < 0.25; // Heuristic threshold
};

/**
 * Main analysis function
 */
export const analyzeGestures = (landmarks: HandLandmark[] | null): GestureMetrics => {
    if (!landmarks || landmarks.length === 0) {
        return {
            gestureStatus: 'Low',
            isVisible: false,
            isClosed: false,
            movementIntensity: 0,
            gestureScore: 0
        };
    }

    const isClosed = checkIsClosed(landmarks);

    // Calculate movement intensity using multi-point stabilization (Wrist + Base points)
    // Anchors: 0 (Wrist), 5 (Index base), 17 (Pinky base)
    const currentPoints = [landmarks[0], landmarks[5], landmarks[17]];
    let intensity = 0;
    
    if (lastPositions && lastPositions.length >= 3) {
        // Average the movement of the 3 anchor points
        const dist0 = getDistance(currentPoints[0], lastPositions[0]);
        const dist1 = getDistance(currentPoints[1], lastPositions[1]);
        const dist2 = getDistance(currentPoints[2], lastPositions[2]);
        intensity = (dist0 + dist1 + dist2) / 3;
    }

    // Track history
    lastPositions = currentPoints;
    movementHistory = [intensity, ...movementHistory.slice(0, HISTORY_SIZE - 1)];

    const avgIntensity = movementHistory.reduce((a, b) => a + b, 0) / movementHistory.length;

    // Classify status (More sensitive thresholds) 0.002 instead of 0.005
    let status: 'Good' | 'Low' | 'Excessive' = 'Good';
    if (avgIntensity < 0.002) status = 'Low';
    else if (avgIntensity > 0.07) status = 'Excessive';

    // Scoring (0-100)
    let score = 100;
    if (avgIntensity < 0.002) score = 40;
    else if (avgIntensity > 0.07) score = 60;
    else if (avgIntensity > 0.04) score = 85;

    return {
        gestureStatus: status,
        isVisible: true,
        isClosed,
        movementIntensity: avgIntensity,
        gestureScore: score
    };
};
