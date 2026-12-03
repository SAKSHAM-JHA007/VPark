'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useIsDarkTheme } from '@/components/hooks/useIsDarkTheme';
import {
  getGoogleMapsApiKey,
  hasGoogleMapsAuthFailed,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
} from '@/components/maps/googleMapsLoader';
import { DARK_MAP_STYLES, LIGHT_MAP_STYLES } from '@/components/maps/mapStyles';
import { Navigation, MapPin, Locate, ExternalLink } from 'lucide-react';

interface ListingLocationPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  locality?: string;
  className?: string;
}

type MapStatus = 'loading' | 'ready' | 'fallback';

const TILE_TIMEOUT_MS = 4000;

// VPark branded pin SVG path
const PIN_PATH =
  'M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0zm0 16.5a4.6 4.6 0 1 1 0-9.2 4.6 4.6 0 0 1 0 9.2z';

export function ListingLocationPicker({
  latitude,
  longitude,
  onChange,
  locality,
  className = 'h-64',
}: ListingLocationPickerProps) {
  const apiKey = getGoogleMapsApiKey();
  const isDark = useIsDarkTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const watchdogRef = useRef<number | undefined>(undefined);
  const isDraggingRef = useRef<boolean>(false);

  const [status, setStatus] = useState<MapStatus>(() =>
    apiKey && !hasGoogleMapsAuthFailed() ? 'loading' : 'fallback'
  );
  const [locating, setLocating] = useState<boolean>(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  // Fall back to iframe if Google rejects the key at any point
  useEffect(() => onGoogleMapsAuthFailure(() => setStatus('fallback')), []);

  // Initialize Google Maps instance
  useEffect(() => {
    if (status === 'fallback' || mapRef.current) return;
    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then(({ Map, Marker, Point }) => {
        if (cancelled || !containerRef.current || hasGoogleMapsAuthFailed()) return;

        const position = { lat: latitude, lng: longitude };
        const map = new Map(containerRef.current, {
          center: position,
          zoom: 17,
          styles: isDarkRef.current ? DARK_MAP_STYLES : LIGHT_MAP_STYLES,
          disableDefaultUI: true,
          zoomControl: true,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
        });
        mapRef.current = map;

        const marker = new Marker({
          position,
          map,
          draggable: true,
          title: 'Drag to exact parking entrance',
          icon: {
            path: PIN_PATH,
            fillColor: '#0A5CFF',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2,
            scale: 1.25,
            anchor: new Point(12, 32),
          },
        });
        markerRef.current = marker;

        // Drag events
        marker.addListener('dragstart', () => {
          isDraggingRef.current = true;
        });

        marker.addListener('dragend', (e: any) => {
          isDraggingRef.current = false;
          if (e?.latLng) {
            const nextLat = Number(e.latLng.lat().toFixed(6));
            const nextLng = Number(e.latLng.lng().toFixed(6));
            onChange(nextLat, nextLng);
          }
        });

        // Click on map to place pin
        map.addListener('click', (e: any) => {
          if (e?.latLng) {
            const nextLat = Number(e.latLng.lat().toFixed(6));
            const nextLng = Number(e.latLng.lng().toFixed(6));
            marker.setPosition(e.latLng);
            onChange(nextLat, nextLng);
          }
        });

        // Wait for tiles to verify key validity
        const tilesListener = map.addListener('tilesloaded', () => {
          window.clearTimeout(watchdogRef.current);
          tilesListener.remove();
          setStatus('ready');
        });

        watchdogRef.current = window.setTimeout(() => {
          tilesListener.remove();
          markerRef.current?.setMap(null);
          markerRef.current = null;
          mapRef.current = null;
          setStatus('fallback');
        }, TILE_TIMEOUT_MS);
      })
      .catch(() => {
        if (!cancelled) setStatus('fallback');
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, status]);

  // Theme updates
  useEffect(() => {
    mapRef.current?.setOptions({
      styles: isDark ? DARK_MAP_STYLES : LIGHT_MAP_STYLES,
    });
  }, [isDark]);

  // Keep marker in sync with external coordinate changes (e.g. from locality dropdown)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current || isDraggingRef.current) return;
    const curr = markerRef.current.getPosition();
    if (
      !curr ||
      Math.abs(curr.lat() - latitude) > 0.00005 ||
      Math.abs(curr.lng() - longitude) > 0.00005
    ) {
      const nextPos = { lat: latitude, lng: longitude };
      markerRef.current.setPosition(nextPos);
      mapRef.current.panTo(nextPos);
    }
  }, [latitude, longitude]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      window.clearTimeout(watchdogRef.current);
      markerRef.current?.setMap(null);
      markerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  // GPS "Locate Me" handler
  const handleLocateMe = useCallback(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoMessage('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lng);

        if (mapRef.current && markerRef.current) {
          const nextPos = { lat, lng };
          markerRef.current.setPosition(nextPos);
          mapRef.current.panTo(nextPos);
          mapRef.current.setZoom(18);
        }
      },
      (err) => {
        setLocating(false);
        setGeoMessage('Unable to retrieve GPS location. Please pinpoint your space on the map.');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, [onChange]);

  return (
    <div className="space-y-2.5">
      {/* Location Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-ink">
          <MapPin className="h-3.5 w-3.5 text-[var(--transit-accent)]" aria-hidden="true" />
          <span>Pin space entrance (click map or drag pin)</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="vp-btn vp-btn-secondary vp-btn-sm"
            title="Use current GPS location"
          >
            <Locate className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{locating ? 'Locating…' : 'Use current location'}</span>
          </button>

          <span className="vp-badge font-mono tabular-nums">
            {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </span>
        </div>
      </div>

      {geoMessage && (
        <p className="text-xs font-medium text-[var(--warning-ink)]">
          {geoMessage}
        </p>
      )}

      {/* Map View */}
      <div
        className={`relative w-full overflow-hidden rounded-card border border-hairline bg-surface-alt ${className}`}
      >
        {status === 'fallback' ? (
          <div className="relative h-full w-full">
            <iframe
              title={`Location map for ${locality || 'Parking Space'}`}
              src={`https://maps.google.com/maps?q=${latitude},${longitude}&z=17&output=embed`}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full"
            />
            <div className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2.5 py-1 text-xs font-mono text-ink shadow-sm">
              <span className="tabular-nums">{latitude.toFixed(5)}, {longitude.toFixed(5)}</span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1 flex items-center gap-0.5 text-[var(--transit-accent)] hover:underline"
                title="Open in Google Maps"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={containerRef}
              className="h-full w-full cursor-crosshair"
              role="region"
              aria-label="Interactive map for selecting space location"
            />
            {status === 'loading' && (
              <div
                className="vp-skeleton absolute inset-0 flex items-center justify-center bg-surface-alt"
                role="status"
                aria-label="Loading map"
              >
                <span className="text-xs font-medium text-ink-3">Loading Google Maps…</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Coordinate fine-tuning */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
        <span>Drivers will be routed to this exact pin coordinate.</span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span>Lat</span>
            <input
              type="number"
              step="0.0001"
              value={latitude}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) onChange(val, longitude);
              }}
              className="w-24 rounded-control border border-hairline bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Lng</span>
            <input
              type="number"
              step="0.0001"
              value={longitude}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) onChange(latitude, val);
              }}
              className="w-24 rounded-control border border-hairline bg-surface px-2 py-1 text-xs font-mono tabular-nums text-ink"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
