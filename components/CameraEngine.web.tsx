import { analyzeGestures } from '@/utils/GestureDetection';
import { detectMicroExpressions } from '@/utils/MicroExpressionDetector';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const MODEL_URL = 'https://vladmandic.github.io/face-api/model/';

// These will be available on the global window object once the CDN scripts load
declare var tf: any;
declare var faceapi: any;
declare var poseDetection: any;
declare var Hands: any;
declare var FaceMesh: any;

// Helper to inject scripts dynamically, completely bypassing Metro's Node-shim problems!
const loadScript = (src: string) => {
    return new Promise((resolve, reject) => {
        if (typeof document === 'undefined') {
            resolve(false);
            return;
        }
        if (document.querySelector(`script[src="${src}"]`)) {
            resolve(true);
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.crossOrigin = 'anonymous';
        script.onload = () => resolve(true);
        script.onerror = (e) => reject(e);
        document.head.appendChild(script);
    });
};

interface CameraEngineProps {
    onMetricsUpdate: (metrics: {
        emotion: string;
        emotionConfidence: number;
        eyeContact: boolean;
        posture: 'Straight' | 'Slouching' | 'Unknown';
        engagementScore: number;
        handVisible: boolean;
        gestureStatus: 'Good' | 'Low' | 'Excessive';
        gestureScore: number;
        stabilityScore: number;
        stressLevel: 'Low' | 'Medium' | 'High';
        nervousnessScore: number;
    }) => void;
}

export default function CameraEngine({ onMetricsUpdate }: CameraEngineProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isModelsLoaded, setIsModelsLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const streamRef = useRef<MediaStream | null>(null);
    const frameIdRef = useRef<number | null>(null);
    const poseDetectorRef = useRef<any>(null);
    const handsRef = useRef<any>(null);
    const faceMeshRef = useRef<any>(null);
    const latestHandsResults = useRef<any>(null);
    const latestFaceMeshResults = useRef<any>(null);

    // 1. Initialize Models by downloading them securely via CDN to avoid Metro bugs
    useEffect(() => {
        // Expose analyzeGestures to window so the callback from MediaPipe (if any) or our logic can find it
        if (typeof window !== 'undefined') {
            (window as any).analyzeGestures = analyzeGestures;
        }

        const loadModels = async () => {
            try {
                // 1. Load TensorFlow core & WebGL backend
                await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs');
                // 2. Load Pose Detection
                await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection');
                // 3. Load Face API
                await loadScript('https://cdn.jsdelivr.net/npm/@vladmandic/face-api/dist/face-api.js');
                // 4. Load MediaPipe Hands
                await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands');
                // 5. Load MediaPipe Face Mesh
                await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh');

                if (typeof tf === 'undefined') throw new Error("TFJS not loaded");
                await tf.setBackend('webgl');
                await tf.ready();

                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
                ]);

                const detectorConfig = { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING };
                poseDetectorRef.current = await poseDetection.createDetector(
                    poseDetection.SupportedModels.MoveNet,
                    detectorConfig
                );

                // Initialize MediaPipe Hands
                const hands = new Hands({
                    locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`
                });
                hands.setOptions({
                    maxNumHands: 1,
                    modelComplexity: 1,
                    minDetectionConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });
                hands.onResults((results: any) => {
                    latestHandsResults.current = results;
                });
                handsRef.current = hands;

                // Initialize MediaPipe Face Mesh
                const faceMesh = new FaceMesh({
                    locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`
                });
                faceMesh.setOptions({
                    maxNumFaces: 1,
                    refineLandmarks: true,
                    minDetectionConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });
                faceMesh.onResults((results: any) => {
                    latestFaceMeshResults.current = results;
                });
                faceMeshRef.current = faceMesh;

                setIsModelsLoaded(true);
            } catch (e) {
                console.error("Model load error:", e);
                setError("Failed to load CV models from Internet.");
            }
        };
        loadModels();
    }, []);

    // 2. Start Camera
    useEffect(() => {
        const startCamera = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true });
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            } catch (e) {
                console.error("Camera access error:", e);
                setError("Camera permission denied or camera not found.");
            }
        };
        startCamera();

        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t: any) => t.stop());
            }
            if (frameIdRef.current) cancelAnimationFrame(frameIdRef.current);
        };
    }, []);

    // 3. Process Frames (200-500ms equivalent using throttle logic)
    const processFrame = useCallback(async () => {
        if (!videoRef.current || !isModelsLoaded) return;

        // Throttle to save CPU
        const detect = async () => {
            if (!videoRef.current) return;
            if (videoRef.current.paused || videoRef.current.ended) return;

            try {
                // --- FACIAL EXPRESSIONS & EYE CONTACT (face-api.js) ---
                const faceData = await faceapi
                    .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
                    .withFaceLandmarks()
                    .withFaceExpressions();

                let emotion = 'neutral';
                let emotionConfidence = 0;
                let eyeContact = false;

                if (faceData) {
                    const expressions = faceData.expressions as Record<string, number>;
                    const dominant = Object.entries(expressions).reduce((a: any, b: any) => b[1] > a[1] ? b : a) as [string, number];
                    emotion = dominant[0];
                    emotionConfidence = dominant[1];

                    // Eye contact proxy: is the head facing relatively forward?
                    const landmarks = faceData.landmarks;
                    const nose = landmarks.getNose()[0];
                    const leftEye = landmarks.getLeftEye()[0];
                    const rightEye = landmarks.getRightEye()[0];

                    // Simple heuristic: nose should be between eyes horizontally
                    const eyeCenter = (leftEye.x + rightEye.x) / 2;
                    const diff = Math.abs(nose.x - eyeCenter);
                    const eyeDist = Math.abs(rightEye.x - leftEye.x);

                    eyeContact = diff < (eyeDist * 0.4); // Threshold for gazing at screen
                }

                // --- POSTURE (MoveNet TensorFlow) ---
                let posture: 'Straight' | 'Slouching' | 'Unknown' = 'Unknown';
                if (poseDetectorRef.current) {
                    const poses = await poseDetectorRef.current.estimatePoses(videoRef.current);
                    if (poses.length > 0) {
                        const noseNode = poses[0].keypoints.find((k: any) => k.name === 'nose');
                        const leftShoulder = poses[0].keypoints.find((k: any) => k.name === 'left_shoulder');
                        const rightShoulder = poses[0].keypoints.find((k: any) => k.name === 'right_shoulder');

                        if (noseNode && leftShoulder && rightShoulder &&
                            noseNode.score! > 0.3 && leftShoulder.score! > 0.3 && rightShoulder.score! > 0.3) {

                            const shoulderCenterY = (leftShoulder.y + rightShoulder.y) / 2;
                            const headToShoulderDist = shoulderCenterY - noseNode.y;
                            posture = headToShoulderDist < 120 ? 'Slouching' : 'Straight';
                        }
                    }
                }

                // --- HAND GESTURES (MediaPipe) ---
                let handVisible = false;
                let gestureStatus: 'Good' | 'Low' | 'Excessive' = 'Low';
                let gestureScore = 0;

                if (handsRef.current) {
                    await handsRef.current.send({ image: videoRef.current });
                    const results = latestHandsResults.current;

                    if (results && results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
                        handVisible = true;
                        const landmarks = results.multiHandLandmarks[0];
                        const gestureData = analyzeGestures(landmarks);
                        gestureStatus = gestureData.gestureStatus;
                        gestureScore = gestureData.gestureScore;
                    }
                }

                // --- MICRO-EXPRESSIONS (Face Mesh) ---
                let stabilityScore = 100;
                let stressLevel: 'Low' | 'Medium' | 'High' = 'Low';
                let nervousnessScore = 0;

                if (faceMeshRef.current) {
                    await faceMeshRef.current.send({ image: videoRef.current });
                    const results = latestFaceMeshResults.current;

                    if (results && results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
                        const microData = detectMicroExpressions(results.multiFaceLandmarks[0]);
                        stabilityScore = microData.stabilityScore;
                        stressLevel = microData.stressLevel;
                        nervousnessScore = microData.nervousnessScore;
                    }
                }

                // --- EMIT METRICS ---
                onMetricsUpdate({
                    emotion,
                    emotionConfidence,
                    eyeContact,
                    posture,
                    engagementScore: (eyeContact ? 40 : 0) + (emotionConfidence > 0.5 && emotion !== 'sad' && emotion !== 'angry' ? 20 : 0) + (posture === 'Straight' ? 20 : 0) + (gestureScore / 5),
                    handVisible,
                    gestureStatus,
                    gestureScore,
                    stabilityScore,
                    stressLevel,
                    nervousnessScore
                });

            } catch (err) {
                console.warn("CV Frame Processing error:", err);
            }

            // 400ms interval equivalent (schedule next frame later to prevent locking main thread)
            setTimeout(() => {
                if (frameIdRef.current) {
                    frameIdRef.current = requestAnimationFrame(detect);
                }
            }, 400);
        };

        frameIdRef.current = requestAnimationFrame(detect);
    }, [isModelsLoaded, onMetricsUpdate]);

    useEffect(() => {
        if (isModelsLoaded) {
            processFrame();
        }
    }, [isModelsLoaded, processFrame]);

    if (error) {
        return <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>;
    }

    return (
        <View style={styles.container}>
            {/* HTML5 Video injected into React Native Web space */}
            <video
                ref={videoRef as any}
                autoPlay
                playsInline
                muted
                style={styles.video as any}
            />
            {!isModelsLoaded && (
                <View style={styles.loadingOverlay}>
                    <Text style={styles.loadingText}>Loading AI Models...</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { width: 150, height: 200, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000', position: 'relative' },
    video: { width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }, // Mirror effect
    loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
    loadingText: { color: '#FFF', fontSize: 12 },
    errorBox: { width: 150, height: 200, backgroundColor: '#FFEBEB', justifyContent: 'center', alignItems: 'center', borderRadius: 12, padding: 10 },
    errorText: { color: '#D32F2F', fontSize: 12, textAlign: 'center' }
});
