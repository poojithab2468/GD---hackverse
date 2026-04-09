import CameraEngine from '@/components/CameraEngine.web';
import SpeakingIndicator from '@/components/SpeakingIndicator';
import Colors from '@/constants/colors';
import { useSessions } from '@/context/SessionContext';
import { CATEGORY_CONFIG, InputMode, PracticeEntry, SessionCategory } from '@/types/session';
import { AI_PARTICIPANTS, getNextAISpeaker } from '@/utils/AIParticipantManager';
import { generateAIResponse } from '@/utils/AIResponseGenerator';
import { calculateProfessionalismScore } from '@/utils/ProfessionalismScore';
import { tts } from '@/utils/TextToSpeech';
import { generateText } from '@rork-ai/toolkit-sdk';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Download,
  Eye,
  Hand,
  Mic,
  Send,
  Sparkles,
  Trash2,
  Type,
  UserCheck,
  Video
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const STT_URL = 'https://toolkit.rork.com/stt/transcribe/';

function EntryCard({
  entry,
  sessionId,
  onDelete,
}: {
  entry: PracticeEntry;
  sessionId: string;
  onDelete: (sessionId: string, entryId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasMetrics = (entry as any).engagementScore !== undefined && (entry as any).engagementScore > 0;


  const handleDelete = useCallback(() => {
    const doDelete = () => {
      onDelete(sessionId, entry.id);
    };
    if (Platform.OS === 'web') {
      if (confirm('Delete this entry?')) {
        doDelete();
      }
    } else {
      Alert.alert('Delete Entry', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  }, [sessionId, entry.id, onDelete]);

  return (
    <View style={[styles.entryCard, (entry as any).isAI && { borderLeftWidth: 4, borderLeftColor: (entry as any).avatarColor || Colors.light.tint }]}>
      <View style={styles.entryHeader}>
        <View style={styles.entryTimeRow}>
          {(entry as any).isAI && (
            <View style={[styles.aiBadge, { backgroundColor: (entry as any).avatarColor || Colors.light.tint }]}>
              <Text style={styles.aiBadgeText}>{(entry as any).participantName || 'AI'}</Text>
            </View>
          )}
          <View style={styles.entryTimeBadge}>
            <Clock size={11} color={Colors.light.tint} />
            <Text style={styles.entryTime}>
              {new Date(entry.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
          {!(entry as any).isAI && (
            <View style={[
              styles.inputModeBadge,
              entry.inputMode === 'voice' ? styles.voiceBadge : styles.textBadge,
            ]}>
              {entry.inputMode === 'voice' ? (
                <Mic size={10} color={Colors.light.voiceActive} />
              ) : (
                <Type size={10} color={Colors.light.tint} />
              )}
              <Text style={[
                styles.inputModeText,
                entry.inputMode === 'voice' ? styles.voiceBadgeText : styles.textBadgeText,
              ]}>
                {entry.inputMode === 'voice' ? 'Voice' : 'Text'}
              </Text>
            </View>
          )}
          <Text style={styles.entryWordCount}>{entry.wordCount} words</Text>
        </View>
        <TouchableOpacity
          style={styles.entryDeleteBtn}
          onPress={handleDelete}
          activeOpacity={0.7}
        >
          <Trash2 size={13} color="#E8564A" />
        </TouchableOpacity>
      </View>

      <Text style={styles.entryText} numberOfLines={expanded ? undefined : 3}>
        {entry.text}
      </Text>

      {(entry.analysis || hasMetrics) && (
        <TouchableOpacity
          style={styles.analysisToggle}
          onPress={() => setExpanded(!expanded)}
          activeOpacity={0.7}
        >
          <Sparkles size={13} color={Colors.light.tint} />
          <Text style={styles.analysisToggleText}>
            {expanded ? 'Hide Details' : (entry.analysis ? 'View AI Feedback' : 'View Performance Pulse')}
          </Text>
          {expanded ? (
            <ChevronUp size={14} color={Colors.light.tint} />
          ) : (
            <ChevronDown size={14} color={Colors.light.tint} />
          )}
        </TouchableOpacity>
      )}

      {hasMetrics && expanded && (
        <View style={styles.analysisBox}>
          <View style={styles.pulseSection}>
            <Text style={styles.pulseTitle}>Performance Pulse</Text>
            
            <View style={styles.pulseRow}>
              <Text style={styles.pulseLabel}>Professionalism</Text>
              <View style={styles.pulseBarBg}>
                <View style={[styles.pulseBar, { width: `${(entry as any).professionalismScore || 0}%`, backgroundColor: '#EC4899' }]} />
              </View>
              <Text style={styles.pulseValue}>{(entry as any).professionalismScore || 0}%</Text>
            </View>

            <View style={styles.pulseRow}>
              <Text style={styles.pulseLabel}>Gestures</Text>
              <View style={styles.pulseBarBg}>
                <View style={[styles.pulseBar, { width: `${(entry as any).gestureScore || 0}%`, backgroundColor: '#8B5CF6' }]} />
              </View>
              <Text style={styles.pulseValue}>{(entry as any).gestureScore || 0}%</Text>
            </View>

            <View style={styles.pulseRow}>
              <Text style={styles.pulseLabel}>Posture</Text>
              <View style={styles.pulseBarBg}>
                <View style={[styles.pulseBar, { width: `${(entry as any).postureScore || 0}%`, backgroundColor: '#06B6D4' }]} />
              </View>
              <Text style={styles.pulseValue}>{(entry as any).postureScore || 0}%</Text>
            </View>

            <View style={styles.pulseRow}>
              <Text style={styles.pulseLabel}>Eye Contact</Text>
              <View style={styles.pulseBarBg}>
                <View style={[styles.pulseBar, { width: `${(entry as any).eyeContactPercentage || 0}%`, backgroundColor: '#38BDF8' }]} />
              </View>
              <Text style={styles.pulseValue}>{(entry as any).eyeContactPercentage || 0}%</Text>
            </View>

            <View style={styles.pulseRow}>
              <Text style={styles.pulseLabel}>Stability</Text>
              <View style={styles.pulseBarBg}>
                <View style={[styles.pulseBar, { width: `${(entry as any).stabilityScore || 0}%`, backgroundColor: '#10B981' }]} />
              </View>
              <Text style={styles.pulseValue}>{(entry as any).stabilityScore || 0}%</Text>
            </View>
          </View>
          {entry.analysis && <Text style={styles.analysisText}>{entry.analysis}</Text>}
        </View>
      )}
    </View>
  );
}

export default function PracticeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getSession, addEntry, updateEntryAnalysis, deleteEntry } = useSessions();
  const session = getSession(id ?? '');

  const [inputText, setInputText] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [practiceMode, setPracticeMode] = useState<'ai' | 'individual'>('ai');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFinalAnalyzing, setIsFinalAnalyzing] = useState(false);
  const [finalAnalysis, setFinalAnalysis] = useState<string | null>(null);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentSpeakerName, setCurrentSpeakerName] = useState('User');
  const [lastAISpeakerId, setLastAISpeakerId] = useState<string | undefined>(undefined);
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [accumulatedMetrics, setAccumulatedMetrics] = useState({
    emotions: [] as string[],
    eyeContactCount: 0,
    postureScore: 0,
    frameCount: 0,
    gestureScores: [] as number[],
    stabilityScores: [] as number[],
    maxStress: 'Low' as 'Low' | 'Medium' | 'High'
  });
  const [liveMetrics, setLiveMetrics] = useState({
    emotion: 'neutral',
    eyeContact: false,
    posture: 'Unknown',
    gestureStatus: 'Low' as 'Good' | 'Low' | 'Excessive',
    handVisible: false,
    engagementScore: 0,
    stress: 'Low'
  });

  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    return () => {
      tts.stop();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleMetricsUpdate = useCallback((metrics: any) => {
    setLiveMetrics(metrics);
    setAccumulatedMetrics(prev => ({
      emotions: [...prev.emotions, metrics.emotion].slice(-100),
      eyeContactCount: prev.eyeContactCount + (metrics.eyeContact ? 1 : 0),
      postureScore: prev.postureScore + metrics.postureScore,
      frameCount: prev.frameCount + 1,
      gestureScores: [...prev.gestureScores, metrics.gestureScore || 0].slice(-100),
      stabilityScores: [...prev.stabilityScores, metrics.stabilityScore || 100].slice(-100),
      maxStress: (metrics.stress === 'High' || prev.maxStress === 'High') ? 'High' :
        (metrics.stress === 'Medium' || prev.maxStress === 'Medium') ? 'Medium' : 'Low'
    }));
  }, []);

  const triggerAIResponse = useCallback(async () => {
    if (!session || isAISpeaking || practiceMode !== 'ai') return;

    setIsAISpeaking(true);
    try {
      const speaker = getNextAISpeaker(lastAISpeakerId);
      setLastAISpeakerId(speaker.id);
      setCurrentSpeakerName(speaker.name);

      // transcript variable removed as it is now calculated within generateAIResponse context
      const aiResponse = await generateAIResponse(speaker, {
        topic: session.topic || 'General Discussion',
        category: session.category || 'General',
        transcript: session.entries.map(e => ({
          text: e.text,
          sender: (e as any).isAI ? (e as any).participantName : 'User'
        }))
      });

      const newEntry: PracticeEntry = {
        id: 'ai-' + Date.now(),
        text: aiResponse,
        inputMode: 'text',
        analysis: null,
        wordCount: aiResponse.split(/\s+/).length,
        createdAt: new Date().toISOString(),
        ...({
          isAI: true,
          participantName: speaker.name,
          avatarColor: speaker.avatarColor,
        } as any)
      };

      addEntry(session.id, newEntry);

      await tts.speak(aiResponse, {
        pitch: speaker.voiceConfig.pitch,
        rate: speaker.voiceConfig.rate
      });

    } catch (error) {
      console.error('[PracticeScreen] AI Response error:', error);
    } finally {
      setIsAISpeaking(false);
      setCurrentSpeakerName('User');
    }
  }, [session, isAISpeaking, practiceMode, lastAISpeakerId, addEntry]);

  const recognitionRef = useRef<any>(null);

  const startRecording = async () => {
    try {
      if (Platform.OS === 'web' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
        const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'en-US';

        recognitionRef.current.onresult = (event: any) => {
          let interimTranscript = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }
          if (finalTranscript) {
            setInputText(prev => prev + (prev.endsWith(' ') || !prev ? '' : ' ') + finalTranscript);
          }
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error('[STT] Recognition Error:', event.error);
          setIsRecording(false);
        };

        recognitionRef.current.onend = () => {
          setIsRecording(false);
        };

        recognitionRef.current.start();
        setIsRecording(true);
        setRecordingDuration(0);
        timerRef.current = setInterval(() => {
          setRecordingDuration(prev => prev + 1);
        }, 1000);
        return;
      }

      // Native Fallback (or if browser STT not available)
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Microphone access is required for voice practice.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Platform.OS === 'web' 
          ? { ...Audio.RecordingOptionsPresets.HIGH_QUALITY, web: { mimeType: 'audio/webm', bitsPerSecond: 128000 } } as any
          : Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration(0);
      
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const stopRecording = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    if (Platform.OS === 'web' && recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setIsRecording(false);
      return;
    }

    if (!recordingRef.current) return;

    setIsRecording(false);
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (uri) {
        setIsTranscribing(true);
        try {
          const formData = new FormData();
          if (Platform.OS === 'web') {
            const response = await fetch(uri);
            const rawBlob = await response.blob();
            formData.append('file', rawBlob, 'recording.webm');
          } else {
            formData.append('file', {
              uri,
              type: 'audio/m4a',
              name: 'recording.m4a',
            } as any);
          }

          const response = await fetch(STT_URL, {
            method: 'POST',
            body: formData,
          });

          if (response.ok) {
            const data = await response.json();
            if (data.text) {
              setInputText(prev => prev + (prev ? ' ' : '') + data.text);
            }
          }
        } catch (sttErr) {
          console.error('[STT] Server upload failed:', sttErr);
        }
      }
    } catch (err) {
      console.error('Failed to stop recording', err);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSubmit = useCallback(async () => {
    const trimmed = inputText.trim();
    if (!trimmed || !session) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    let finalEyeContactPct = 0;
    let finalPostureScore = 0;
    let finalGestureScore = 0;
    let finalStabilityScore = 100;
    let finalMaxStress = 'Low';
    let finalProfessionalismScore = 0;

    try {
      if (accumulatedMetrics.frameCount > 0) {
        finalEyeContactPct = Math.round((accumulatedMetrics.eyeContactCount / accumulatedMetrics.frameCount) * 100);
        finalPostureScore = Math.round((accumulatedMetrics.postureScore / accumulatedMetrics.frameCount) * 100);
        finalGestureScore = Math.round(accumulatedMetrics.gestureScores.reduce((a, b) => a + b, 0) / (accumulatedMetrics.gestureScores.length || 1));
        finalStabilityScore = Math.round(accumulatedMetrics.stabilityScores.reduce((a, b) => a + b, 0) / (accumulatedMetrics.stabilityScores.length || 1));
        finalMaxStress = accumulatedMetrics.maxStress;

        const dominantEmotion = accumulatedMetrics.emotions.sort((a, b) =>
          accumulatedMetrics.emotions.filter(v => v === a).length - accumulatedMetrics.emotions.filter(v => v === b).length
        ).pop() || 'neutral';

        finalProfessionalismScore = calculateProfessionalismScore({
          posture: finalPostureScore > 70 ? 'Straight' : 'Slouching',
          eyeContact: finalEyeContactPct > 60,
          gestureScore: finalGestureScore,
          emotion: dominantEmotion,
          emotionConfidence: 0.8,
          attentionScore: finalEyeContactPct,
          stabilityScore: finalStabilityScore
        });
      }

      setAccumulatedMetrics({ emotions: [], eyeContactCount: 0, postureScore: 0, frameCount: 0, gestureScores: [], stabilityScores: [], maxStress: 'Low' });

      const newEntry: PracticeEntry = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 8),
        text: trimmed,
        inputMode,
        analysis: null,
        wordCount: trimmed.split(/\s+/).filter(Boolean).length,
        createdAt: new Date().toISOString(),
        ...({
          eyeContactPercentage: finalEyeContactPct,
          postureScore: finalPostureScore,
          gestureScore: finalGestureScore,
          professionalismScore: finalProfessionalismScore,
          stabilityScore: finalStabilityScore,
          stressLevel: finalMaxStress,
          engagementScore: Math.round((finalEyeContactPct + finalPostureScore + finalGestureScore + finalProfessionalismScore + finalStabilityScore) / 5),
        } as any)
      };

      addEntry(session.id, newEntry);
      setInputText('');
      setInputMode('text');

      if (isCameraActive && practiceMode === 'ai' && !isAISpeaking) {
        setTimeout(() => triggerAIResponse(), 1500);
      }
    } catch (error) {
      console.error('[PracticeScreen] Submit error:', error);
    }
  }, [inputText, session, practiceMode, isCameraActive, isAISpeaking, inputMode, accumulatedMetrics, addEntry, triggerAIResponse]);

  const handleFinalSubmit = useCallback(async () => {
    if (!session || session.entries.length === 0) return;

    setIsFinalAnalyzing(true);
    try {
      const userEntries = session.entries.filter(e => !(e as any).isAI);
      const metricsSummary = userEntries.length > 0 ? {
        avgEyeContact: Math.round(userEntries.reduce((a, b) => a + ((b as any).eyeContactPercentage || 0), 0) / userEntries.length),
        avgPosture: Math.round(userEntries.reduce((a, b) => a + ((b as any).postureScore || 0), 0) / userEntries.length),
        avgGestures: Math.round(userEntries.reduce((a, b) => a + ((b as any).gestureScore || 0), 0) / userEntries.length),
        avgStability: Math.round(userEntries.reduce((a, b) => a + ((b as any).stabilityScore || 0), 0) / userEntries.length),
        avgProfessionalism: Math.round(userEntries.reduce((a, b) => a + ((b as any).professionalismScore || 0), 0) / userEntries.length),
      } : null;

      const transcript = session.entries.map(e =>
        `${(e as any).isAI ? (e as any).participantName : 'User'}: ${e.text}`
      ).join('\n\n');

      const prompt = `You are a Senior Group Discussion (GD) Moderator and Coach. 
      Analyze this complete GD session on the topic: "${session.topic}".
      
      Hard Behavioral Data for the User (0-100):
      - Eye Contact Intensity: ${metricsSummary?.avgEyeContact || 'N/A'}%
      - Posture Stability: ${metricsSummary?.avgPosture || 'N/A'}%
      - Gesture Frequency/Quality: ${metricsSummary?.avgGestures || 'N/A'}%
      - Emotional Stability Score: ${metricsSummary?.avgStability || 'N/A'}%
      - Overall Professionalism Score: ${metricsSummary?.avgProfessionalism || 'N/A'}%
      
      Transcript:
      ${transcript}
      
      Evaluation Focus:
      1. Overall Argument Flow & Continuity
      2. Quality of rebuttals and counter-points
      3. Adaptability to different viewpoints
      4. Impact of Non-Verbal Grooming & Behavioral Stats
      5. Professionalism and composure
      
      IMPORTANT FORMATTING RULES:
      - Make the report neat and clean.
      - Use ONLY "## " for main sections and "### " for subsections.
      - Use ONLY "- " for bullet points.
      - DO NOT use the characters '*', '\\', or '|'. Do not use asterisks for bolding. Use capital letters for emphasis instead.
      - Keep it structured and highly readable.
      
      Provide a comprehensive report with Executive Summary, Section-wise breakdown, and Final Score (0-100).`;

      const analysis = await generateText(prompt);
      setFinalAnalysis(analysis);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('[PracticeScreen] Final analysis failed:', error);
    } finally {
      setIsFinalAnalyzing(false);
    }
  }, [session]);

  const renderCleanReport = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, index) => {
      let cleanLine = line.replace(/[*\|\\]/g, '').trim();
      
      if (cleanLine.startsWith('### ')) {
        return <Text key={index} style={styles.reportHeading3}>{cleanLine.replace('### ', '')}</Text>;
      } else if (cleanLine.startsWith('## ')) {
        return <Text key={index} style={styles.reportHeading2}>{cleanLine.replace('## ', '')}</Text>;
      } else if (cleanLine.startsWith('- ')) {
        return <View key={index} style={styles.reportBulletRow}>
           <Text style={styles.reportBullet}>•</Text>
           <Text style={styles.reportParagraph}>{cleanLine.replace('- ', '')}</Text>
        </View>;
      } else if (cleanLine.length > 0) {
        return <Text key={index} style={styles.reportParagraph}>{cleanLine}</Text>;
      }
      return <View key={index} style={{ height: 12 }} />; 
    });
  };

  if (!session) {
    return (
      <View style={styles.errorContainer}>
        <Stack.Screen options={{ title: 'Not Found' }} />
        <Text style={styles.errorText}>Session not found</Text>
      </View>
    );
  }

  const config = CATEGORY_CONFIG[session.category as SessionCategory] || { label: session.category || 'App', emoji: '📁', color: '#6B7280' };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen
        options={{
          headerTransparent: true,
          headerTitle: '',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
              <ChevronLeft size={22} color="#FFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <SpeakingIndicator
          isSpeaking={isAISpeaking || isRecording}
          speakerName={isRecording ? 'You' : currentSpeakerName}
          isUser={isRecording}
        />

        <View style={styles.topSection}>
          <View style={[styles.categoryBadge, { backgroundColor: config.color + '18' }]}>
            <Text style={styles.badgeEmoji}>{config.emoji}</Text>
            <Text style={[styles.categoryLabel, { color: config.color }]}>{config.label}</Text>
          </View>
          <Text style={styles.sessionTitle}>{session.title}</Text>
          {session.topic && (
            <View style={styles.topicBanner}>
              <Text style={styles.topicBannerLabel}>Topic</Text>
              <Text style={styles.topicBannerText}>{session.topic}</Text>
            </View>
          )}
        </View>

        <View style={styles.inputSection}>
          <View style={styles.inputHeader}>
            <View style={[styles.inputModeRow, { marginBottom: 12 }]}>
              <TouchableOpacity
                style={[styles.modeTab, practiceMode === 'ai' && styles.modeTabActive]}
                onPress={() => setPracticeMode('ai')}
              >
                <Sparkles size={14} color={practiceMode === 'ai' ? Colors.light.tint : "#94A3B8"} />
                <Text style={[styles.modeTabText, practiceMode === 'ai' && styles.modeTabTextActive]}>AI Simulated GD</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, practiceMode === 'individual' && styles.modeTabActive]}
                onPress={() => setPracticeMode('individual')}
              >
                <UserCheck size={14} color={practiceMode === 'individual' ? Colors.light.tint : "#94A3B8"} />
                <Text style={[styles.modeTabText, practiceMode === 'individual' && styles.modeTabTextActive]}>Individual Practice</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputModeRow}>
              <TouchableOpacity
                style={[styles.modeTab, inputMode === 'text' && styles.modeTabActive]}
                onPress={() => setInputMode('text')}
              >
                <Type size={14} color={inputMode === 'text' ? Colors.light.tint : "#94A3B8"} />
                <Text style={[styles.modeTabText, inputMode === 'text' && styles.modeTabTextActive]}>Text Input</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, inputMode === 'voice' && styles.modeTabActive]}
                onPress={() => setInputMode('voice')}
              >
                <Mic size={14} color={inputMode === 'voice' ? Colors.light.voiceActive : "#94A3B8"} />
                <Text style={[styles.modeTabText, inputMode === 'voice' && styles.modeTabVoiceActive]}>Voice Input</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, isCameraActive && styles.modeTabActive]}
                onPress={() => setIsCameraActive(!isCameraActive)}
              >
                <Video size={14} color={isCameraActive ? Colors.light.tint : "#94A3B8"} />
                <Text style={[styles.modeTabText, isCameraActive && styles.modeTabTextActive]}>Camera</Text>
              </TouchableOpacity>
            </View>
          </View>

          {isCameraActive && (
            <View style={{ flexDirection: 'row', gap: 16, marginBottom: 20 }}>
              <View style={{ height: 200, width: 150, borderRadius: 20, overflow: 'hidden' }}>
                <CameraEngine onMetricsUpdate={handleMetricsUpdate} />
              </View>
              
              <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, padding: 16, justifyContent: 'center', gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Activity size={16} color={liveMetrics.emotion === 'happy' ? '#10B981' : '#94A3B8'} />
                  <Text style={{ color: '#E2E8F0', fontSize: 13 }}>Emotion: <Text style={{ color: '#FFF', fontWeight: '800' }}>{liveMetrics.emotion.toUpperCase()}</Text></Text>
                </View>
                
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Eye size={16} color={liveMetrics.eyeContact ? '#38BDF8' : '#F43F5E'} />
                  <Text style={{ color: '#E2E8F0', fontSize: 13 }}>Eye Contact: <Text style={{ color: '#FFF', fontWeight: '800' }}>{liveMetrics.eyeContact ? 'Direct' : 'Looking Away'}</Text></Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <UserCheck size={16} color={liveMetrics.posture === 'Straight' ? '#10B981' : '#F43F5E'} />
                  <Text style={{ color: '#E2E8F0', fontSize: 13 }}>Posture: <Text style={{ color: '#FFF', fontWeight: '800' }}>{liveMetrics.posture}</Text></Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Hand size={16} color={liveMetrics.handVisible ? '#10B981' : '#F43F5E'} />
                  <Text style={{ color: '#E2E8F0', fontSize: 13 }}>Gestures: <Text style={{ color: '#FFF', fontWeight: '800' }}>{liveMetrics.handVisible ? liveMetrics.gestureStatus : 'Not Visible'}</Text></Text>
                </View>

                <View style={{ marginTop: 8 }}>
                  <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 }}>Attention Meter</Text>
                  <View style={{ height: 6, backgroundColor: '#0F172A', borderRadius: 3, width: '100%', overflow: 'hidden' }}>
                    <View style={{ height: '100%', backgroundColor: '#38BDF8', width: `${liveMetrics.engagementScore}%` }} />
                  </View>
                </View>
              </View>
            </View>
          )}

          <View style={styles.inputContainer}>
            {inputMode === 'text' ? (
              <TextInput
                style={styles.inputBox}
                placeholder="Type your argument..."
                placeholderTextColor="#64748B"
                multiline
                value={inputText}
                onChangeText={setInputText}
                editable={!isAISpeaking}
              />
            ) : (
              <View style={styles.voiceSection}>
                <View style={styles.transcriptionPreview}>
                  <Text style={[styles.transcriptionText, !inputText && { color: '#64748B', fontStyle: 'italic' }]}>
                    {inputText || (isRecording ? "Listening..." : "Your speech will appear here...")}
                  </Text>
                </View>
                
                <TouchableOpacity
                  style={[styles.recordButton, isRecording && styles.recordButtonActive]}
                  onPress={isRecording ? stopRecording : startRecording}
                  activeOpacity={0.8}
                >
                  {isTranscribing ? <ActivityIndicator color="#FFF" /> : <Mic size={32} color="#FFF" />}
                </TouchableOpacity>
                <Text style={[styles.recordInstruction, (isRecording || isTranscribing) && { color: Colors.light.voiceActive }]}>
                  {isTranscribing ? 'Transcribing your audio...' : isRecording ? 'Recording... Click to stop' : 'Click to start recording your argument'}
                </Text>
                {isRecording && (
                  <Text style={styles.durationText}>
                    {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}
                  </Text>
                )}
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.submitButton, (!inputText.trim() || isAISpeaking) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={!inputText.trim() || isAISpeaking}
          >
            <Send size={16} color="#FFF" />
            <Text style={styles.submitButtonText}>Submit Argument</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.finalSubmitButton, (session.entries.length === 0 || isFinalAnalyzing) && styles.submitButtonDisabled]}
            onPress={handleFinalSubmit}
            disabled={session.entries.length === 0 || isFinalAnalyzing}
          >
            {isFinalAnalyzing ? <ActivityIndicator color="#FFF" /> : <Activity size={16} color="#FFF" />}
            <Text style={styles.submitButtonText}>Finish Session & Get Full GD Report</Text>
          </TouchableOpacity>

          {finalAnalysis && (
            <View style={styles.finalAnalysisContainer}>
              <View style={styles.finalAnalysisHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Sparkles size={20} color="#8B5CF6" />
                  <Text style={styles.finalAnalysisTitle}>Unified Session Report</Text>
                </View>
              </View>
              {renderCleanReport(finalAnalysis)}
            </View>
          )}
        </View>

        {practiceMode === 'ai' && (
          <View style={styles.participantsSection}>
            <Text style={styles.sectionLabel}>AI Group Members</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.participantsList}>
              {AI_PARTICIPANTS.map(p => (
                <View key={p.id} style={styles.participantItem}>
                  <View style={[styles.participantAvatar, { borderColor: currentSpeakerName === p.name ? p.avatarColor : 'rgba(255,255,255,0.1)', backgroundColor: p.avatarColor + '20' }]}>
                    <Text style={[styles.avatarText, { color: p.avatarColor }]}>{p.name[0]}</Text>
                  </View>
                  <Text style={styles.participantName}>{p.name}</Text>
                  <Text style={styles.participantRole}>{p.personality.split(' ')[0]}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.entriesList}>
          <Text style={styles.sectionLabel}>Discussion Transcript</Text>
          {session.entries.map(entry => (
            <EntryCard key={entry.id} entry={entry} sessionId={session.id} onDelete={deleteEntry} />
          ))}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollContent: {
    paddingTop: 100,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  headerBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 16,
    marginTop: 8,
  },
  topSection: {
    marginBottom: 24,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
  },
  badgeEmoji: {
    fontSize: 14,
    marginRight: 6,
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  sessionTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 8,
  },
  topicBanner: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#38BDF8',
  },
  topicBannerLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38BDF8',
    textTransform: 'uppercase',
  },
  topicBannerText: {
    fontSize: 14,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  inputSection: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
  },
  inputHeader: {
    marginBottom: 16,
  },
  inputModeRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 8,
  },
  modeTabActive: {
    backgroundColor: '#334155',
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  modeTabTextActive: {
    color: '#FFF',
  },
  modeTabVoiceActive: {
    color: '#F43F5E',
  },
  inputBox: {
    minHeight: 100,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    color: '#FFF',
    fontSize: 15,
    textAlignVertical: 'top',
  },
  voiceSection: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  recordButtonActive: {
    backgroundColor: '#F43F5E',
    transform: [{ scale: 1.1 }],
  },
  recordInstruction: {
    color: '#94A3B8',
    fontSize: 13,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#38BDF8',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  finalSubmitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 12,
    gap: 8,
  },
  finalAnalysisContainer: {
    marginTop: 20,
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  finalAnalysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  finalAnalysisTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
  },
  finalAnalysisText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 22,
  },
  participantsSection: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  participantsList: {
    gap: 16,
  },
  participantItem: {
    alignItems: 'center',
    width: 70,
  },
  participantAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 6,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  participantName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  participantRole: {
    color: '#64748B',
    fontSize: 9,
  },
  entriesList: {
    gap: 16,
  },
  entryCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  entryTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  aiBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
  },
  entryTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  entryTime: {
    fontSize: 11,
    color: '#64748B',
  },
  inputModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  voiceBadge: {
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
  },
  textBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  inputModeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  voiceBadgeText: {
    color: '#F43F5E',
  },
  textBadgeText: {
    color: '#38BDF8',
  },
  entryWordCount: {
    fontSize: 11,
    color: '#64748B',
  },
  entryDeleteBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(232, 86, 74, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  entryText: {
    fontSize: 15,
    color: '#E2E8F0',
    lineHeight: 22,
    marginBottom: 12,
  },
  analysisToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  analysisToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  analysisBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  pulseSection: {
    marginBottom: 12,
  },
  pulseTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFF',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  pulseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 10,
  },
  pulseLabel: {
    width: 80,
    fontSize: 11,
    color: '#94A3B8',
  },
  pulseBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: '#0F172A',
    borderRadius: 2,
  },
  pulseBar: {
    height: '100%',
    borderRadius: 2,
  },
  pulseValue: {
    width: 30,
    fontSize: 11,
    color: '#FFF',
    textAlign: 'right',
  },
  analysisText: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 20,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#FFF',
    fontSize: 16,
  },
  durationText: {
    color: '#F43F5E',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 8,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  inputContainer: {
    marginBottom: 16,
  },
  transcriptionPreview: {
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    minHeight: 80,
    justifyContent: 'center',
  },
  transcriptionText: {
    color: '#F8FAFC',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  downloadButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  reportHeading2: {
    fontSize: 18,
    fontWeight: '800',
    color: '#38BDF8',
    marginTop: 16,
    marginBottom: 8,
  },
  reportHeading3: {
    fontSize: 15,
    fontWeight: '700',
    color: '#8B5CF6',
    marginTop: 12,
    marginBottom: 6,
  },
  reportParagraph: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 22,
    flex: 1,
  },
  reportBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
    paddingRight: 10,
  },
  reportBullet: {
    color: '#38BDF8',
    marginRight: 8,
    fontSize: 14,
    marginTop: 2,
  },
  bottomSpacer: {
    height: 40,
  },
});
