export const getStoredCardEmoji = (cardId: string): string => {
  try {
    return localStorage.getItem(`card_emoji_${cardId}`) || "💳";
  } catch {
    return "💳";
  }
};

export const setStoredCardEmoji = (cardId: string, emoji: string) => {
  try {
    localStorage.setItem(`card_emoji_${cardId}`, emoji);
  } catch {}
};

export const getCardEmoji = (card: { id?: string; icone?: string | null }): string => {
  if (card.icone && card.icone.trim() !== "") {
    return card.icone;
  }
  if (card.id) {
    const stored = getStoredCardEmoji(card.id);
    if (stored && stored !== "💳") {
      return stored;
    }
  }
  return card.icone || "💳";
};
