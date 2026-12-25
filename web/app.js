
const API_URL = "http://2f48d3b8.execute-api.localhost:4566";
const SERBIA_CENTER = [44.0165, 21.0059];

const details = document.querySelector("#details");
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


const showDetails = (charger) => {
    details.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = charger.title || "N/A";
    details.appendChild(heading);

    const addField = (label, value) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = `${label}: ${value ?? "N/A"}`;
        details.appendChild(paragraph);
    };

    addField("Grad", charger.town || charger.town_normalized);
    addField("Adresa", charger.addressLine1);
    addField("Poštanski broj", charger.postcode);
    addField("Broj punjačkih mesta", charger.numberOfPoints);
    addField("Verifikovan", charger.isRecentlyVerified ? "Da" : "Ne");
    addField("Poslednja verifikacija", charger.dateLastVerified);
    addField("Cena", charger.usageCost);
    addField("ID", charger.id);
    
    if (charger.connections?.length > 0) {
        const connectionsHeading = document.createElement("h3");
        connectionsHeading.textContent = "Priključci";
        details.appendChild(connectionsHeading);

        for (const [index, connection] of charger.connections.entries()) {
            const connectionHeading = document.createElement("h4");
            connectionHeading.textContent = `Priključak ${index + 1}`;
            details.appendChild(connectionHeading);

            addField("Snaga", connection.powerKW != null
                ? `${connection.powerKW} kW`
                : "N/A");

            addField("Napon", connection.voltage != null
                ? `${connection.voltage} V`
                : "N/A");

            addField("Struja", connection.amps != null
                ? `${connection.amps} A`
                : "N/A");

            addField("Količina", connection.quantity);
            addField("Tip ID", connection.connectionTypeID);
        }
    }
};


const createMarker = (charger) => {
    const color = charger.isRecentlyVerified ? "#2e9d50" : "#e69b32";

    return L.circleMarker(
        [Number(charger.latitude), Number(charger.longitude)],
        {
            radius: 8,
            color: color,
            fillColor: color,
            fillOpacity: 0.8,
            weight: 2,
        }
    );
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

        const marker = createMarker(charger);
        marker.on("click", () => showDetails(charger));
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
