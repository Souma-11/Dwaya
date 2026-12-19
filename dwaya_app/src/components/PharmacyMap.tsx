// ============================================================
// DWAYA – Carte interactive OpenStreetMap (Leaflet en WebView)
// Défaut centré sur Ariana (cohérent avec seed.ts)
// ============================================================
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {WebView} from 'react-native-webview';
import {COLORS, FONTS, SHADOWS} from '../constants/theme';
import {Coordinates, getStatusMeta, PharmacieResultat} from '../types/pharmacy';
import {IconMapPin} from './ui/DwayaIcons';

const MapWebView = WebView as React.ComponentType<any>;

interface PharmacyMapProps {
  pharmacies: PharmacieResultat[];
  selectedId: string | null;
  onSelectPharmacy: (pharmacy: PharmacieResultat) => void;
  userLocation: Coordinates | null;
  gpsActif: boolean;
}

const DEFAULT_CENTER: Coordinates = {
  latitude: 36.8625,
  longitude: 10.1956,
};

const LEAFLET_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #EEF2F6; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .offline-msg { display: none; height: 100%; align-items: center; justify-content: center; text-align: center; padding: 24px; color: #18304D; font-size: 14px; }
    .dwaya-pin {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 15px;
      line-height: 1;
      border: 3px solid #FFFFFF;
      box-shadow: 0 4px 12px rgba(15, 32, 53, 0.32);
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }
    .dwaya-pin.selected {
      transform: scale(1.24);
      border-color: #18304D;
      box-shadow: 0 6px 18px rgba(7, 128, 140, 0.48);
      z-index: 1000 !important;
    }
    .user-dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #07808C;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 7px rgba(67, 198, 172, 0.32);
    }
    .leaflet-control-attribution { font-size: 10px !important; background: rgba(255,255,255,0.82) !important; border-radius: 6px; padding: 1px 5px !important; margin: 6px !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="offline" class="offline-msg">
    <div><strong>Carte indisponible hors ligne</strong><br/><br/>Basculez sur la vue Liste pour consulter les pharmacies.</div>
  </div>
  <script>
    if (typeof L === 'undefined') {
      document.getElementById('map').style.display = 'none';
      document.getElementById('offline').style.display = 'flex';
    } else {
      const map = L.map('map', { zoomControl: false }).setView([36.8625, 10.1956], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      const markersLayer = L.layerGroup().addTo(map);
      let userMarker = null;
      let lastBoundsKey = '';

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
          const size = isSelected ? 36 : 30;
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

        if (payload.boundsKey !== lastBoundsKey && boundsPoints.length > 0) {
          lastBoundsKey = payload.boundsKey;
          if (boundsPoints.length === 1) {
            map.setView(boundsPoints[0], 14);
          } else {
            map.fitBounds(boundsPoints, { padding: [52, 52], maxZoom: 15 });
          }
        }
      };

      window.focusPoint = function(lat, lng, zoom) {
        map.flyTo([lat, lng], zoom || 15, { duration: 0.4 });
      };
    }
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

  const boundsKey = useMemo(
    () => pharmacies.map(p => p.id).sort().join('|'),
    [pharmacies],
  );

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
      boundsKey,
    });
    webViewRef.current.injectJavaScript(
      `window.updateMapData && window.updateMapData(${serialized}); true;`,
    );
  }, [mapReady, pharmacies, selectedId, userLocation, gpsActif, boundsKey]);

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
        `window.focusPoint && window.focusPoint(${target.latitude}, ${target.longitude}, 15); true;`,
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
        ? {latitude: pharmacies[0].latitude, longitude: pharmacies[0].longitude}
        : DEFAULT_CENTER;

    webViewRef.current.injectJavaScript(
      `window.focusPoint && window.focusPoint(${target.latitude}, ${target.longitude}, 14); true;`,
    );
  };

  return (
    <View style={styles.container}>
      <MapWebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{html: LEAFLET_HTML, baseUrl: 'https://localhost'}}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setMapReady(true)}
        onMessage={(event: {nativeEvent: {data: string}}) => {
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

      <View style={styles.legendPill} pointerEvents="none">
        <View style={[styles.legendDot, styles.dotOk]} />
        <Text style={styles.legendText}>Dispo</Text>
        <View style={[styles.legendDot, styles.dotWarn]} />
        <Text style={styles.legendText}>À conf.</Text>
        <View style={[styles.legendDot, styles.dotKo]} />
        <Text style={styles.legendText}>Rupture</Text>
      </View>

      <Pressable
        onPress={handleRecenter}
        accessibilityRole="button"
        accessibilityLabel="Recentrer la carte"
        style={styles.recenterButton}>
        <IconMapPin size={20} color={gpsActif ? COLORS.turquoise : COLORS.bleuNuit} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
  },
  legendPill: {
    position: 'absolute',
    left: 14,
    top: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.bordureClaire,
    gap: 5,
    ...SHADOWS.card,
  },
  legendDot: {width: 8, height: 8, borderRadius: 4},
  dotOk: {backgroundColor: COLORS.disponible},
  dotWarn: {backgroundColor: COLORS.aConfirmer},
  dotKo: {backgroundColor: COLORS.rupture},
  legendText: {fontFamily: FONTS.texteBold, fontSize: 11, color: COLORS.texte, marginRight: 4},
  recenterButton: {
    position: 'absolute',
    right: 14,
    top: 14,
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.blanc,
    borderWidth: 1.5,
    borderColor: COLORS.bordureClaire,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.cardStrong,
  },
});
