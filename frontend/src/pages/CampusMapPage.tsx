import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { CampusLocation, FoundItem, LostItem } from '../types';

export const CampusMapPage: React.FC = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [lostItems, setLostItems] = useState<LostItem[]>([]);
  const [foundItems, setFoundItems] = useState<FoundItem[]>([]);

  useEffect(() => {
    Promise.all([
      api.get<{ locations: CampusLocation[] }>('/campus-locations'),
      api.get<{ items: LostItem[] }>('/lost-items'),
      api.get<{ items: FoundItem[] }>('/found-items'),
    ])
      .then(([locRes, lostRes, foundRes]) => {
        setLocations(locRes.locations);
        setLostItems(lostRes.items);
        setFoundItems(foundRes.items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapContainerRef.current).setView([37.4278, -122.1701], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapInstanceRef.current);
    }

    const map = mapInstanceRef.current;

    // Clear existing circleMarkers
    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    // Safe handover points (emerald)
    locations
      .filter((l) => l.isSafeHandover)
      .forEach((loc) => {
        L.circleMarker([loc.latitude, loc.longitude], {
          radius: 9,
          color: '#059669',
          fillColor: '#10b981',
          fillOpacity: 0.85,
        })
          .addTo(map)
          .bindPopup(`<b>Safe Handover Point</b><br/>${loc.name}<br/>${loc.description}`);
      });

    // Lost items (rose)
    lostItems.forEach((item) => {
      if (item.latitude && item.longitude) {
        L.circleMarker([item.latitude, item.longitude], {
          radius: 7,
          color: '#e11d48',
          fillColor: '#f43f5e',
          fillOpacity: 0.8,
        })
          .addTo(map)
          .bindPopup(`<b>Lost: ${item.title}</b><br/>${item.locationName}<br/>Status: ${item.status}`);
      }
    });

    // Found items (blue)
    foundItems.forEach((item) => {
      if (item.latitude && item.longitude) {
        L.circleMarker([item.latitude, item.longitude], {
          radius: 7,
          color: '#2563eb',
          fillColor: '#3b82f6',
          fillOpacity: 0.8,
        })
          .addTo(map)
          .bindPopup(`<b>Found: ${item.title}</b><br/>${item.locationName}<br/>Status: ${item.status}`);
      }
    });
  }, [locations, lostItems, foundItems]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Interactive Campus Map</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explore lost-item hotspots, found-item locations, and verified safe handover desks.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-rose-500" /> Lost Items
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-blue-500" /> Found Items
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-500" /> Safe Handover Points
          </span>
        </div>
      </div>

      {/* Leaflet Map */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div ref={mapContainerRef} className="h-[420px] w-full z-10" />
      </div>

      {/* Campus Location Directory Fallback */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Campus Zones &amp; Safe Handover Directory
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <MapPin className="h-3.5 w-3.5 text-blue-600" />
                  {loc.shortName}
                </span>
                {loc.isSafeHandover && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                    <ShieldCheck className="h-3 w-3" /> Safe Handover
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{loc.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
