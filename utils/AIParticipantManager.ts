/**
 * AIParticipantManager Utility
 * Defines personalities and manages AI participants for the GD simulation.
 */

export type PersonalityType = 'Analytical' | 'Aggressive' | 'Supportive' | 'Creative';

export interface AIParticipant {
    id: string;
    name: string;
    personality: PersonalityType;
    avatarColor: string;
    voiceConfig: {
        rate: number;
        pitch: number;
    };
}

export const AI_PARTICIPANTS: AIParticipant[] = [
    {
        id: 'ai_1',
        name: 'Dr. Aris',
        personality: 'Analytical',
        avatarColor: '#3B82F6', // Blue
        voiceConfig: { rate: 0.95, pitch: 1.0 }
    },
    {
        id: 'ai_2',
        name: 'Sarah',
        personality: 'Supportive',
        avatarColor: '#10B981', // Green
        voiceConfig: { rate: 1.05, pitch: 1.1 }
    },
    {
        id: 'ai_3',
        name: 'Vikram',
        personality: 'Aggressive',
        avatarColor: '#EF4444', // Red
        voiceConfig: { rate: 1.1, pitch: 0.9 }
    },
    {
        id: 'ai_4',
        name: 'Maya',
        personality: 'Creative',
        avatarColor: '#F59E0B', // Orange
        voiceConfig: { rate: 1.0, pitch: 1.2 }
    }
];

/**
 * Picks a random participant who isn't the last one to speak (if provided)
 */
export const getNextAISpeaker = (lastSpeakerId?: string): AIParticipant => {
    const candidates = lastSpeakerId
        ? AI_PARTICIPANTS.filter(p => p.id !== lastSpeakerId)
        : AI_PARTICIPANTS;

    return candidates[Math.floor(Math.random() * candidates.length)];
};

/**
 * Gets a prompt prefix based on personality
 */
export const getPersonalityPrompt = (personality: PersonalityType): string => {
    switch (personality) {
        case 'Analytical':
            return "You are an analytical participant. Use data-driven logic, ask for evidence, and focus on structured reasoning.";
        case 'Aggressive':
            return "You are a competitive participant. Challenge the user's points directly, point out flaws in their logic, and be assertive.";
        case 'Supportive':
            return "You are a collaborative participant. Agree with valid points, build upon what the user said, and encourage others.";
        case 'Creative':
            return "You are an out-of-the-box thinker. Offer unconventional perspectives, use metaphors, and look at the bigger picture.";
        default:
            return "";
    }
};
