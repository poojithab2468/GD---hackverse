export type InputMode = 'voice' | 'text' | 'camera';

export type SessionCategory = 'current_affairs' | 'technical' | 'hr' | 'random';

export const CATEGORY_CONFIG: Record<SessionCategory, { label: string; emoji: string; color: string }> = {
    current_affairs: { label: 'Current Affairs', emoji: '🌍', color: '#3B82F6' },
    technical: { label: 'Technical', emoji: '💻', color: '#10B981' },
    hr: { label: 'HR / Behavioral', emoji: '🤝', color: '#8B5CF6' },
    random: { label: 'Random', emoji: '🎲', color: '#F59E0B' },
};

export const GD_TOPICS: Record<SessionCategory, string[]> = {
    current_affairs: [
        'Impact of AI on the Job Market',
        'Climate Change and Global Policies',
        'The Future of Remote Work',
    ],
    technical: [
        'Cloud Computing vs On-Premise',
        'The Role of Blockchain in Modern Tech',
        'Data Privacy in the Internet Age',
    ],
    hr: [
        'How to Handle Conflict in a Team',
        'Leadership vs Management',
        'Importance of Mental Health at Work',
    ],
    random: [
        'Is Social Media a Boon or a Bane?',
        'The Ethics of Autonomous Vehicles',
        'Should space exploration be commercialized?',
    ],
};

export interface PracticeEntry {
    id: string;
    text: string;
    inputMode: InputMode;
    analysis: string | null;
    wordCount: number;
    createdAt: string;

    // Real-time camera metrics
    emotionDistribution?: Record<string, number>;
    eyeContactPercentage?: number;
    postureScore?: number;
    engagementScore?: number;
}

export interface PracticeSession {
    id: string;
    title: string;
    description?: string;
    category: SessionCategory;
    topic: string;
    entries: PracticeEntry[];
    createdAt: string;
    lastPracticedAt: string | null;
}
