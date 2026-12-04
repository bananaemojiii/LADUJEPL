// Distance from the user's location to stations, plus Google Maps links.
// Straight-line distance (haversine) × a road factor gives a quick estimate with no API key;
// "Trasa" opens Google Maps for the exact route and live traffic.
//
// For exact driving distance on the page itself, the Google Maps Distance Matrix / Routes API
// can be added later (needs a Google Cloud API key with billing).

window.LadujeGeo = (function () {
  const ROAD_FACTOR = 1.3;   // roads are ~30% longer than a straight line on average
  const AVG_SPEED_KMH = 55;  // mixed city + regional roads

  function haversineKm(a, b) {
    const R = 6371, rad = x => (x * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function estimate(from, to) {
    const straight = haversineKm(from, to);
    const road = straight * ROAD_FACTOR;
    return { straightKm: straight, roadKm: road, minutes: Math.max(1, Math.round((road / AVG_SPEED_KMH) * 60)) };
  }

  function format(e) {
    const km = e.roadKm < 10 ? e.roadKm.toFixed(1) : Math.round(e.roadKm);
    const t = e.minutes < 60 ? `${e.minutes} min` : `${Math.floor(e.minutes / 60)} h ${e.minutes % 60} min`;
    return `~${km} km · ~${t}`;
  }

  function directionsUrl(to, from) {
    const p = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: "driving" });
    if (from) p.set("origin", `${from.lat},${from.lng}`);
    return `https://www.google.com/maps/dir/?${p}`;
  }

  function placeUrl(s) {
    return `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`;
  }

  function locate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Twoja przeglądarka nie udostępnia lokalizacji."));
      navigator.geolocation.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        err => reject(new Error(err.code === 1 ? "Brak zgody na lokalizację. Włącz ją w przeglądarce." : "Nie udało się ustalić lokalizacji.")),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  return { haversineKm, estimate, format, directionsUrl, placeUrl, locate };
})();
