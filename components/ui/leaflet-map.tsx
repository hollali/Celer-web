"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { calculateRegion, type LatLng } from "@/lib/map";
import { formatTime } from "@/lib/utils";
import type { MarkerData } from "@/types/type";

export interface LeafletMapProps {
  userLatitude: number;
  userLongitude: number;
  destinationLatitude?: number;
  destinationLongitude?: number;
  drivers?: MarkerData[];
  selectedDriver?: number | null;
  polyline?: LatLng[] | null;
  accuracyRadius?: number | null;
  focusKey?: number;
  onUserLocationChange?: (latitude: number, longitude: number) => void;
}

const iconBase =
  "display:flex;align-items:center;justify-content:center;border-radius:9999px;box-shadow:0 1px 4px rgba(0,0,0,.35);";

function userIcon() {
  return L.divIcon({
    className: "",
    html: `<div style="${iconBase}width:24px;height:24px;background:#0286FF;border:3px solid #fff;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function destinationIcon() {
  return L.divIcon({
    className: "",
    html: `<div style="${iconBase}width:24px;height:24px;background:#EF4444;border:3px solid #fff;"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function driverIcon(selected: boolean) {
  return L.divIcon({
    className: "",
    html: `<div style="${iconBase}width:30px;height:30px;font-size:15px;background:${
      selected ? "#0286FF" : "#fff"
    };border:2px solid ${selected ? "#fff" : "#0286FF"};">🚗</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function MapController({
  center,
  zoom,
  focusKey = 0,
}: {
  center: LatLng;
  zoom: number;
  focusKey?: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom, focusKey]);

  return null;
}

/** Keeps Leaflet's internal size in sync with the responsive container. */
function ResizeHandler() {
  const map = useMap();

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

/** Lets the rider correct an inaccurate device location by tapping the map. */
function MapClickHandler({
  onLocationChange,
}: {
  onLocationChange?: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    click(event) {
      onLocationChange?.(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export default function LeafletMap({
  userLatitude,
  userLongitude,
  destinationLatitude,
  destinationLongitude,
  drivers = [],
  selectedDriver,
  polyline,
  accuracyRadius,
  focusKey,
  onUserLocationChange,
}: LeafletMapProps) {
  const region = useMemo(
    () =>
      calculateRegion(
        userLatitude,
        userLongitude,
        destinationLatitude,
        destinationLongitude
      ),
    [userLatitude, userLongitude, destinationLatitude, destinationLongitude]
  );

  const center = useMemo<LatLng>(
    () => [region.latitude, region.longitude],
    [region.latitude, region.longitude]
  );

  const zoom = useMemo(() => (region.latitudeDelta < 0.02 ? 15 : 12), [region.latitudeDelta]);

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom
      className="isolate"
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapController center={center} zoom={zoom} focusKey={focusKey} />
      <ResizeHandler />
      <MapClickHandler onLocationChange={onUserLocationChange} />

      {accuracyRadius != null && accuracyRadius > 0 && (
        <Circle
          center={[userLatitude, userLongitude]}
          radius={accuracyRadius}
          pathOptions={{
            color: "#0286FF",
            weight: 1,
            fillColor: "#0286FF",
            fillOpacity: 0.08,
          }}
        />
      )}

      <Marker position={[userLatitude, userLongitude]} icon={userIcon()}>
        <Popup>You are here</Popup>
      </Marker>

      {destinationLatitude != null && destinationLongitude != null && (
        <Marker
          position={[destinationLatitude, destinationLongitude]}
          icon={destinationIcon()}
        >
          <Popup>Destination</Popup>
        </Marker>
      )}

      {drivers.map((driver) => (
        <Marker
          key={driver.id}
          position={[driver.latitude, driver.longitude]}
          icon={driverIcon(selectedDriver === driver.id)}
        >
          <Popup>
            <div className="font-Jakarta text-sm">
              <p className="font-JakartaSemiBold">
                {driver.first_name} {driver.last_name}
              </p>
              <p>⭐ {(driver.rating ?? 0).toFixed(1)}</p>
              {driver.time ? (
                <p>{formatTime(Math.max(1, Math.round(driver.time / 60)))} away</p>
              ) : null}
              {driver.price ? <p>GH₵ {driver.price}</p> : null}
            </div>
          </Popup>
        </Marker>
      ))}

      {polyline && polyline.length > 0 && (
        <Polyline positions={polyline} pathOptions={{ color: "#0286FF", weight: 5, opacity: 0.8 }} />
      )}
    </MapContainer>
  );
}
