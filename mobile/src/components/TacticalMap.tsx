import Constants from 'expo-constants';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { COLORS } from '../theme/tokens';

const LeafletWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

export interface MapMarkerItem {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  snippet?: string;
  tintColor?: string;
}

export interface MapPolylineItem {
  id: string;
  coordinates: { latitude: number; longitude: number }[];
  color?: string;
  width?: number;
}

export interface MapPolygonItem {
  id: string;
  coordinates: { latitude: number; longitude: number }[];
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
}

export interface MapCircleItem {
  id: string;
  center: { latitude: number; longitude: number };
  radius: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
}

export type MapLayerType = 'standard' | 'satellite' | 'hybrid';

interface TacticalMapProps {
  style?: StyleProp<ViewStyle>;
  latitude: number;
  longitude: number;
  zoom?: number;
  recenterTrigger?: number;
  layer?: MapLayerType;
  showUserLocation?: boolean;
  markers?: MapMarkerItem[];
  polylines?: MapPolylineItem[];
  polygons?: MapPolygonItem[];
  circles?: MapCircleItem[];
  onMapClick?: (coords: { latitude: number; longitude: number }) => void;
  onMarkerClick?: (id: string) => void;
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #09090b;
      overflow: hidden;
    }
    .leaflet-container {
      background: #09090b;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .leaflet-control-attribution {
      background: rgba(9, 9, 11, 0.72) !important;
      color: #71717a !important;
      font-size: 9px !important;
    }
    .leaflet-control-attribution a {
      color: #22d3ee !important;
    }
    .gp-pin {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 2.5px solid #09090b;
      box-shadow: 0 0 10px rgba(34, 211, 238, 0.75);
    }
    .gp-popup .leaflet-popup-content-wrapper {
      background: #18181b;
      color: #f4f4f5;
      border: 1px solid #27272a;
      border-radius: 10px;
      font-size: 12px;
    }
    .gp-popup .leaflet-popup-tip {
      background: #18181b;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var map = L.map('map', {
        zoomControl: false,
        attributionControl: true
      }).setView([33.88355, -6.96633], 14);

      var tiles = {
        standard: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          maxNativeZoom: 16,
          maxZoom: 20,
          attribution: 'Esri'
        }),
        standardLabels: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
          maxNativeZoom: 16,
          maxZoom: 20
        }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          maxNativeZoom: 19,
          maxZoom: 20,
          attribution: 'Esri'
        }),
        labels: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
          maxNativeZoom: 16,
          maxZoom: 20
        })
      };

      var currentLayer = null;
      var lastCamKey = '';

      function applyLayer(layerName) {
        if (currentLayer === layerName) return;
        currentLayer = layerName;
        Object.keys(tiles).forEach(function (k) {
          if (map.hasLayer(tiles[k])) map.removeLayer(tiles[k]);
        });
        if (layerName === 'satellite') {
          tiles.satellite.addTo(map);
        } else if (layerName === 'hybrid') {
          tiles.satellite.addTo(map);
          tiles.labels.addTo(map);
        } else {
          tiles.standard.addTo(map);
          tiles.standardLabels.addTo(map);
        }
      }

      var vectorsGroup = L.layerGroup().addTo(map);
      var markersGroup = L.layerGroup().addTo(map);

      map.on('click', function (e) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'mapClick',
            latitude: e.latlng.lat,
            longitude: e.latlng.lng
          }));
        }
      });

      function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, function (m) {
          return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
        });
      }

      window.__updateMap = function (data) {
        if (!data) return;
        applyLayer(data.layer || 'standard');

        var camKey = Number(data.latitude).toFixed(5) + ',' + Number(data.longitude).toFixed(5) + ',' + Number(data.zoom) + ',' + Number(data.recenterTrigger || 0);
        if (camKey !== lastCamKey) {
          lastCamKey = camKey;
          map.setView([data.latitude, data.longitude], data.zoom || 14, { animate: true });
        }

        vectorsGroup.clearLayers();
        markersGroup.clearLayers();

        (data.polygons || []).forEach(function (poly) {
          if (!poly.coordinates || poly.coordinates.length < 3) return;
          var latlngs = poly.coordinates.map(function (c) { return [c.latitude, c.longitude]; });
          L.polygon(latlngs, {
            color: poly.strokeColor || '#22d3ee',
            weight: poly.strokeWidth || 2,
            fillColor: poly.fillColor || 'rgba(34,211,238,0.2)',
            fillOpacity: 0.25
          }).addTo(vectorsGroup);
        });

        (data.circles || []).forEach(function (c) {
          if (!c.center) return;
          L.circle([c.center.latitude, c.center.longitude], {
            radius: c.radius || 100,
            color: c.strokeColor || '#22d3ee',
            weight: c.strokeWidth || 2,
            fillColor: c.fillColor || 'rgba(34,211,238,0.2)',
            fillOpacity: 0.25
          }).addTo(vectorsGroup);
        });

        (data.polylines || []).forEach(function (line) {
          if (!line.coordinates || line.coordinates.length < 2) return;
          var latlngs = line.coordinates.map(function (c) { return [c.latitude, c.longitude]; });
          L.polyline(latlngs, {
            color: line.color || '#22d3ee',
            weight: line.width || 3,
            opacity: 0.9
          }).addTo(vectorsGroup);
        });

        (data.markers || []).forEach(function (m) {
          var color = m.tintColor || '#22d3ee';
          var icon = L.divIcon({
            className: '',
            html: '<div class="gp-pin" style="background:' + escapeHtml(color) + '"></div>',
            iconSize: [18, 18],
            iconAnchor: [9, 9]
          });
          var marker = L.marker([m.latitude, m.longitude], { icon: icon }).addTo(markersGroup);
          if (m.title || m.snippet) {
            var html = '<strong>' + escapeHtml(m.title || '') + '</strong>' +
              (m.snippet ? '<div style="color:#a1a1aa;margin-top:2px">' + escapeHtml(m.snippet) + '</div>' : '');
            marker.bindPopup(html, { className: 'gp-popup' });
          }
          marker.on('click', function () {
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'markerClick',
                id: m.id
              }));
            }
          });
        });
      };

      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
      }
    })();
  </script>
</body>
</html>`;

export function TacticalMap({
  style,
  latitude,
  longitude,
  zoom = 14,
  recenterTrigger = 0,
  layer = 'standard',
  showUserLocation = false,
  markers = [],
  polylines = [],
  polygons = [],
  circles = [],
  onMapClick,
  onMarkerClick,
}: TacticalMapProps) {
  const webRef = useRef<WebView>(null);
  const [webReady, setWebReady] = useState(false);

  const cameraPosition = {
    coordinates: { latitude, longitude },
    zoom,
  };

  const payload = useMemo(
    () => ({
      latitude,
      longitude,
      zoom,
      recenterTrigger,
      layer,
      markers,
      polylines,
      polygons,
      circles,
    }),
    [latitude, longitude, zoom, recenterTrigger, layer, markers, polylines, polygons, circles],
  );

  useEffect(() => {
    if (!webReady) return;
    const js = `window.__updateMap && window.__updateMap(${JSON.stringify(payload)}); true;`;
    webRef.current?.injectJavaScript(js);
  }, [webReady, payload]);

  if (Platform.OS === 'ios') {
    const mapType =
      layer === 'satellite'
        ? AppleMaps.MapType.IMAGERY
        : layer === 'hybrid'
          ? AppleMaps.MapType.HYBRID
          : AppleMaps.MapType.STANDARD;

    return (
      <AppleMaps.View
        style={[styles.map, style]}
        cameraPosition={cameraPosition}
        properties={{
          mapType,
          isMyLocationEnabled: showUserLocation,
        }}
        markers={markers.map((m) => ({
          id: m.id,
          coordinates: { latitude: m.latitude, longitude: m.longitude },
          title: m.title,
          tintColor: m.tintColor,
        }))}
        polylines={polylines.map((p) => ({
          id: p.id,
          coordinates: p.coordinates,
          color: p.color,
          width: p.width,
        }))}
        polygons={polygons.map((poly) => ({
          id: poly.id,
          coordinates: poly.coordinates,
          color: poly.fillColor,
          lineColor: poly.strokeColor,
          lineWidth: poly.strokeWidth,
        }))}
        circles={circles.map((c) => ({
          id: c.id,
          center: c.center,
          radius: c.radius,
          color: c.fillColor,
          lineColor: c.strokeColor,
          lineWidth: c.strokeWidth,
        }))}
        onMapClick={(event) => {
          if (onMapClick && event.coordinates) {
            onMapClick({
              latitude: event.coordinates.latitude ?? latitude,
              longitude: event.coordinates.longitude ?? longitude,
            });
          }
        }}
        onMarkerClick={(marker) => {
          if (onMarkerClick && marker.id) {
            onMarkerClick(marker.id);
          }
        }}
      />
    );
  }

  const hasGoogleMapsKey = Boolean(
    Constants.expoConfig?.android?.config?.googleMaps?.apiKey?.trim(),
  );

  if (!hasGoogleMapsKey) {
    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          id?: string;
          latitude?: number;
          longitude?: number;
        };
        if (msg.type === 'ready') {
          setWebReady(true);
        } else if (msg.type === 'markerClick' && msg.id && onMarkerClick) {
          onMarkerClick(msg.id);
        } else if (
          msg.type === 'mapClick' &&
          typeof msg.latitude === 'number' &&
          typeof msg.longitude === 'number' &&
          onMapClick
        ) {
          onMapClick({ latitude: msg.latitude, longitude: msg.longitude });
        }
      } catch {
        // Ignore malformed WebView message
      }
    };

    return (
      <View style={[styles.map, style]}>
        <LeafletWebView
          ref={webRef}
          style={styles.map}
          source={{ html: LEAFLET_HTML, baseUrl: 'https://geopulse.app' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="always"
          onMessage={handleMessage}
          onLoadEnd={() => setWebReady(true)}
          overScrollMode="never"
        />
      </View>
    );
  }

  const googleMapType =
    layer === 'satellite'
      ? GoogleMaps.MapType.SATELLITE
      : layer === 'hybrid'
        ? GoogleMaps.MapType.HYBRID
        : GoogleMaps.MapType.NORMAL;

  return (
    <GoogleMaps.View
      style={[styles.map, style]}
      cameraPosition={cameraPosition}
      properties={{
        mapType: googleMapType,
        isMyLocationEnabled: showUserLocation,
      }}
      uiSettings={{
        myLocationButtonEnabled: false,
        compassEnabled: true,
        zoomControlsEnabled: false,
      }}
      markers={markers.map((m) => ({
        id: m.id,
        coordinates: { latitude: m.latitude, longitude: m.longitude },
        title: m.title,
        snippet: m.snippet,
      }))}
      polylines={polylines.map((p) => ({
        id: p.id,
        coordinates: p.coordinates,
        color: p.color,
        width: p.width,
      }))}
      polygons={polygons.map((poly) => ({
        id: poly.id,
        coordinates: poly.coordinates,
        color: poly.fillColor,
        lineColor: poly.strokeColor,
        lineWidth: poly.strokeWidth,
      }))}
      circles={circles.map((c) => ({
        id: c.id,
        center: c.center,
        radius: c.radius,
        color: c.fillColor,
        lineColor: c.strokeColor,
        lineWidth: c.strokeWidth,
      }))}
      onMapClick={(event) => {
        if (onMapClick && event.coordinates) {
          onMapClick({
            latitude: event.coordinates.latitude ?? latitude,
            longitude: event.coordinates.longitude ?? longitude,
          });
        }
      }}
      onMarkerClick={(marker) => {
        if (onMarkerClick && marker.id) {
          onMarkerClick(marker.id);
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
});
