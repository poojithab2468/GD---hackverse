import { generateText } from '@rork-ai/toolkit-sdk';
import { AIParticipant, getPersonalityPrompt } from './AIParticipantManager';

/**
 * AIResponseGenerator Utility
 * Generates context-aware counter-answers for GD simulation.
 */

export interface GDContext {
    topic: string;
    category: string;
    transcript: { text: string; sender: string }[];
}

export const generateAIResponse = async (
    participant: AIParticipant,
    context: GDContext
): Promise<string> => {
    const personalityPrompt = getPersonalityPrompt(participant.personality);
    const recentTranscript = context.transcript.slice(-5).map(t => `${t.sender}: ${t.text}`).join('\n');

    const prompt = `
        ${personalityPrompt}
        Current GD Topic: "${context.topic}" (Category: ${context.category})
        
        Recent Conversation:
        ${recentTranscript}
        
        Your Task:
        As ${participant.name}, respond to the last statement made. 
        Keep your response brief (1-3 sentences), conversational, and true to your ${participant.personality} personality.
        Speak as if you are in a real group discussion.
        Do not use prefixes like "${participant.name}:" or "I think". Just say the words.
    `;

    try {
        const response = await generateText(prompt);
        return response.trim();
    } catch (error) {
        console.error("AI Response Generation Error:", error);
        return "That's an interesting point. I'd like to hear more about your perspective on that.";
    }
};
