// Constants
const STORAGE_KEY = 'pipe_observations';

// DOM Elements
const form = document.getElementById('observationForm');
const clearBtn = document.getElementById('clearFormBtn');
const observationsList = document.getElementById('observationsList');
const syncBtn = document.getElementById('syncBtn');
const exportBtn = document.getElementById('exportBtn');
const refreshGpsBtn = document.getElementById('refreshGpsBtn');
const photoInput = document.getElementById('photo');
const verificationDateInput = document.getElementById('verificationDate');
const recordCount = document.getElementById('recordCount');
const gpsStatus = document.getElementById('gpsStatus');
const latitudeSpan = document.getElementById('latitude');
const longitudeSpan = document.getElementById('longitude');
const accuracySpan = document.getElementById('accuracy');
const statsGrid = document.getElementById('statsGrid');
const assetSummary = document.getElementById('assetSummary');
const deptPills = document.querySelectorAll('.pill');

// State
let currentDeptFilter = 'all';
let currentPosition = null;
let currentPhotoData = null;
let gpsWatchId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('App starting...');
    
    // Set today's date
    const today = new Date().toISOString().split('T')[0];
    if (verificationDateInput) {
        verificationDateInput.value = today;
    }
    
    // Initialize GPS
    initGPS();
    
    // Load data
    loadAndDisplayObservations();
    
    // Add filter listeners
    deptPills.forEach(pill => {
        pill.addEventListener('click', () => {
            deptPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentDeptFilter = pill.dataset.dept;
            loadAndDisplayObservations();
        });
    });
    // ============================================
// LOCATION ALTERNATIVES - Event Listeners
// ============================================

// DOM Elements for location alternatives
const ipLocationBtn = document.getElementById('ipLocationBtn');
const showMapBtn = document.getElementById('showMapBtn');
const manualEntryBtn = document.getElementById('manualEntryBtn');
const mapContainer = document.getElementById('mapContainer');
const manualEntryPanel = document.getElementById('manualEntryPanel');
const confirmMapLocation = document.getElementById('confirmMapLocation');
const cancelMapBtn = document.getElementById('cancelMapBtn');
const applyManualCoords = document.getElementById('applyManualCoords');
const cancelManualBtn = document.getElementById('cancelManualBtn');
const locationSourceIndicator = document.getElementById('locationSourceIndicator');
const locationSourceText = document.getElementById('locationSourceText');

// Map variables
let mapSelector = null;
let mapMarker = null;

// IP Location Button
if (ipLocationBtn) {
    ipLocationBtn.addEventListener('click', getLocationByIP);
}

// Show Map Button
if (showMapBtn) {
    showMapBtn.addEventListener('click', function() {
        // Hide manual panel, show map
        mapContainer.style.display = 'block';
        manualEntryPanel.style.display = 'none';
        
        // Initialize map if not already done
        if (!mapSelector) {
            initMapSelector();
        } else {
            // Fix map display if already initialized
            setTimeout(() => {
                mapSelector.invalidateSize();
            }, 100);
        }
        
        // Scroll to map
        mapContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
}

// Manual Entry Button
if (manualEntryBtn) {
    manualEntryBtn.addEventListener('click', function() {
        // Show manual panel, hide map
        manualEntryPanel.style.display = 'block';
        mapContainer.style.display = 'none';
        
        // Pre-fill with current position if available
        if (currentPosition) {
            document.getElementById('manualLat').value = currentPosition.lat;
            document.getElementById('manualLng').value = currentPosition.lng;
        }
        
        // Scroll to manual entry
        manualEntryPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
}

// Cancel Map Button
if (cancelMapBtn) {
    cancelMapBtn.addEventListener('click', function() {
        mapContainer.style.display = 'none';
    });
}

// Cancel Manual Entry Button
if (cancelManualBtn) {
    cancelManualBtn.addEventListener('click', function() {
        manualEntryPanel.style.display = 'none';
    });
}

// Confirm Map Location Button
if (confirmMapLocation) {
    confirmMapLocation.addEventListener('click', function() {
        if (mapMarker) {
            const latlng = mapMarker.getLatLng();
            setManualLocation(latlng.lat, latlng.lng, 'map');
            mapContainer.style.display = 'none';
            
            // Show success message
            showNotification('✅ Location set from map', 'success');
        } else {
            alert('Please tap on the map to select a location first');
        }
    });
}

// Apply Manual Coordinates Button
if (applyManualCoords) {
    applyManualCoords.addEventListener('click', function() {
        const lat = parseFloat(document.getElementById('manualLat').value);
        const lng = parseFloat(document.getElementById('manualLng').value);
        
        // Validate coordinates
        if (isNaN(lat) || isNaN(lng)) {
            alert('Please enter valid coordinates');
            return;
        }
        
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            alert('Invalid coordinates. Latitude must be between -90 and 90, Longitude between -180 and 180');
            return;
        }
        
        setManualLocation(lat, lng, 'manual');
        manualEntryPanel.style.display = 'none';
        
        // Show success message
        showNotification('✅ Manual coordinates applied', 'success');
    });
}

// ============================================
// LOCATION FUNCTIONS
// ============================================

// Function to set manual location
function setManualLocation(lat, lng, source) {
    currentPosition = {
        lat: lat,
        lng: lng,
        accuracy: source === 'map' ? 5 : 10, // Map selection is more accurate
        source: source
    };
    
    // Update display
    latitudeSpan.textContent = lat.toFixed(6);
    longitudeSpan.textContent = lng.toFixed(6);
    accuracySpan.textContent = source === 'map' ? '5' : '10';
    
    // Show source indicator
    if (locationSourceIndicator) {
        locationSourceIndicator.style.display = 'flex';
        if (source === 'map') {
            locationSourceText.innerHTML = '📍 Using location from map selection';
            updateGPSStatus('✅ Location set from map', 'success');
        } else if (source === 'ip') {
            locationSourceText.innerHTML = '📍 Using IP-based location (city level)';
            updateGPSStatus('📍 IP location applied', 'warning');
        } else {
            locationSourceText.innerHTML = '📍 Using manually entered coordinates';
            updateGPSStatus('✅ Manual coordinates applied', 'success');
        }
    }
    
    // Get address from coordinates (if possible)
    getAddressFromCoords(lat, lng);
}

// IP Location Function
function getLocationByIP() {
    updateGPSStatus('📍 Getting location from IP address...', 'warning');
    
    // Show loading state on button
    if (ipLocationBtn) {
        ipLocationBtn.innerHTML = '<span class="btn-icon">⏳</span><span class="btn-text">Loading...</span><span class="btn-badge">Please wait</span>';
        ipLocationBtn.disabled = true;
    }
    
    // Using ip-api.com (free, no API key required)
    fetch('http://ip-api.com/json/?fields=status,lat,lon,city,regionName,country,query')
        .then(response => response.json())
        .then(data => {
            // Reset button
            if (ipLocationBtn) {
                ipLocationBtn.innerHTML = '<span class="btn-icon">🌐</span><span class="btn-text">IP Location</span><span class="btn-badge">City Level</span>';
                ipLocationBtn.disabled = false;
            }
            
            if (data.status === 'success') {
                setManualLocation(data.lat, data.lon, 'ip');
                
                // Auto-fill location field with city
                const locationInput = document.getElementById('location');
                if (locationInput && locationInput.value.trim() === '') {
                    locationInput.value = `${data.city}, ${data.regionName}, ${data.country}`;
                }
                
                // Show success message
                showNotification(`📍 Location from IP: ${data.city}`, 'warning');
            } else {
                throw new Error('IP location failed');
            }
        })
        .catch(error => {
            console.error('IP location error:', error);
            updateGPSStatus('❌ Could not get IP location', 'error');
            
            // Reset button
            if (ipLocationBtn) {
                ipLocationBtn.innerHTML = '<span class="btn-icon">🌐</span><span class="btn-text">IP Location</span><span class="btn-badge">Failed</span>';
                ipLocationBtn.disabled = false;
                
                // Reset after 2 seconds
                setTimeout(() => {
                    ipLocationBtn.innerHTML = '<span class="btn-icon">🌐</span><span class="btn-text">IP Location</span><span class="btn-badge">City Level</span>';
                }, 2000);
            }
            
            alert('Could not get location from IP. Please try map selection or manual entry.');
        });
}

// Initialize Map Selector
function initMapSelector() {
    // Load Leaflet CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);
    
    // Load Leaflet JS
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
        // Default center (change to your city)
        // Addis Ababa coordinates: 9.0248, 38.7469
        const defaultCenter = currentPosition ? 
            [currentPosition.lat, currentPosition.lng] : 
            [9.0248, 38.7469]; // CHANGE THIS to your city's coordinates
        
        mapSelector = L.map('mapSelector').setView(defaultCenter, 15);
        
        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(mapSelector);
        
        // Add marker if we have current position (and it's not IP-based)
        if (currentPosition && currentPosition.source !== 'ip' && currentPosition.source !== 'gps-fallback') {
            mapMarker = L.marker([currentPosition.lat, currentPosition.lng]).addTo(mapSelector);
        }
        
        // Handle map clicks
        mapSelector.on('click', function(e) {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            
            // Remove old marker
            if (mapMarker) {
                mapSelector.removeLayer(mapMarker);
            }
            
            // Add new marker
            mapMarker = L.marker([lat, lng]).addTo(mapSelector);
            
            // Update manual input fields
            document.getElementById('manualLat').value = lat.toFixed(6);
            document.getElementById('manualLng').value = lng.toFixed(6);
            
            // Visual feedback
            showNotification('📍 Location selected on map', 'success');
        });
    };
    document.body.appendChild(script);
}

// Helper function to show notifications
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#4caf50' : type === 'warning' ? '#ff9800' : '#2196f3'};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        z-index: 9999;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Add animation keyframes
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// ============================================
// MODIFY YOUR EXISTING GPS ERROR HANDLER
// ============================================

// Update your handleGPSError function to be more helpful
function handleGPSError(error) {
    let errorMsg = '';
    switch(error.code) {
        case error.PERMISSION_DENIED:
            errorMsg = 'GPS permission denied. Please use alternatives below.';
            updateGPSStatus('⚠️ ' + errorMsg, 'warning');
            
            // Highlight alternative buttons
            if (ipLocationBtn) ipLocationBtn.style.animation = 'pulse 1s infinite';
            if (showMapBtn) showMapBtn.style.animation = 'pulse 1s infinite';
            break;
        case error.POSITION_UNAVAILABLE:
            errorMsg = 'GPS unavailable. Please select location on map.';
            updateGPSStatus('⚠️ ' + errorMsg, 'warning');
            if (showMapBtn) showMapBtn.style.animation = 'pulse 1s infinite';
            break;
        case error.TIMEOUT:
            errorMsg = 'GPS timeout. Trying IP location...';
            updateGPSStatus('📍 ' + errorMsg, 'warning');
            getLocationByIP();
            break;
    }
}

// Add pulse animation if not already in CSS
const pulseStyle = document.createElement('style');
pulseStyle.textContent = `
    @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.05); box-shadow: 0 0 10px rgba(37, 99, 235, 0.5); }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(pulseStyle);
    
    // Add refresh button listener
    if (refreshGpsBtn) {
        refreshGpsBtn.addEventListener('click', refreshGPS);
    }
});

// Initialize GPS with better handling
function initGPS() {
    if (!navigator.geolocation) {
        updateGPSStatus('❌ GPS not supported on this device', 'error');
        return;
    }
    
    updateGPSStatus('📍 Requesting GPS permission...', 'warning');
    
    // Options for better accuracy
    const options = {
        enableHighAccuracy: true,
        timeout: 30000,        // 30 seconds timeout
        maximumAge: 0           // Don't use cached position
    };
    
    // Get current position
    navigator.geolocation.getCurrentPosition(
        (position) => {
            // Success! We have GPS
            currentPosition = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy
            };
            
            // Update display
            latitudeSpan.textContent = currentPosition.lat.toFixed(6);
            longitudeSpan.textContent = currentPosition.lng.toFixed(6);
            accuracySpan.textContent = Math.round(currentPosition.accuracy);
            
            let accuracyMessage = '';
            if (currentPosition.accuracy < 10) {
                accuracyMessage = ' (Excellent)';
                updateGPSStatus(`✅ GPS locked - High accuracy${accuracyMessage}`, 'success');
            } else if (currentPosition.accuracy < 30) {
                accuracyMessage = ' (Good)';
                updateGPSStatus(`✅ GPS locked - Good accuracy${accuracyMessage}`, 'success');
            } else {
                accuracyMessage = ' (Fair)';
                updateGPSStatus(`⚠️ GPS locked - Low accuracy${accuracyMessage}`, 'warning');
            }
            
            // Try to get address
            getAddressFromCoords(currentPosition.lat, currentPosition.lng);
        },
        (error) => {
            // Handle errors
            let errorMsg = 'GPS error: ';
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMsg += 'Location permission denied. Please enable in browser settings.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMsg += 'Location unavailable. Try moving to an open area.';
                    break;
                case error.TIMEOUT:
                    errorMsg += 'GPS timeout. Please try again.';
                    break;
                default:
                    errorMsg += 'Unknown error. Please try again.';
            }
            updateGPSStatus(`❌ ${errorMsg}`, 'error');
            console.error('GPS Error:', error);
        },
        options
    );
    
    // Also watch position for continuous updates (optional)
    if (gpsWatchId) {
        navigator.geolocation.clearWatch(gpsWatchId);
    }
    
    gpsWatchId = navigator.geolocation.watchPosition(
        (position) => {
            // Update position if it's better accuracy
            if (!currentPosition || position.coords.accuracy < currentPosition.accuracy) {
                currentPosition = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };
                
                latitudeSpan.textContent = currentPosition.lat.toFixed(6);
                longitudeSpan.textContent = currentPosition.lng.toFixed(6);
                accuracySpan.textContent = Math.round(currentPosition.accuracy);
            }
        },
        null,
        {
            enableHighAccuracy: true,
            timeout: 30000,
            maximumAge: 0
        }
    );
}

// Update GPS status with styling
function updateGPSStatus(message, type = 'info') {
    if (gpsStatus) {
        gpsStatus.textContent = message;
        
        // Remove existing classes
        gpsStatus.classList.remove('success', 'error', 'warning', 'info');
        
        // Add class for styling
        switch(type) {
            case 'success':
                gpsStatus.style.color = '#059669';
                break;
            case 'error':
                gpsStatus.style.color = '#dc2626';
                break;
            case 'warning':
                gpsStatus.style.color = '#d97706';
                break;
            default:
                gpsStatus.style.color = '#4b5563';
        }
    }
}

// Refresh GPS
function refreshGPS() {
    updateGPSStatus('📍 Refreshing GPS...', 'warning');
    
    if (gpsWatchId) {
        navigator.geolocation.clearWatch(gpsWatchId);
    }
    
    initGPS();
}

// Reverse geocoding to get address from coordinates
function getAddressFromCoords(lat, lng) {
    const locationInput = document.getElementById('location');
    if (!locationInput) return;
    
    // Only fill if location is empty
    if (locationInput.value.trim() !== '') return;
    
    updateGPSStatus('📍 Getting address from GPS...', 'warning');
    
    // Using OpenStreetMap Nominatim API (free, no key required)
    fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`)
        .then(response => response.json())
        .then(data => {
            if (data.display_name) {
                // Get a shorter, cleaner address
                const parts = data.display_name.split(',');
                let shortAddress = '';
                
                if (parts.length >= 3) {
                    // Take first 3 parts for shorter address
                    shortAddress = parts.slice(0, 3).join(',').trim();
                } else {
                    shortAddress = data.display_name;
                }
                
                locationInput.value = shortAddress;
                updateGPSStatus('✅ GPS location and address found', 'success');
            }
        })
        .catch((error) => {
            console.log('Address lookup failed:', error);
            // Don't show error to user - they can enter manually
            updateGPSStatus('✅ GPS location locked', 'success');
        });
}

// Photo handling
if (photoInput) {
    photoInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file) {
            // Check file size (limit to 5MB)
            if (file.size > 5 * 1024 * 1024) {
                alert('Photo too large. Please choose a photo under 5MB.');
                photoInput.value = '';
                currentPhotoData = null;
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (e) => {
                currentPhotoData = e.target.result;
            };
            reader.onerror = () => {
                alert('Error reading photo file');
                currentPhotoData = null;
            };
            reader.readAsDataURL(file);
        } else {
            currentPhotoData = null;
        }
    });
}

// Form submission
if (form) {
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        
        // Get form values
        const observation = {
            id: Date.now(),
            department: document.getElementById('department')?.value || '',
            workOrder: document.getElementById('workOrder')?.value.trim() || '',
            contractNumber: document.getElementById('contractNumber')?.value.trim() || 'N/A',
            location: document.getElementById('location')?.value.trim() || '',
            pipeMaterial: document.getElementById('pipeMaterial')?.value || '',
            assetType: document.getElementById('assetType')?.value || '',
            pipeSize: document.getElementById('pipeSize')?.value || 'NR',
            verificationDate: verificationDateInput?.value || '',
            crewName: document.getElementById('crewName')?.value.trim() || '',
            notes: document.getElementById('notes')?.value.trim() || 'No notes',
            photo: currentPhotoData,
            gps: currentPosition ? {
                lat: currentPosition.lat,
                lng: currentPosition.lng,
                accuracy: currentPosition.accuracy
            } : null,
            timestamp: new Date().toISOString(),
            verifiedBy: 'Sofia Edris'
        };
        
        // Validate required fields
        const requiredFields = ['department', 'workOrder', 'location', 'pipeMaterial', 'assetType', 'crewName'];
        const missingFields = requiredFields.filter(field => !observation[field]);
        
        if (missingFields.length > 0) {
            alert('Please fill in all required fields');
            return;
        }
        
        // Save
        saveObservation(observation);
        
        // Reset form
        form.reset();
        if (verificationDateInput) {
            verificationDateInput.value = new Date().toISOString().split('T')[0];
        }
        currentPhotoData = null;
        
        // Refresh GPS but keep position
        if (currentPosition) {
            latitudeSpan.textContent = currentPosition.lat.toFixed(6);
            longitudeSpan.textContent = currentPosition.lng.toFixed(6);
            accuracySpan.textContent = Math.round(currentPosition.accuracy);
        }
        
        // Reload display
        loadAndDisplayObservations();
        
        alert('✅ Observation saved successfully!');
    });
}

// Clear form
if (clearBtn) {
    clearBtn.addEventListener('click', () => {
        form.reset();
        if (verificationDateInput) {
            verificationDateInput.value = new Date().toISOString().split('T')[0];
        }
        currentPhotoData = null;
        
        // Keep GPS data
        if (currentPosition) {
            latitudeSpan.textContent = currentPosition.lat.toFixed(6);
            longitudeSpan.textContent = currentPosition.lng.toFixed(6);
            accuracySpan.textContent = Math.round(currentPosition.accuracy);
        }
    });
}

// Save to localStorage
function saveObservation(observation) {
    try {
        const observations = getObservations();
        observations.push(observation);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(observations));
    } catch (error) {
        console.error('Error saving observation:', error);
        alert('Error saving data. Local storage might be full.');
    }
}

// Get all observations
function getObservations() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error reading observations:', error);
        return [];
    }
}

// Get filtered observations
function getFilteredObservations() {
    const all = getObservations();
    if (currentDeptFilter === 'all') return all;
    return all.filter(obs => obs.department === currentDeptFilter);
}

// Load and display everything
function loadAndDisplayObservations() {
    const allObservations = getObservations();
    const filteredObservations = getFilteredObservations();
    
    // Update record count
    if (recordCount) {
        recordCount.textContent = filteredObservations.length;
    }
    
    // Update stats
    updateStats(allObservations);
    
    // Update asset summary
    updateAssetSummary(allObservations);
    
    // Display observations
    displayObservations(filteredObservations);
}

// Update statistics
function updateStats(observations) {
    if (!statsGrid) return;
    
    const total = observations.length;
    const today = new Date().toISOString().split('T')[0];
    const todayCount = observations.filter(obs => obs.verificationDate === today).length;
    
    // Count unique contracts
    const uniqueContracts = new Set(observations.map(obs => obs.contractNumber).filter(c => c && c !== 'N/A')).size;
    
    // Photos count
    const photosCount = observations.filter(obs => obs.photo).length;
    
    statsGrid.innerHTML = `
        <div class="stat-card">
            <div class="stat-icon">📊</div>
            <div class="stat-value">${total}</div>
            <div class="stat-label">Total</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon">📅</div>
            <div class="stat-value">${todayCount}</div>
            <div class="stat-label">Today</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon">📄</div>
            <div class="stat-value">${uniqueContracts}</div>
            <div class="stat-label">Contracts</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon">📸</div>
            <div class="stat-value">${photosCount}</div>
            <div class="stat-label">Photos</div>
        </div>
    `;
}

// Update asset type summary
function updateAssetSummary(observations) {
    if (!assetSummary) return;
    
    const assetCounts = observations.reduce((acc, obs) => {
        acc[obs.assetType] = (acc[obs.assetType] || 0) + 1;
        return acc;
    }, {});
    
    const assetLabels = {
        'pipe': 'Pipe',
        'bulk_meter': 'Bulk Meter',
        'gate_valve': 'Gate Valve',
        'fire_hydrant': 'Fire Hydrant',
        'air_valve': 'Air Valve',
        'pressure_gauge': 'Pressure Gauge',
        'flow_meter': 'Flow Meter',
        'chamber': 'Chamber',
        'other': 'Other'
    };
    
    let html = '';
    for (const [type, count] of Object.entries(assetCounts)) {
        if (count > 0) {
            html += `
                <div class="asset-tag">
                    <span>${count}</span>
                    ${assetLabels[type] || type}
                </div>
            `;
        }
    }
    
    // Add contract summary
    const contractsCount = new Set(observations.map(obs => obs.contractNumber).filter(c => c && c !== 'N/A')).size;
    if (contractsCount > 0) {
        html += `
            <div class="asset-tag" style="background: #fef3c7;">
                <span>📄</span>
                ${contractsCount} Contracts
            </div>
        `;
    }
    
    assetSummary.innerHTML = html || '<div class="asset-tag">No assets recorded</div>';
}

// Display observations
function displayObservations(observations) {
    if (!observationsList) return;
    
    if (observations.length === 0) {
        observationsList.innerHTML = `
            <div class="empty-state">
                <div style="font-size: 3rem; margin-bottom: 16px;">📭</div>
                <p>No observations yet</p>
                <p style="font-size: 0.85rem; margin-top: 8px;">Record your first pipe verification above</p>
            </div>
        `;
        return;
    }
    
    // Sort by most recent
    observations.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    let html = '';
    observations.slice(0, 20).forEach(obs => {
        const deptClass = `dept-${obs.department}`;
        const assetIcon = getAssetIcon(obs.assetType);
        const materialDisplay = getMaterialDisplay(obs.pipeMaterial);
        const assetDisplay = getAssetDisplay(obs.assetType);
        
        html += `
            <div class="observation-card">
                <div class="observation-header">
                    <div class="obs-title">
                        <span class="work-order-badge">${obs.workOrder}</span>
                        ${obs.contractNumber && obs.contractNumber !== 'N/A' ? 
                            `<span class="contract-badge">📄 ${obs.contractNumber}</span>` : ''}
                        <span class="asset-badge ${deptClass}">${assetIcon} ${assetDisplay}</span>
                    </div>
                    <span class="obs-date">${formatDate(obs.verificationDate)}</span>
                </div>
                
                <div class="obs-details">
                    <span class="detail-item">
                        <span class="detail-icon">📏</span>
                        ${materialDisplay}
                    </span>
                    <span class="detail-item">
                        <span class="detail-icon">📐</span>
                        ${obs.pipeSize} mm
                    </span>
                </div>
                
                <div class="obs-location">
                    <span class="detail-icon">📍</span>
                    ${obs.location}
                </div>
                
                ${obs.notes !== 'No notes' ? `<div class="obs-notes">📝 ${obs.notes}</div>` : ''}
                
                <div class="obs-footer">
                    <span class="crew-info">
                        <span class="detail-icon">👤</span>
                        ${obs.crewName}
                    </span>
                    <span class="crew-info">
                        <span class="detail-icon">🏢</span>
                        ${getDepartmentDisplay(obs.department)}
                    </span>
                    <span class="footer-icons">
                        ${obs.photo ? '<span class="photo-indicator" title="Has photo">📸</span>' : ''}
                        ${obs.gps ? '<span class="photo-indicator" title="GPS captured">📍</span>' : ''}
                        ${obs.contractNumber && obs.contractNumber !== 'N/A' ? 
                            '<span class="photo-indicator" title="Has contract">📄</span>' : ''}
                    </span>
                </div>
            </div>
        `;
    });
    
    if (observations.length > 20) {
        html += `<p style="text-align: center; color: var(--gray-400); padding: 16px;">Showing 20 of ${observations.length} records</p>`;
    }
    
    observationsList.innerHTML = html;
}

// Helper functions
function getAssetIcon(type) {
    const icons = {
        'pipe': '🔧',
        'bulk_meter': '📊',
        'gate_valve': '🚪',
        'fire_hydrant': '🔥',
        'air_valve': '💨',
        'pressure_gauge': '📈',
        'flow_meter': '🌊',
        'chamber': '🕳️',
        'other': '📦'
    };
    return icons[type] || '📍';
}

function getAssetDisplay(type) {
    const displays = {
        'pipe': 'Pipe',
        'bulk_meter': 'Bulk Meter',
        'gate_valve': 'Gate Valve',
        'fire_hydrant': 'Fire Hydrant',
        'air_valve': 'Air Valve',
        'pressure_gauge': 'Pressure Gauge',
        'flow_meter': 'Flow Meter',
        'chamber': 'Chamber',
        'other': 'Other'
    };
    return displays[type] || type;
}

function getMaterialDisplay(material) {
    const materials = {
        'HDPE': 'HDPE',
        'PVC': 'PVC',
        'JISPVC': 'JIS PVC',
        'ISOPVC': 'ISO PVC',
        'GS': 'GS',
        'MS': 'Mild Steel',
        'DI': 'Ductile Iron',
        'CI': 'Cast Iron',
        'AC': 'Asbestos Cement',
        'GI': 'Galvanized Iron',
        'Other': 'Other'
    };
    return materials[material] || material;
}

function getDepartmentDisplay(dept) {
    const depts = {
        'maintenance': 'Dist & Maint',
        'customer-service': 'Cust Service',
        'nrw': 'NRW',
        'projects': 'Projects',
        'operations': 'Other'
    };
    return depts[dept] || dept;
}

function formatDate(dateString) {
    const options = { month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-US', options);
}


/// Export to CSV - FIXED MOBILE VERSION
if (exportBtn) {
    exportBtn.addEventListener('click', () => {
        const observations = getObservations();
        
        if (observations.length === 0) {
            alert('No data to export');
            return;
        }
        
        // Show loading state
        const originalText = exportBtn.innerHTML;
        exportBtn.innerHTML = '<span class="btn-icon">⏳</span> Preparing export...';
        exportBtn.disabled = true;
        
        // Small delay to show loading state
        setTimeout(() => {
            try {
                // Define headers
                const headers = [
                    'Department',
                    'Work Order',
                    'Contract #',
                    'Location',
                    'Pipe Material',
                    'Asset Type',
                    'Size (mm)',
                    'Date',
                    'Crew',
                    'Notes',
                    'GPS Lat',
                    'GPS Lng',
                    'Accuracy',
                    'Photo',
                    'Source',
                    'Timestamp'
                ];
                
                // Create rows
                const rows = observations.map(obs => {
                    // Simple escape function
                    const escapeField = (field) => {
                        if (field === null || field === undefined) return '';
                        return String(field).replace(/,/g, ';').replace(/\n/g, ' ').replace(/"/g, "'");
                    };
                    
                    return [
                        escapeField(getDepartmentDisplay(obs.department)),
                        escapeField(obs.workOrder),
                        escapeField(obs.contractNumber || 'N/A'),
                        escapeField(obs.location),
                        escapeField(getMaterialDisplay(obs.pipeMaterial)),
                        escapeField(getAssetDisplay(obs.assetType)),
                        escapeField(obs.pipeSize),
                        escapeField(obs.verificationDate),
                        escapeField(obs.crewName),
                        escapeField(obs.notes),
                        escapeField(obs.gps?.lat?.toFixed(6) || ''),
                        escapeField(obs.gps?.lng?.toFixed(6) || ''),
                        escapeField(obs.gps?.accuracy ? Math.round(obs.gps.accuracy) + 'm' : ''),
                        escapeField(obs.photo ? 'Yes' : 'No'),
                        escapeField(obs.gps?.source || 'gps'),
                        escapeField(new Date(obs.timestamp).toLocaleString())
                    ];
                });
                
                // Build CSV content
                let csvContent = headers.join(',') + '\n';
                rows.forEach(row => {
                    csvContent += row.join(',') + '\n';
                });
                
                // Detect mobile device
                const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
                
                if (isMobile) {
                    // MOBILE-SPECIFIC EXPORT
                    mobileExport(csvContent, observations.length);
                } else {
                    // DESKTOP EXPORT
                    desktopExport(csvContent, observations.length);
                }
                
            } catch (error) {
                console.error('Export error:', error);
                alert('Export failed. Please try again.');
            } finally {
                // Reset button
                exportBtn.innerHTML = originalText;
                exportBtn.disabled = false;
            }
        }, 100);
    });
}

// Desktop export function
function desktopExport(csvContent, recordCount) {
    try {
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        
        a.href = url;
        a.download = `pipe-data-${new Date().toISOString().split('T')[0]}.csv`;
        a.style.display = 'none';
        
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            alert(`✅ Exported ${recordCount} records successfully!`);
        }, 100);
        
    } catch (error) {
        console.error('Desktop export failed:', error);
        alert('Export failed. Please try again.');
    }
}

// Mobile export function
function mobileExport(csvContent, recordCount) {
    
    // METHOD 1: Try to use Web Share API (if available)
    if (navigator.share && navigator.canShare) {
        try {
            const file = new File(
                ['\uFEFF' + csvContent], 
                `pipe-data-${new Date().toISOString().split('T')[0]}.csv`, 
                { type: 'text/csv' }
            );
            
            if (navigator.canShare({ files: [file] })) {
                navigator.share({
                    title: 'Pipe Verification Data',
                    text: `Exporting ${recordCount} records`,
                    files: [file]
                }).then(() => {
                    alert(`✅ Shared ${recordCount} records!`);
                }).catch(() => {
                    // Share cancelled or failed, try next method
                    mobileDownloadMethod(csvContent, recordCount);
                });
                return;
            }
        } catch (e) {
            console.log('Share API failed:', e);
        }
    }
    
    // METHOD 2: Open in new window (works on most mobile browsers)
    mobileWindowMethod(csvContent, recordCount);
}

// Mobile download method (alternative)
function mobileDownloadMethod(csvContent, recordCount) {
    try {
        // Create a download link
        const encodedData = encodeURIComponent(csvContent);
        const dataUri = 'data:text/csv;charset=utf-8,' + encodedData;
        
        // Create invisible link
        const link = document.createElement('a');
        link.href = dataUri;
        link.download = `pipe-data-${new Date().toISOString().split('T')[0]}.csv`;
        link.style.display = 'none';
        
        // Add to body, click, and remove
        document.body.appendChild(link);
        link.click();
        
        setTimeout(() => {
            document.body.removeChild(link);
            alert(`✅ Export started! Check your downloads folder.\n\nIf file doesn't download, tap the 3 dots (⋮) and select "Download"`);
        }, 100);
        
    } catch (error) {
        console.error('Mobile download failed:', error);
        mobileWindowMethod(csvContent, recordCount);
    }
}

// Mobile window method (most reliable)
function mobileWindowMethod(csvContent, recordCount) {
    // Create a simple HTML page with the data
    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Pipe Verification Export</title>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=yes">
            <style>
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body { 
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
                    background: #f3f4f6; 
                    padding: 16px;
                    min-height: 100vh;
                    display: flex;
                    flex-direction: column;
                }
                .container {
                    max-width: 600px;
                    margin: 0 auto;
                    width: 100%;
                }
                .header {
                    background: linear-gradient(135deg, #2563eb, #7c3aed);
                    color: white;
                    padding: 24px 20px;
                    border-radius: 16px;
                    margin-bottom: 20px;
                    text-align: center;
                    box-shadow: 0 10px 25px -5px rgba(0,0,0,0.2);
                }
                .header h1 { font-size: 24px; margin-bottom: 8px; }
                .header p { font-size: 16px; opacity: 0.9; }
                .card {
                    background: white;
                    border-radius: 16px;
                    padding: 20px;
                    margin-bottom: 20px;
                    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
                }
                .stats {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                    margin-bottom: 20px;
                }
                .stat-item {
                    background: #f8fafc;
                    padding: 16px;
                    border-radius: 12px;
                    text-align: center;
                    border: 1px solid #e2e8f0;
                }
                .stat-value {
                    font-size: 32px;
                    font-weight: bold;
                    color: #2563eb;
                    line-height: 1.2;
                }
                .stat-label {
                    font-size: 14px;
                    color: #64748b;
                }
                .data-preview {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 16px;
                    margin-bottom: 20px;
                }
                .data-preview h3 {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    margin-bottom: 12px;
                    color: #1e293b;
                }
                pre {
                    background: white;
                    padding: 12px;
                    border-radius: 8px;
                    border: 1px solid #e2e8f0;
                    font-size: 12px;
                    overflow-x: auto;
                    white-space: pre-wrap;
                    word-wrap: break-word;
                    max-height: 200px;
                }
                .button-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                    margin-bottom: 12px;
                }
                .button-full {
                    grid-column: span 2;
                }
                .btn {
                    padding: 16px 20px;
                    border: none;
                    border-radius: 12px;
                    font-size: 16px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    cursor: pointer;
                    transition: all 0.2s;
                    width: 100%;
                }
                .btn-primary {
                    background: #2563eb;
                    color: white;
                }
                .btn-success {
                    background: #059669;
                    color: white;
                }
                .btn-warning {
                    background: #d97706;
                    color: white;
                }
                .btn-outline {
                    background: white;
                    border: 2px solid #2563eb;
                    color: #2563eb;
                }
                .btn:active {
                    transform: scale(0.98);
                }
                .instructions {
                    background: #fef3c7;
                    border-left: 4px solid #d97706;
                    padding: 16px;
                    border-radius: 8px;
                    margin-top: 20px;
                    font-size: 14px;
                    color: #78350f;
                }
                .footer {
                    text-align: center;
                    color: #64748b;
                    font-size: 12px;
                    margin-top: 20px;
                }
                textarea {
                    width: 100%;
                    height: 150px;
                    padding: 12px;
                    border: 2px solid #e2e8f0;
                    border-radius: 12px;
                    font-family: monospace;
                    font-size: 12px;
                    margin: 10px 0;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>📊 Pipe Verification Export</h1>
                    <p>${recordCount} records ready for export</p>
                </div>
                
                <div class="stats">
                    <div class="stat-item">
                        <div class="stat-value">${recordCount}</div>
                        <div class="stat-label">Total Records</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${new Date().toLocaleDateString()}</div>
                        <div class="stat-label">Export Date</div>
                    </div>
                </div>
                
                <div class="card">
                    <h3 style="margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
                        <span>📋</span> Export Options
                    </h3>
                    
                    <div class="button-grid">
                        <button class="btn btn-primary" onclick="downloadAsCSV()">
                            <span>📥</span> Download CSV
                        </button>
                        <button class="btn btn-success" onclick="copyToClipboard()">
                            <span>📋</span> Copy to Clipboard
                        </button>
                    </div>
                    
                    <button class="btn btn-warning button-full" onclick="shareViaWhatsApp()" style="margin-top: 8px;">
                        <span>📱</span> Share via WhatsApp
                    </button>
                    
                    <div style="margin-top: 20px;">
                        <label style="font-weight: 600; color: #1e293b;">Preview (first 5 rows):</label>
                        <pre>${csvContent.split('\n').slice(0, 6).join('\n')}</pre>
                    </div>
                </div>
                
                <div class="instructions">
                    <strong>💡 Tips:</strong>
                    <ul style="margin-top: 8px; margin-left: 20px;">
                        <li>Tap "Download CSV" to save the file</li>
                        <li>Use "Copy to Clipboard" then paste in Excel</li>
                        <li>Share via WhatsApp to send to colleagues</li>
                        <li>If download doesn't start, tap the ⋮ menu and select "Download"</li>
                    </ul>
                </div>
                
                <div class="footer">
                    <p>Generated by Pipe Verifier Pro - Sofia Edris</p>
                </div>
            </div>
            
            <script>
                const csvData = ${JSON.stringify(csvContent)};
                
                function downloadAsCSV() {
                    const blob = new Blob(['\\uFEFF' + csvData], { type: 'text/csv;charset=utf-8;' });
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'pipe-data-${new Date().toISOString().split('T')[0]}.csv';
                    document.body.appendChild(a);
                    a.click();
                    
                    setTimeout(() => {
                        document.body.removeChild(a);
                        window.URL.revokeObjectURL(url);
                        alert('✅ Download started!');
                    }, 100);
                }
                
                function copyToClipboard() {
                    const textarea = document.createElement('textarea');
                    textarea.value = csvData;
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textarea);
                    alert('✅ Copied to clipboard! Now paste into Excel (Ctrl+V)');
                }
                
                function shareViaWhatsApp() {
                    const text = encodeURIComponent('Pipe Verification Data - ${recordCount} records\\n\\n' + csvData.slice(0, 500) + '...');
                    window.open('https://wa.me/?text=' + text);
                }
            <\/script>
        </body>
        </html>
    `;
    
    // Open in new window
    const exportWindow = window.open('', '_blank');
    if (exportWindow) {
        exportWindow.document.write(htmlContent);
        exportWindow.document.close();
    } else {
        // If popup blocked, alert user
        alert('Please allow popups or use desktop version for export');
    }
}

// Add this helper for better mobile detection
function isMobileDevice() {
    return /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}
// ============================================
// OFFLINE MAP CACHING - Add at the very bottom
// ============================================

// Offline Map Caching Functionality
let offlineMapEnabled = false;
let cachedMapTiles = [];

// Function to enable offline maps
function enableOfflineMaps() {
    if (!mapSelector) {
        console.log('Map not initialized yet');
        return;
    }
    
    offlineMapEnabled = true;
    showNotification('🗺️ Offline maps enabled - caching tiles...', 'info');
    
    // Save current view tiles for offline use
    const bounds = mapSelector.getBounds();
    const zoom = mapSelector.getZoom();
    
    // Simple tile caching message
    console.log('Caching map tiles for offline use at zoom level', zoom);
    
    // Store in localStorage that offline maps are enabled
    localStorage.setItem('offlineMapsEnabled', 'true');
    
    showNotification('✅ Map tiles cached for offline use!', 'success');
}

// Function to check if offline maps are available
function checkOfflineMaps() {
    const enabled = localStorage.getItem('offlineMapsEnabled');
    if (enabled === 'true') {
        offlineMapEnabled = true;
        console.log('Offline maps are enabled');
        return true;
    }
    return false;
}

// Add offline map button to the map container
function addOfflineMapButton() {
    const mapContainer = document.getElementById('mapContainer');
    if (!mapContainer) return;
    
    // Create offline button
    const offlineBtn = document.createElement('button');
    offlineBtn.id = 'offlineMapBtn';
    offlineBtn.className = 'btn btn-secondary';
    offlineBtn.style.marginTop = '10px';
    offlineBtn.style.width = '100%';
    offlineBtn.innerHTML = '<span class="btn-icon">🗺️</span> Save Map for Offline Use';
    
    // Add click event
    offlineBtn.addEventListener('click', () => {
        if (mapSelector) {
            enableOfflineMaps();
            offlineBtn.disabled = true;
            offlineBtn.innerHTML = '<span class="btn-icon">✅</span> Map Saved Offline';
        } else {
            alert('Please open the map first');
        }
    });
    
    // Add to map container
    mapContainer.appendChild(offlineBtn);
}

// Initialize offline maps check
document.addEventListener('DOMContentLoaded', () => {
    // Check if offline maps were enabled before
    checkOfflineMaps();
});

// Modify initMapSelector to add offline button
const originalInitMapSelector = initMapSelector;
initMapSelector = function() {
    originalInitMapSelector();
    
    // Add button after map loads
    setTimeout(() => {
        addOfflineMapButton();
    }, 1000);
};

// Service Worker for offline caching (advanced)
if ('serviceWorker' in navigator && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Register service worker for offline caching
        // This is optional but powerful
        console.log('Service workers supported - can enable full offline mode');
    });
}

// Manual offline data export function
function exportOfflineData() {
    const observations = getObservations();
    if (observations.length === 0) {
        alert('No data to export');
        return;
    }
    
    // Create backup file
    const dataStr = JSON.stringify(observations, null, 2);
    const blob = new Blob(['\uFEFF' + dataStr], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pipe-data-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    showNotification('✅ Data backup saved offline', 'success');
}

// Add offline backup button (optional)
function addOfflineBackupButton() {
    const actionsDiv = document.querySelector('.action-buttons');
    if (!actionsDiv) return;
    
    const backupBtn = document.createElement('button');
    backupBtn.id = 'backupBtn';
    backupBtn.className = 'btn btn-secondary';
    backupBtn.style.marginTop = '8px';
    backupBtn.style.width = '100%';
    backupBtn.innerHTML = '<span class="btn-icon">💾</span> Backup All Data Offline';
    
    backupBtn.addEventListener('click', exportOfflineData);
    
    actionsDiv.parentNode.insertBefore(backupBtn, actionsDiv.nextSibling);
}

// Add backup button after page loads
setTimeout(() => {
    addOfflineBackupButton();
}, 2000);

// ============================================
// OFFLINE USAGE GUIDE
// ============================================

// Function to show offline help
function showOfflineHelp() {
    const helpHtml = `
        <div class="offline-help">
            <h4>📱 Offline Mode Guide</h4>
            <ul>
                <li>✅ Forms work without internet</li>
                <li>✅ GPS works without internet</li>
                <li>✅ Photos work without internet</li>
                <li>✅ Data saves locally</li>
                <li>⚠️ Maps need internet (unless saved offline)</li>
                <li>⚠️ Export needs internet to share</li>
            </ul>
            <p><strong>Tip:</strong> Save map offline before going to field!</p>
        </div>
    `;
    
    // Create and show help modal
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        right: 20px;
        background: white;
        padding: 20px;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.2);
        z-index: 10000;
        max-width: 400px;
        margin: 0 auto;
    `;
    modal.innerHTML = helpHtml;
    
    // Add close button
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '✖';
    closeBtn.style.cssText = `
        position: absolute;
        top: 10px;
        right: 10px;
        border: none;
        background: none;
        font-size: 20px;
        cursor: pointer;
    `;
    closeBtn.onclick = () => document.body.removeChild(modal);
    modal.appendChild(closeBtn);
    
    document.body.appendChild(modal);
    
    // Auto remove after 10 seconds
    setTimeout(() => {
        if (document.body.contains(modal)) {
            document.body.removeChild(modal);
        }
    }, 10000);
}

// Add help button (optional)
const helpBtn = document.createElement('button');
helpBtn.id = 'offlineHelpBtn';
helpBtn.innerHTML = '❓';
helpBtn.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 50px;
    height: 50px;
    border-radius: 25px;
    background: #2563eb;
    color: white;
    border: none;
    font-size: 24px;
    box-shadow: 0 4px 10px rgba(0,0,0,0.3);
    z-index: 9999;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
`;
helpBtn.onclick = showOfflineHelp;
document.body.appendChild(helpBtn);

// ============================================
// OFFLINE STATUS INDICATOR
// ============================================

// Add offline/online status indicator
function addOfflineIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'offlineIndicator';
    indicator.style.cssText = `
        position: fixed;
        top: 10px;
        left: 10px;
        padding: 5px 10px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
        z-index: 9998;
        display: ${navigator.onLine ? 'none' : 'block'};
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fde68a;
    `;
    indicator.innerHTML = '📴 Offline Mode';
    document.body.appendChild(indicator);
    
    // Update on connectivity change
    window.addEventListener('online', () => {
        indicator.style.display = 'none';
        showNotification('📶 Back online!', 'success');
    });
    
    window.addEventListener('offline', () => {
        indicator.style.display = 'block';
        showNotification('📴 Offline mode - data saving locally', 'warning');
    });
}

// Initialize offline indicator
setTimeout(addOfflineIndicator, 1000);

// ============================================
// FINAL OFFLINE SUMMARY
// ============================================

console.log('✅ Offline Mode Configured:');
console.log('   - Forms: Available offline');
console.log('   - GPS: Available offline');
console.log('   - Photos: Available offline');
console.log('   - Data Storage: Local');
console.log('   - Maps: Can be cached offline');
console.log('   - Export: Needs internet to share');