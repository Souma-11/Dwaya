import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import {
  Coordinates,
  DWAYA_COLORS,
  getStatusMeta,
  PharmacieResultat,
} from '../types/pharmacy';

const MapWebView = WebView as React.ComponentType<any>;

interface PharmacyMapProps {
  pharmacies: PharmacieResultat[];
  selectedId: string | null;
  onSelectPharmacy: (pharmacy: PharmacieResultat) => void;
  userLocation: Coordinates | null;
  gpsActif: boolean;
}

const DEFAULT_CENTER: Coordinates = {
  latitude: 35.8256,
  longitude: 10.6084,
};

const LEAFLET_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F8FAFC; }
    .dwaya-pin {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-weight: 700;
      font-size: 11px;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
      transition: transform 0.15s ease;
    }
    .dwaya-pin.selected {
      transform: scale(1.22);
      border-color: #18304D;
      z-index: 1000 !important;
    }
    .user-dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #07808C;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(7, 128, 140, 0.25);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false }).setView([35.8256, 10.6084], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    let userMarker = null;
    let hasFittedInitialBounds = false;

    window.updateMapData = function(payload) {
      markersLayer.clearLayers();
      const boundsPoints = [];

      if (payload.gpsActif && payload.userLocation) {
        const uLatLng = [payload.userLocation.latitude, payload.userLocation.longitude];
        boundsPoints.push(uLatLng);
        if (!userMarker) {
          const userIcon = L.divIcon({
            className: '',
            html: '<div class="user-dot"></div>',
            iconSize: [22, 22],
            iconAnchor: [11, 11]
          });
          userMarker = L.marker(uLatLng, { icon: userIcon, interactive: false }).addTo(map);
        } else {
          userMarker.setLatLng(uLatLng);
        }
      } else if (userMarker) {
        map.removeLayer(userMarker);
        userMarker = null;
      }

      (payload.pharmacies || []).forEach(function(item) {
        const latLng = [item.latitude, item.longitude];
        boundsPoints.push(latLng);
        const isSelected = item.id === payload.selectedId;
        const size = isSelected ? 34 : 28;
        const icon = L.divIcon({
          className: '',
          html: '<div class="dwaya-pin ' + (isSelected ? 'selected' : '') + '" style="width:' + size + 'px;height:' + size + 'px;background:' + item.markerHex + ';">+</div>',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2]
        });

        const marker = L.marker(latLng, { icon: icon });
        marker.on('click', function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'SELECT_PHARMACY',
              id: item.id
            }));
          }
        });
        marker.addTo(markersLayer);
      });

      if (!hasFittedInitialBounds && boundsPoints.length > 0) {
        hasFittedInitialBounds = true;
        if (boundsPoints.length === 1) {
          map.setView(boundsPoints[0], 14);
        } else {
          map.fitBounds(boundsPoints, { padding: [44, 44], maxZoom: 15 });
        }
      }
    };

    window.focusPoint = function(lat, lng, zoom) {
      map.flyTo([lat, lng], zoom || 15, { duration: 0.45 });
    };
  </script>
</body>
</html>`;

export const PharmacyMap: React.FC<PharmacyMapProps> = ({
  pharmacies,
  selectedId,
  onSelectPharmacy,
  userLocation,
  gpsActif,
}) => {
  const webViewRef = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);

  const pushDataToMap = useCallback(() => {
    if (!mapReady || !webViewRef.current) {
      return;
    }
    const serialized = JSON.stringify({
      pharmacies: pharmacies.map(p => ({
        id: p.id,
        latitude: p.latitude,
        longitude: p.longitude,
        markerHex: getStatusMeta(p.statutEffectif).markerHex,
      })),
      selectedId,
      userLocation,
      gpsActif,
    });
    webViewRef.current.injectJavaScript(`window.updateMapData(${serialized}); true;`);
  }, [mapReady, pharmacies, selectedId, userLocation, gpsActif]);

  useEffect(() => {
    pushDataToMap();
  }, [pushDataToMap]);

  useEffect(() => {
    if (!mapReady || !selectedId || !webViewRef.current) {
      return;
    }
    const target = pharmacies.find(p => p.id === selectedId);
    if (target) {
      webViewRef.current.injectJavaScript(
        `window.focusPoint(${target.latitude}, ${target.longitude}, 15); true;`,
      );
    }
  }, [mapReady, selectedId, pharmacies]);

  const handleRecenter = () => {
    if (!webViewRef.current) {
      return;
    }
    const target =
      gpsActif && userLocation
        ? userLocation
        : pharmacies.length > 0
        ? { latitude: pharmacies[0].latitude, longitude: pharmacies[0].longitude }
        : DEFAULT_CENTER;

    webViewRef.current.injectJavaScript(
      `window.focusPoint(${target.latitude}, ${target.longitude}, 14); true;`,
    );
  };

  return (
    <View style={styles.container}>
      <MapWebView
        ref={webViewRef}
        originWhitelist={['https://localhost', 'https://*.openstreetmap.org', 'https://unpkg.com']}
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        source={{ html: LEAFLET_HTML, baseUrl: 'https://localhost' }}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setMapReady(true)}
        onMessage={(event: { nativeEvent: { data: string } }) => {
          try {
            const payload = JSON.parse(event.nativeEvent.data);
            if (payload.type === 'SELECT_PHARMACY' && typeof payload.id === 'string') {
              const found = pharmacies.find(p => p.id === payload.id);
              if (found) {
                onSelectPharmacy(found);
              }
            }
          } catch {
            // Ignorer les messages non JSON
          }
        }}
        style={styles.webview}
      />

      <TouchableOpacity
        onPress={handleRecenter}
        accessibilityRole="button"
        accessibilityLabel="Recentrer la carte"
        style={styles.recenterButton}
      >
        <Text style={styles.recenterIcon}>{gpsActif ? '◎' : '⌖'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.background,
  },
  webview: {
    flex: 1,
    backgroundColor: DWAYA_COLORS.background,
  },
  recenterButton: {
    position: 'absolute',
    right: 16,
    top: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: DWAYA_COLORS.white,
    borderWidth: 1.5,
    borderColor: DWAYA_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  recenterIcon: {
    fontSize: 22,
    fontWeight: '700',
    color: DWAYA_COLORS.navy,
  },
});
