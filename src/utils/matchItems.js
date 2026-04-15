const Item = require("../models/Item");

function tokenize(text) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
}

function getReporterId(record) {
  if (!record?.reporter) {
    return "";
  }

  if (typeof record.reporter === "object" && record.reporter._id) {
    return String(record.reporter._id);
  }

  return String(record.reporter);
}

async function findPotentialMatches(item, limit = 4) {
  const oppositeType = item.type === "lost" ? "found" : "lost";
  const reporterId = getReporterId(item);
  const itemTokens = tokenize(
    [item.title, item.description, item.category, item.location].join(" ")
  );

  const candidates = await Item.find({
    type: oppositeType,
    status: { $in: ["open", "matched"] },
    _id: { $ne: item._id },
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("reporter", "name email phone");

  return candidates
    .map((candidate) => {
      if (getReporterId(candidate) === reporterId) {
        return null;
      }

      const candidateTokens = tokenize(
        [
          candidate.title,
          candidate.description,
          candidate.category,
          candidate.location,
        ].join(" ")
      );

      let score = 0;

      if (candidate.category === item.category) {
        score += 4;
      }

      if (
        item.location &&
        candidate.location &&
        (candidate.location.toLowerCase().includes(item.location.toLowerCase()) ||
          item.location.toLowerCase().includes(candidate.location.toLowerCase()))
      ) {
        score += 3;
      }

      const candidateTokenSet = new Set(candidateTokens);
      const sharedTokenCount = itemTokens.reduce((total, token) => {
        return total + (candidateTokenSet.has(token) ? 1 : 0);
      }, 0);

      score += sharedTokenCount;

      if (score < 3) {
        return null;
      }

      return { candidate, score };
    })
    .filter(Boolean)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

module.exports = {
  findPotentialMatches,
};
