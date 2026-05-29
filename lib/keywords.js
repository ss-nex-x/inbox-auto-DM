// ─── Keyword Matching Logic ───────────────────────────────────────────────────

/**
 * Find the first campaign whose keyword matches a comment
 * @param {string} commentText   - The Instagram comment text
 * @param {Array}  campaigns     - Array of { id, keyword, replyMessage, active }
 * @returns {Object|null}        - Matched campaign or null
 */
export function matchKeyword(commentText, campaigns) {
  if (!commentText || !campaigns?.length) return null;

  const lowerComment = commentText.toLowerCase().trim();

  for (const campaign of campaigns) {
    if (!campaign.active) continue;

    const keyword = campaign.keyword?.toLowerCase().trim();
    if (!keyword) continue;

    // Support multi-keyword: comma-separated e.g. "guide, link, dm me"
    const keywords = keyword.split(",").map((k) => k.trim());
    const matched = keywords.some((kw) => lowerComment.includes(kw));

    if (matched) return campaign;
  }

  return null;
}
