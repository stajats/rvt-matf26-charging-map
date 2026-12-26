const API_URL = "http://2f48d3b8.execute-api.localhost:4566";
const SERBIA_CENTER = [44.0165, 21.0059];

const details = document.querySelector("#details");
const status = document.querySelector("#status");
const townInput = document.querySelector("#town");

let loadedChargers = [];
let currentTown = townInput.value;

const map = L.map("map").setView(SERBIA_CENTER, 7);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

const markers = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    maxClusterRadius: 50,
});

map.addLayer(markers);
const applyFilters = () => {
    const verifiedOnly = document.querySelector("#verified-only").checked;
    const minPoints = Number(document.querySelector("#min-points").value);

    const filteredChargers = loadedChargers.filter((charger) => {
        if (verifiedOnly && !charger.isRecentlyVerified) {
            return false;
        }

        if ((charger.numberOfPoints || 0) < minPoints) {
            return false;
        }

        return true;
    });

    showChargers({ chargers: filteredChargers });
};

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
    const color = charger.isRecentlyVerified ? "verified" : "unverified";

    return L.marker(
        [Number(charger.latitude), Number(charger.longitude)],
        {
            icon: L.divIcon({
                className: "charger-div-icon",
                html: `<span class="charger-marker ${color}"></span>`,
                iconSize: [18, 18],
                iconAnchor: [9, 9],
            }),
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

const loadChargers = async (town = "") => {
    currentTown = town.trim();
    status.textContent = "Učitavanje punjača...";

    const query = currentTown
        ? `?town=${encodeURIComponent(currentTown)}`
        : "";

    const url = `${API_URL.replace(/\/+$/, "")}/chargers${query}`;
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`API greška: HTTP ${response.status}`);
    }

    const data = await response.json();
    loadedChargers = data.chargers || [];
    applyFilters();
};

document.querySelector("#search").addEventListener("submit", (event) => {
    event.preventDefault();

    loadChargers(townInput.value).catch((error) => {
        console.error(error);
        status.textContent = `Greška: ${error.message}`;
    });
});

document.querySelector("#all-chargers").addEventListener("click", () => {
    townInput.value = "";
    loadChargers("").catch((error) => {
        console.error(error);
        status.textContent = `Greška: ${error.message}`;
    });
});

document.querySelector("#refresh").addEventListener("click", () => {
    loadChargers(currentTown).catch((error) => {
        console.error(error);
        status.textContent = `Greška: ${error.message}`;
    });
});

document.querySelector("#verified-only").addEventListener("change", applyFilters);
document.querySelector("#min-points").addEventListener("input", applyFilters);

loadChargers(townInput.value).catch((error) => {
    console.error(error);
    status.textContent = `Greška: ${error.message}`;
});

const syncButton = document.querySelector("#sync");

syncButton.addEventListener("click", async () => {
    syncButton.disabled = true;
    status.textContent = "Preuzimanje najnovijih podataka sa Open Charge Map...";

    try {
        const response = await fetch(`${API_URL}/sync`, {
            method: "POST",
        });

        if (!response.ok) {
            throw new Error(`API greška: HTTP ${response.status}`);
        }

        const result = await response.json();

        await loadChargers(currentTown);

        status.textContent =
            `Sinhronizacija završena. Ažurirano: ${result.count}, obrisano: ${result.deleted}.`;
    } catch (error) {
        console.error(error);
        status.textContent = `Greška pri sinhronizaciji: ${error.message}`;
    } finally {
        syncButton.disabled = false;
    }
});