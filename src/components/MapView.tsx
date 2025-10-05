import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { FamilyMember, MigrationLocation } from '../lib/supabase';
import { MapPin, User, Calendar, ArrowRight } from 'lucide-react';

interface MapViewProps {
  members: FamilyMember[];
  locations: MigrationLocation[];
}

interface LocationWithMember extends MigrationLocation {
  member: FamilyMember;
}

const FRANCE_CENTER: [number, number] = [46.603354, 1.888334];
const DEFAULT_ZOOM = 6;

const MEMBER_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#22c55e',
  '#eab308',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#8b5cf6',
];

const LOCATION_TYPE_LABELS = {
  birth: 'Naissance',
  lived: 'A vécu',
  current: 'Actuel',
  death: 'Décès',
};

function MapUpdater({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);

  return null;
}

function createArrowIcon(rotation: number, color: string) {
  return L.divIcon({
    className: 'arrow-marker',
    html: `
      <div style="
        transform: rotate(${rotation}deg);
        color: ${color};
        font-size: 20px;
        text-shadow: 0 0 3px white, 0 0 5px white;
      ">➤</div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
  const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
            Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
  const bearing = Math.atan2(y, x) * 180 / Math.PI;
  return (bearing + 360) % 360;
}

export function MapView({ members, locations }: MapViewProps) {
  const [selectedLocation, setSelectedLocation] = useState<LocationWithMember | null>(null);
  const [locationsWithMembers, setLocationsWithMembers] = useState<LocationWithMember[]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>(FRANCE_CENTER);
  const [mapZoom] = useState(DEFAULT_ZOOM);

  useEffect(() => {
    const memberMap = new Map(members.map(m => [m.id, m]));
    const enriched = locations
      .map(loc => {
        const member = memberMap.get(loc.family_member_id);
        return member && loc.latitude && loc.longitude ? { ...loc, member } : null;
      })
      .filter((loc): loc is LocationWithMember => loc !== null);

    setLocationsWithMembers(enriched);

    if (enriched.length > 0 && enriched[0].latitude && enriched[0].longitude) {
      setMapCenter([enriched[0].latitude, enriched[0].longitude]);
    }
  }, [members, locations]);

  const memberPaths = useMemo(() => {
    const paths = new Map<string, LocationWithMember[]>();
    locationsWithMembers.forEach(loc => {
      if (!paths.has(loc.family_member_id)) {
        paths.set(loc.family_member_id, []);
      }
      paths.get(loc.family_member_id)!.push(loc);
    });

    paths.forEach(locs => {
      locs.sort((a, b) => a.order_index - b.order_index);
    });

    return paths;
  }, [locationsWithMembers]);

  const getColorForMember = (memberId: string) => {
    const memberIds = Array.from(memberPaths.keys());
    const index = memberIds.indexOf(memberId);
    return MEMBER_COLORS[index % MEMBER_COLORS.length];
  };

  const createCustomIcon = (color: string, locationType: string) => {
    const icons = {
      birth: '🏠',
      lived: '📍',
      current: '⭐',
      death: '✝️',
    };

    return L.divIcon({
      className: 'custom-marker',
      html: `
        <div style="
          background-color: ${color};
          width: 36px;
          height: 36px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          border: 3px solid white;
          box-shadow: 0 4px 6px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <div style="
            transform: rotate(45deg);
            font-size: 18px;
            margin-top: -4px;
          ">${icons[locationType as keyof typeof icons] || '📍'}</div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -36],
    });
  };

  return (
    <div className="flex h-full">
      <div className="flex-1 relative">
        {locationsWithMembers.length === 0 ? (
          <div className="flex items-center justify-center h-full bg-gray-50">
            <div className="text-center max-w-md px-4">
              <MapPin size={64} className="mx-auto mb-4 text-gray-400" />
              <h3 className="text-xl font-bold text-gray-700 mb-2">
                Aucun lieu sur la carte
              </h3>
              <p className="text-gray-600">
                Ajoutez des lieux de vie aux membres de votre famille pour les voir apparaître sur la carte.
              </p>
              <p className="text-sm text-gray-500 mt-4">
                Utilisez le menu "Modifier l'arbre" puis "Ajouter un membre" ou "Modifier un membre" pour ajouter des lieux.
              </p>
            </div>
          </div>
        ) : (
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            style={{ height: '100%', width: '100%' }}
            className="z-0"
          >
            <MapUpdater center={mapCenter} zoom={mapZoom} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {Array.from(memberPaths.entries()).map(([memberId, locs]) => {
              if (locs.length < 2) return null;
              const color = getColorForMember(memberId);
              const positions: [number, number][] = locs
                .filter(loc => loc.latitude && loc.longitude)
                .map(loc => [loc.latitude!, loc.longitude!]);

              return (
                <Polyline
                  key={`path-${memberId}`}
                  positions={positions}
                  color={color}
                  weight={3}
                  opacity={0.7}
                  dashArray="10, 5"
                />
              );
            })}

            {Array.from(memberPaths.entries()).map(([memberId, locs]) => {
              if (locs.length < 2) return null;
              const color = getColorForMember(memberId);

              return locs.slice(0, -1).map((loc, index) => {
                const nextLoc = locs[index + 1];
                if (!loc.latitude || !loc.longitude || !nextLoc.latitude || !nextLoc.longitude) return null;

                const midLat = (loc.latitude + nextLoc.latitude) / 2;
                const midLon = (loc.longitude + nextLoc.longitude) / 2;
                const bearing = calculateBearing(loc.latitude, loc.longitude, nextLoc.latitude, nextLoc.longitude);

                return (
                  <Marker
                    key={`arrow-${loc.id}-${nextLoc.id}`}
                    position={[midLat, midLon]}
                    icon={createArrowIcon(bearing, color)}
                  />
                );
              });
            })}

            {locationsWithMembers.map((loc) => {
              if (!loc.latitude || !loc.longitude) return null;
              const color = getColorForMember(loc.family_member_id);

              return (
                <Marker
                  key={loc.id}
                  position={[loc.latitude, loc.longitude]}
                  icon={createCustomIcon(color, loc.location_type)}
                  eventHandlers={{
                    click: () => setSelectedLocation(loc),
                  }}
                >
                  <Popup>
                    <div className="p-2">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">
                          {LOCATION_TYPE_LABELS[loc.location_type]}
                        </span>
                      </div>
                      <h3 className="font-bold text-lg mb-2">{loc.location_name}</h3>
                      <p className="text-sm mb-1">
                        <strong>{loc.member.first_name} {loc.member.last_name}</strong>
                      </p>
                      {(loc.start_year || loc.end_year) && (
                        <p className="text-sm text-gray-600">
                          {loc.start_year || '?'} → {loc.end_year || 'Présent'}
                          {loc.duration_years && ` (${loc.duration_years} ans)`}
                        </p>
                      )}
                      {loc.notes && (
                        <p className="text-xs text-gray-500 mt-2 italic">{loc.notes}</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        )}

        {locationsWithMembers.length > 0 && (
          <div className="absolute bottom-4 left-4 z-[1000] bg-white rounded-lg shadow-lg p-4 max-w-xs">
            <h3 className="font-bold text-sm mb-2">Légende</h3>
            <div className="space-y-2">
              {Array.from(memberPaths.entries()).map(([memberId, locs]) => {
                const member = locs[0].member;
                const color = getColorForMember(memberId);
                return (
                  <div key={memberId} className="flex items-center gap-2 text-sm">
                    <div
                      className="w-4 h-4 rounded-full border-2 border-white shadow"
                      style={{ backgroundColor: color }}
                    ></div>
                    <span>{member.first_name} {member.last_name}</span>
                    <span className="text-xs text-gray-500">({locs.length} lieux)</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-gray-200">
              <p className="text-xs text-gray-600 mb-2 font-semibold">Types de lieux:</p>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span>🏠</span>
                  <span>Naissance</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span>📍</span>
                  <span>A vécu</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span>⭐</span>
                  <span>Actuel</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span>✝️</span>
                  <span>Décès</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {selectedLocation && (
        <div className="w-96 bg-white border-l border-gray-200 p-6 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-800">Détails du lieu</h3>
            <button
              onClick={() => setSelectedLocation(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                <MapPin size={14} />
                Lieu
              </label>
              <p className="text-lg font-semibold text-gray-800">
                {selectedLocation.location_name}
              </p>
              <span className="inline-block mt-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">
                {LOCATION_TYPE_LABELS[selectedLocation.location_type]}
              </span>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                <User size={14} />
                Membre de la famille
              </label>
              <p className="text-gray-800">
                {selectedLocation.member.first_name} {selectedLocation.member.last_name}
              </p>
            </div>

            {(selectedLocation.start_year || selectedLocation.end_year) && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <Calendar size={14} />
                  Période
                </label>
                <p className="text-gray-800">
                  {selectedLocation.start_year || '?'}
                  {' → '}
                  {selectedLocation.end_year || 'Présent'}
                </p>
                {selectedLocation.duration_years && (
                  <p className="text-sm text-gray-600 mt-1">
                    Durée: {selectedLocation.duration_years} ans
                  </p>
                )}
              </div>
            )}

            {selectedLocation.notes && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Notes</label>
                <p className="text-gray-800 text-sm whitespace-pre-wrap">{selectedLocation.notes}</p>
              </div>
            )}

            {selectedLocation.latitude && selectedLocation.longitude && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Coordonnées</label>
                <p className="text-gray-800 text-sm">
                  {selectedLocation.latitude.toFixed(4)}, {selectedLocation.longitude.toFixed(4)}
                </p>
              </div>
            )}

            <div className="pt-4 border-t border-gray-200">
              <p className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
                <ArrowRight size={14} />
                Parcours migratoire de {selectedLocation.member.first_name}
              </p>
              <div className="space-y-2">
                {(memberPaths.get(selectedLocation.family_member_id) || []).map((loc, idx) => (
                  <div
                    key={loc.id}
                    className={`
                      flex items-start gap-2 text-sm p-3 rounded
                      ${loc.id === selectedLocation.id ? 'bg-blue-50 border border-blue-200 font-semibold' : 'bg-gray-50'}
                    `}
                  >
                    <span className="text-gray-500 font-bold min-w-[20px]">{idx + 1}.</span>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span>{loc.location_name}</span>
                        <span className="px-2 py-0.5 bg-gray-200 text-gray-700 text-xs rounded-full">
                          {LOCATION_TYPE_LABELS[loc.location_type]}
                        </span>
                      </div>
                      {loc.start_year && (
                        <span className="text-gray-500 text-xs">
                          {loc.start_year} → {loc.end_year || 'Présent'}
                          {loc.duration_years && ` (${loc.duration_years} ans)`}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
