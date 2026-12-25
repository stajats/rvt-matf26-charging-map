
const API_URL = "http://2f48d3b8.execute-api.localhost:4566";
const SERBIA_CENTER = [44.0165, 21.0059];

const status = document.querySelector("#status");
const townInput = document.querySelector("#town");

const map = L.map("map").setView(SERBIA_CENTER, 7);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

const markers = L.layerGroup().addTo(map);

const popupFor = (charger) => {
    const container = document.createElement("div");

    const title = document.createElement("strong");
    title.textContent = charger.title || "N/A";
    container.appendChild(title);

    const fields = [
        ["Adresa", charger.addressLine1],
        ["Grad", charger.town],
        ["Poštanski broj", charger.postcode],
        ["Broj priključaka", charger.numberOfPoints],
        ["Verifikovan", charger.isRecentlyVerified === true
            ? "Da"
            : charger.isRecentlyVerified === false
                ? "Ne"
                : "N/A"],
        ["ID", charger.id],
    ];

    for (const [label, value] of fields) {
        const paragraph = document.createElement("p");
        paragraph.textContent = `${label}: ${value ?? "N/A"}`;
        container.appendChild(paragraph);
    }

    return container;
};

const showChargers = (data) => {
    markers.clearLayers();

    const chargers = data.chargers || [];
    const bounds = [];

    let displayed = 0;

    for (const charger of chargers) {
        const latitude = Number(charger.latitude);
        const longitude = Number(charger.longitude);

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            continue;
        }

        const marker = L.marker([latitude, longitude]);

        marker.bindPopup(popupFor(charger));
        marker.addTo(markers);

        bounds.push([latitude, longitude]);
        displayed++;
    }

    if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
    }

    status.textContent = `Prikazano ${displayed} punjača`;
};

const loadChargers = async (town) => {
    if (!town.trim()) {
        throw new Error("Unesite naziv grada");
    }

    status.textContent = "Učitavanje punjača...";

    const url = `${API_URL.replace(/\/+$/, "")}/chargers?town=${encodeURIComponent(town)}`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`API greška: HTTP ${response.status}`);
    }

    const data = await response.json();
    showChargers(data);
};

document.querySelector("#search").addEventListener("submit", (event) => {
    event.preventDefault();

    loadChargers(townInput.value).catch((error) => {
        console.error(error);
        status.textContent = `Greška: ${error.message}`;
    });
});

loadChargers(townInput.value).catch((error) => {
    console.error(error);
    status.textContent = `Greška: ${error.message}`;
});
