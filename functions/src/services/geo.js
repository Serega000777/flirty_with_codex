const { geohashQueryBounds, distanceBetween } = require("geofire-common");

function toKm(a, b) {
  return distanceBetween([a.latitude, a.longitude], [b.latitude, b.longitude]) * 6371;
}

function buildGeoBounds(center, radiusInM) {
  return geohashQueryBounds([center.latitude, center.longitude], radiusInM);
}

module.exports = { toKm, buildGeoBounds };
