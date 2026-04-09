import Colors from '@/constants/colors';
import { useSessions } from '@/context/SessionContext';
import { Award, Brain, Eye, Flame, Smile, Target, Zap } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

const BADGES_CONFIG = [
    { id: 'fluent', title: 'Fluent Speaker', desc: 'Average engagement score > 85', icon: Award, color: '#F59E0B' },
    { id: 'consistent', title: 'Consistent Performer', desc: 'Completed 5 sessions', icon: Target, color: '#10B981' },
    { id: 'confident', title: 'Confident Speaker', desc: 'High AI-estimated emotion confidence', icon: Brain, color: '#8B5CF6' },
    { id: 'focused', title: 'Focused Listener', desc: 'High eye-contact tracking (>80%)', icon: Eye, color: '#3B82F6' },
    { id: 'quick', title: 'Quick Thinker', desc: 'Sustained word count > 100 per response', icon: Zap, color: '#EAB308' },
    { id: 'zen', title: 'Zen Master', desc: 'Maintained strong posture consistently', icon: Smile, color: '#14B8A6' },
    { id: 'streak', title: 'Streak Champion', desc: '3-Day active learning streak 🔥', icon: Flame, color: '#EF4444' }
];

export default function BadgesScreen() {
    const { sessions } = useSessions();

    const unlockedBadges = useMemo(() => {
        const unlocks = new Set<string>();

        let totalEntries = 0;
        let highScores = 0;
        let highEyeContact = 0;
        let perfectPosture = 0;
        let highWordCount = 0;

        // Calculate Streak
        const dates = sessions
            .flatMap(s => s.entries)
            .map(e => new Date(e.createdAt).setHours(0, 0, 0, 0))
            .sort((a, b) => b - a);

        const uniqueDates = [...new Set(dates)];
        let currentStreak = 0;
        const today = new Date().setHours(0, 0, 0, 0);
        const yesterday = today - 86400000;

        if (uniqueDates.length > 0) {
            if (uniqueDates[0] === today || uniqueDates[0] === yesterday) {
                currentStreak = 1;
                let expectedPrevDate = uniqueDates[0] - 86400000;
                for (let i = 1; i < uniqueDates.length; i++) {
                    if (uniqueDates[i] === expectedPrevDate) {
                        currentStreak++;
                        expectedPrevDate -= 86400000;
                    } else {
                        break;
                    }
                }
            }
        }

        if (currentStreak >= 3) unlocks.add('streak');

        sessions.forEach(session => {
            session.entries.forEach(entry => {
                totalEntries++;

                if (entry.eyeContactPercentage && entry.eyeContactPercentage > 80) highEyeContact++;
                if (entry.postureScore && entry.postureScore > 80) perfectPosture++;
                if (entry.wordCount > 100) highWordCount++;

                const finalScore = Math.round(((entry.engagementScore || 50) + (entry.postureScore || 70) + (entry.eyeContactPercentage || 60)) / 3);
                if (finalScore > 85) highScores++;
            });
        });

        if (totalEntries >= 5) unlocks.add('consistent');
        if (highScores > 0) unlocks.add('fluent');
        if (highEyeContact > 0) unlocks.add('focused');
        if (perfectPosture > 0) unlocks.add('zen');
        if (highWordCount > 0) unlocks.add('quick');
        if (totalEntries > 0) unlocks.add('confident');

        return unlocks;
    }, [sessions]);

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <Text style={styles.pageTitle}>Badges &</Text>
            <Text style={[styles.pageTitle, { color: Colors.light.tint }]}>Achievements</Text>
            <Text style={styles.pageSubtitle}>Complete GD sessions and use the AI Camera to unlock these awards!</Text>

            <View style={styles.grid}>
                {BADGES_CONFIG.map((badge, index) => {
                    const isUnlocked = unlockedBadges.has(badge.id);
                    const Icon = badge.icon;

                    return (
                        <View key={badge.id} style={[styles.badgeCard, !isUnlocked && styles.lockedCard]}>
                            <View style={[styles.iconWrap, {
                                backgroundColor: isUnlocked ? badge.color + '20' : 'rgba(255,255,255,0.05)',
                                shadowColor: isUnlocked ? badge.color : 'transparent',
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.5,
                                shadowRadius: 10,
                                elevation: 5
                            }]}>
                                <Icon size={28} color={isUnlocked ? badge.color : '#475569'} />
                            </View>
                            <Text style={[styles.badgeTitle, !isUnlocked && styles.lockedText]}>{badge.title}</Text>
                            <Text style={styles.badgeDesc}>{badge.desc}</Text>
                            {isUnlocked && (
                                <View style={[styles.unlockedTag, { borderColor: badge.color + '40' }]}>
                                    <Text style={[styles.unlockedTagText, { color: badge.color }]}>Unlocked</Text>
                                    <Award size={10} color={badge.color} style={{ marginLeft: 2 }} />
                                </View>
                            )}
                        </View>
                    );
                })}
            </View>
            <View style={styles.bottomSpacer} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F172A' },
    content: { paddingHorizontal: 20, paddingTop: 60 },
    pageTitle: { fontSize: 32, fontWeight: '800', color: '#F8FAFC', lineHeight: 36 },
    pageSubtitle: { fontSize: 14, color: '#94A3B8', marginVertical: 12, marginBottom: 24, lineHeight: 20 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    badgeCard: { width: '48%', backgroundColor: '#1E293B', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', alignItems: 'center' },
    lockedCard: { backgroundColor: 'rgba(30, 41, 59, 0.5)', borderColor: 'rgba(255, 255, 255, 0.02)', opacity: 0.6 },
    iconWrap: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
    badgeTitle: { fontSize: 14, fontWeight: '700', color: '#F8FAFC', textAlign: 'center', marginBottom: 4 },
    lockedText: { color: '#64748B' },
    badgeDesc: { fontSize: 11, color: '#94A3B8', textAlign: 'center', lineHeight: 15, marginBottom: 10 },
    unlockedTag: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.03)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)', position: 'absolute', bottom: 10 },
    unlockedTagText: { fontSize: 9, fontWeight: '700', color: '#F8FAFC' },
    bottomSpacer: { height: 40 }
});
