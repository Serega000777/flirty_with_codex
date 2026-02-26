const { buildGeoBounds, toKm } = require("./geo");

function applyProfileFilters(candidate, filters) {
  const { ageMin, ageMax, gender } = filters;
  if (typeof ageMin === "number" && candidate.age < ageMin) return false;
  if (typeof ageMax === "number" && candidate.age > ageMax) return false;
  if (gender && gender !== "any" && candidate.gender !== gender) return false;
  return true;
}

async function findCandidates({ db, uid, userGeo, radiusKm, filters }) {
  const radiusM = radiusKm * 1000;
  const bounds = buildGeoBounds(userGeo, radiusM);
  const viewedRef = db.collection("users").doc(uid).collection("viewed");
  const viewedSnap = await viewedRef.get();
  const viewed = new Set(viewedSnap.docs.map((d) => d.id));
  const blockedSnap = await db.collection("users").doc(uid).collection("blocked").get();
  const blocked = new Set(blockedSnap.docs.map((d) => d.id));

  const seen = new Set();
  const candidates = [];

  for (const bound of bounds) {
    const q = db
      .collection("users")
      .orderBy("geoHash")
      .startAt(bound[0])
      .endAt(bound[1])
      .limit(80);

    const snap = await q.get();
    for (const doc of snap.docs) {
      if (doc.id === uid || seen.has(doc.id) || viewed.has(doc.id) || blocked.has(doc.id)) continue;
      const data = doc.data();
      if (!data.geo) continue;
      if (!applyProfileFilters(data, filters)) continue;

      const distanceKm = toKm(userGeo, data.geo);
      if (distanceKm > radiusKm) continue;

      seen.add(doc.id);
      candidates.push({ id: doc.id, ...data, distanceKm });
    }
  }

  candidates.sort((a, b) => a.distanceKm - b.distanceKm);
  return candidates.slice(0, 40);
}

module.exports = { findCandidates };
