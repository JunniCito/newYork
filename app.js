/**
 * APP.JS - LÓGICA CORE DE NYC SURVIVAL GUIDE
 */

const CONFIG = {
    HOTEL: "38-59 12th St, Long Island City, NY 11101",
    AEROPUERTO: "JFK Airport, Queens, NY",
    STORAGE_KEY: "RutaGuardadaNYC"
};

// 1. INICIALIZACIÓN
function iniciarApp() {
    activarAutocompletado();
    configurarBotones();
    verificarModoOffline();
}

function configurarBotones() {
    document.getElementById('btn-buscar').addEventListener('click', procesarFormulario);
    document.getElementById('btn-gps').addEventListener('click', localizarDispositivo);
    
    document.getElementById('btn-hotel').addEventListener('click', () => setDestinoRapido(CONFIG.HOTEL));
    document.getElementById('btn-jfk').addEventListener('click', () => setDestinoRapido(CONFIG.AEROPUERTO));
}

function setDestinoRapido(direccion) {
    document.getElementById('destino').value = direccion;
    if(document.getElementById('origen').value.trim() !== '') {
        procesarFormulario();
    }
}

// 2. SERVICIOS DE UBICACIÓN
function activarAutocompletado() {
    const restricciones = {
        componentRestrictions: { country: "us" },
        bounds: new google.maps.LatLngBounds(
            new google.maps.LatLng(40.477, -74.259),
            new google.maps.LatLng(40.917, -73.700)
        )
    };
    new google.maps.places.Autocomplete(document.getElementById('origen'), restricciones);
    new google.maps.places.Autocomplete(document.getElementById('destino'), restricciones);
}

function localizarDispositivo() {
    const btn = document.getElementById('btn-gps');
    const input = document.getElementById('origen');
    const tablero = document.getElementById('tablero-ruta');

    if (!navigator.geolocation) return alert("Tu navegador no soporta GPS.");

    btn.innerText = "⏳";
    tablero.innerHTML = `<div class="status-msg">Buscando satélites... 🛰️</div>`;

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            input.value = `${pos.coords.latitude},${pos.coords.longitude}`;
            btn.innerText = "✅";
            tablero.innerHTML = `<div class="status-msg">¡Ubicación lista! Escribe a dónde vas.</div>`;
            setTimeout(() => btn.innerText = "📍", 2000);
        },
        (error) => {
            console.warn("Error GPS:", error);
            alert("No pudimos acceder al GPS. Escribe tu origen manualmente.");
            btn.innerText = "📍";
            verificarModoOffline();
        },
        { enableHighAccuracy: true, timeout: 5000 }
    );
}

// 3. MOTOR DE RUTAS (API)
function procesarFormulario() {
    const origen = document.getElementById('origen').value.trim();
    const destino = document.getElementById('destino').value.trim();

    if (!origen || !destino) return alert("¡Ey! Faltan datos en el origen o destino.");

    const tablero = document.getElementById('tablero-ruta');
    tablero.innerHTML = `<div class="status-msg">Calculando conexiones... 🚇</div>`;

    const service = new google.maps.DirectionsService();
    const solicitud = {
        origin: origen,
        destination: destino,
        travelMode: google.maps.TravelMode.TRANSIT,
        transitOptions: { routingPreference: 'FEWER_TRANSFERS' }
    };

    service.route(solicitud, (respuesta, estado) => {
        if (estado === google.maps.DirectionsStatus.OK) {
            renderizarRuta(respuesta.routes[0].legs[0], origen, destino);
        } else {
            tablero.innerHTML = `
                <div class="status-msg" style="color:#FF3B30;">
                    ❌ No se encontró una ruta de transporte público activa en este momento.<br><br>
                    <small>Intenta verificar las direcciones.</small>
                </div>`;
            verificarModoOffline();
        }
    });
}

// 4. RENDERIZADO VISUAL
function renderizarRuta(datosRuta, txtOrigen, txtDestino) {
    const tablero = document.getElementById('tablero-ruta');
    
    let html = `
        <div class="summary-card">
            <span>⏱️ ${datosRuta.duration.text}</span>
            <span>📍 ${datosRuta.distance.text}</span>
        </div>
    `;

    datosRuta.steps.forEach((paso, index) => {
        const esUltimo = index === datosRuta.steps.length - 1;
        
        let ui = {
            bgColor: "#1C1C1E", txtColor: "#FFFFFF",
            icono: "🚶", titulo: "Caminar",
            instruccion: limpiarHTMLGoogle(paso.instructions)
        };

        if (paso.transit) {
            const linea = paso.transit.line;
            ui.bgColor = linea.color || "#007AFF"; 
            ui.txtColor = linea.text_color || "#FFFFFF";
            ui.icono = linea.short_name || "🚆";
            ui.titulo = linea.name || "Tren / Metro";
            ui.instruccion = `Toma el tren hacia <strong>${paso.transit.headsign}</strong>.`;
        } else if (esUltimo) {
            ui.icono = "📍"; ui.bgColor = "#FF3B30"; ui.titulo = "Llegada al Destino";
        }

        html += `
            <div class="step">
                <div class="step-visuals">
                    <div class="step-icon" style="background:${ui.bgColor}; color:${ui.txtColor};">${ui.icono}</div>
                    ${!esUltimo ? '<div class="step-line"></div>' : ''}
                </div>
                <div class="step-content">
                    <div class="step-title" style="color:${ui.bgColor};">${ui.titulo}</div>
                    <div class="step-desc">${ui.instruccion}</div>
                    <span class="step-meta">${paso.distance.text} • ${paso.duration.text}</span>
                </div>
            </div>
        `;
    });

    const linkGmaps = `https://maps.google.com/?cid=16025727993114250393&g_mp=Cidnb29nbGUubWFwcy5wbGFjZXMudjEuUGxhY2VzLlNlYXJjaFRleHQ6{encodeURIComponent(txtOrigen)}&destination=${encodeURIComponent(txtDestino)}&travelmode=transit`;
    html += `<a href="${linkGmaps}" target="_blank" class="btn-maps">🗺️ Ver en Google Maps</a>`;

    tablero.innerHTML = html;
    localStorage.setItem(CONFIG.STORAGE_KEY, html);
}

// 5. UTILIDADES Y OFFLINE
function limpiarHTMLGoogle(texto) {
    let tempDiv = document.createElement("div");
    tempDiv.innerHTML = texto;
    return tempDiv.innerText || tempDiv.textContent;
}

function verificarModoOffline() {
    const rutaGuardada = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (rutaGuardada && !document.getElementById('origen').value) {
        document.getElementById('tablero-ruta').innerHTML = `
            <div class="offline-badge">⚠️ Visualizando última ruta (Modo sin conexión)</div>
            ${rutaGuardada}
        `;
    }
}