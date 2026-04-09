import Colors from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useSessions } from '@/context/SessionContext';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Award, BarChart3, Flame, LogOut, Settings, Share2, Target, Trophy, User } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function ProfileScreen() {
    const { sessions } = useSessions();
    const { user, logout } = useAuth();
    const userName = user?.name || 'Fluent Learner';
    const userEmail = user?.email || 'learner@fluentedge.ai';

    const stats = useMemo(() => {
        let totalSessions = sessions.length;
        let totalScore = 0;
        let maxScore = 0;
        let analyzedEntries = 0;

        // Calculate Streak
        const dates = sessions
            .flatMap(s => s.entries)
            .map(e => new Date(e.createdAt).setHours(0, 0, 0, 0))
            .sort((a, b) => b - a);

        // Unique dates descending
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

        sessions.forEach(session => {
            session.entries.forEach(entry => {
                if (entry.analysis) {
                    analyzedEntries++;
                    const engagement = entry.engagementScore || 50;
                    const posture = entry.postureScore || 70;
                    const eye = entry.eyeContactPercentage || 60;

                    let aiScore = 75;
                    if (entry.analysis.includes("Excellent") || entry.analysis.includes("Great")) aiScore = 90;
                    else if (entry.analysis.includes("Good") || entry.analysis.includes("Solid")) aiScore = 80;

                    const finalScore = Math.round((engagement + posture + eye + aiScore) / 4);

                    totalScore += finalScore;
                    if (finalScore > maxScore) maxScore = finalScore;
                }
            });
        });

        const averageScore = analyzedEntries > 0 ? Math.round(totalScore / analyzedEntries) : 0;

        let rank = 'Beginner';
        if (averageScore > 85) rank = 'Expert';
        else if (averageScore > 70) rank = 'Intermediate';

        // Weekly Activity (Current Week: Sun - Sat)
        const weeklyData = [];
        const now = new Date();
        const currentDayIndex = now.getDay(); // 0 (Sun) to 6 (Sat)

        for (let i = 0; i < 7; i++) {
            const date = new Date(now);
            date.setDate(now.getDate() - (currentDayIndex - i));
            date.setHours(0, 0, 0, 0);

            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0);
            const count = sessions.filter(s =>
                s.entries.some(e => new Date(e.createdAt).setHours(0, 0, 0, 0) === date.getTime())
            ).length;

            weeklyData.push({ day: dayName, count, isToday: i === currentDayIndex });
        }

        return { totalSessions, averageScore, maxScore, currentStreak, rank, analyzedEntries, weeklyData };
    }, [sessions]);

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <Text style={styles.pageTitle}>Profile</Text>
                <TouchableOpacity style={styles.settingsBtn} onPress={() => router.push('/settings' as never)}>
                    <Settings size={22} color={Colors.light.text} />
                </TouchableOpacity>
            </View>

            {/* User Info Card */}
            <View style={styles.userCard}>
                <View style={styles.avatarContainer}>
                    <User size={40} color={Colors.light.tint} />
                </View>
                <View style={styles.userInfo}>
                    <Text style={styles.userName}>{userName}</Text>
                    <Text style={styles.userEmail}>{userEmail}</Text>
                    <View style={styles.rankBadge}>
                        <Award size={12} color="#FFF" style={{ marginRight: 4 }} />
                        <Text style={styles.rankText}>{stats.rank}</Text>
                    </View>
                </View>
            </View>

            {/* Performance Summary */}
            <Text style={styles.sectionTitle}>Performance Summary</Text>

            <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                    <Target size={24} color={Colors.light.tint} />
                    <Text style={styles.statValue}>{stats.totalSessions}</Text>
                    <Text style={styles.statLabel}>Total Sessions</Text>
                </View>

                <View style={styles.statCard}>
                    <Flame size={24} color="#F59E0B" />
                    <Text style={styles.statValue}>{stats.currentStreak}</Text>
                    <Text style={styles.statLabel}>Day Streak</Text>
                </View>

                <View style={styles.statCard}>
                    <BarChart3 size={24} color={Colors.light.success} />
                    <Text style={styles.statValue}>{stats.averageScore}</Text>
                    <Text style={styles.statLabel}>Avg Score</Text>
                </View>

                <View style={styles.statCard}>
                    <Trophy size={24} color="#8B5CF6" />
                    <Text style={styles.statValue}>{stats.maxScore}</Text>
                    <Text style={styles.statLabel}>Best Score</Text>
                </View>
            </View>

            {/* Weekly Activity Chart */}
            <Text style={styles.sectionTitle}>Weekly Activity</Text>
            <View style={styles.chartCard}>
                <View style={styles.chartContainer}>
                    {stats.weeklyData.map((data, index) => {
                        const maxCount = Math.max(...stats.weeklyData.map(d => d.count), 1);
                        const height = (data.count / maxCount) * 80 + 5;
                        return (
                            <View key={index} style={styles.barWrapper}>
                                <View style={[styles.barSlot, data.isToday && styles.todaySlot]}>
                                    <View style={[
                                        styles.bar,
                                        {
                                            height: `${(data.count / maxCount) * 100}%`,
                                            backgroundColor: data.count > 0 ? (data.isToday ? '#EC4899' : '#6366F1') : 'transparent',
                                            shadowColor: data.count > 0 ? (data.isToday ? '#EC4899' : '#6366F1') : 'transparent',
                                            shadowOffset: { width: 0, height: 0 },
                                            shadowOpacity: 0.8,
                                            shadowRadius: 10,
                                            elevation: 8,
                                        }
                                    ]} />
                                </View>
                                <Text style={[styles.barLabel, data.isToday && styles.todayLabel]}>{data.day}</Text>
                            </View>
                        );
                    })}
                </View>
                <View style={styles.chartFooter}>
                    <Text style={styles.chartFooterText}>Total sessions this week: {stats.weeklyData.reduce((a, b) => a + b.count, 0)}</Text>
                </View>
            </View>

            {/* Actions */}
            <View style={styles.actionsMenu}>
                <TouchableOpacity style={styles.actionButton} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                    <View style={[styles.actionIcon, { backgroundColor: Colors.light.tintLight }]}>
                        <Share2 size={20} color={Colors.light.tint} />
                    </View>
                    <Text style={styles.actionText}>Share My Scorecard</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    await logout();
                    router.replace('/login' as never);
                }}>
                    <View style={[styles.actionIcon, { backgroundColor: '#FFEBEB' }]}>
                        <LogOut size={20} color="#D32F2F" />
                    </View>
                    <Text style={[styles.actionText, { color: '#D32F2F' }]}>Log Out</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.bottomSpacer} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F172A' },
    content: { paddingHorizontal: 20, paddingTop: 60 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    pageTitle: { fontSize: 32, fontWeight: '800', color: '#F8FAFC' },
    settingsBtn: { padding: 8, backgroundColor: '#1E293B', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)' },
    userCard: { flexDirection: 'row', backgroundColor: '#1E293B', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', marginBottom: 30, alignItems: 'center' },
    avatarContainer: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(99, 102, 241, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    userInfo: { flex: 1 },
    userName: { fontSize: 20, fontWeight: '700', color: '#F8FAFC', marginBottom: 4 },
    userEmail: { fontSize: 13, color: '#94A3B8', marginBottom: 8 },
    rankBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#6366F1', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    rankText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#F8FAFC', marginBottom: 14 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 30 },
    statCard: { width: '48%', backgroundColor: '#1E293B', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', alignItems: 'center' },
    statValue: { fontSize: 24, fontWeight: '800', color: '#F8FAFC', marginVertical: 6 },
    statLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },
    actionsMenu: { gap: 12 },
    actionButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)' },
    actionIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    actionText: { fontSize: 15, fontWeight: '600', color: '#F8FAFC' },
    chartCard: {
        backgroundColor: '#1E293B',
        padding: 20,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        marginBottom: 30,
    },
    chartContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        height: 100,
        marginBottom: 15,
        paddingHorizontal: 10,
    },
    barWrapper: {
        alignItems: 'center',
        gap: 0,
    },
    barSlot: {
        width: 22,
        height: 100,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 6,
        justifyContent: 'flex-end',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    bar: {
        width: '100%',
        borderRadius: 4,
    },
    barLabel: {
        fontSize: 11,
        fontWeight: '700',
        color: '#94A3B8',
        marginTop: 10,
    },
    todaySlot: {
        borderColor: '#EC4899',
        backgroundColor: 'rgba(236, 72, 153, 0.1)',
        borderWidth: 1.5,
    },
    todayLabel: {
        color: '#EC4899',
        fontWeight: '800',
    },
    chartFooter: {
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.05)',
        paddingTop: 12,
        alignItems: 'center',
    },
    chartFooterText: {
        fontSize: 12,
        color: '#94A3B8',
        fontWeight: '500',
    },
    bottomSpacer: { height: 40 }
});
